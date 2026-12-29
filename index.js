/**
 * Wujie Canvas (无界画布) tool bridge for DeepSeek Harness.
 *
 * DSH stays the only Agent. This Host half keeps the sidebar/canvas UI, the
 * static tool declarations/renderers and a thin transport to the Wujie
 * canvas-agent plugin gateway. Actual generation, editing, video supervision,
 * toolkit adapters, task persistence and canvas write-back live in that plugin.
 * Nothing here starts or stops the workbench.
 *
 * Host-side endpoints used:
 * - GET  /health                             gateway discovery/probe
 * - GET  /api/agreement                      protocol version + sha256
 * - POST /api/plugins/canvas-agent/tools/execute   thin tool forwarding
 * - canvas-agent job/media endpoints         progress and result write-back
 *
 * No @deepseek-ai package is imported: a locally linked Host-only bundle has no
 * Harness packages in its own node_modules. Tool definitions therefore use plain
 * JSON Schema and the registry is called through ctx.tools.register.
 *
 * @module dsh-wujie-bridge
 */

import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { basename, join, resolve as resolvePath } from 'node:path'
import { tmpdir } from 'node:os'
import { installCanvas } from './canvas-host.js'
import { createDshAssistantProvider } from './assistant-bridge.js'

export const name = 'wujie-bridge'

export const inject = ['tools', 'webServer', 'llm', 'agentDefaultModel']

const DEFAULTS = {
  // Where the Wujie Canvas trial/workbench lives. Used to read the live gateway URL
  // from infinite-canvas/web/dist/config.js and the accepted agreement client id.
  workbenchRoot: '',
  // Optional explicit gateway override. Empty = auto-discover at call time.
  gateway: '',
  // Where generated files are saved. Empty = <os tmpdir>/wujie-output.
  outputDir: '',
  // Client-side timeout for the synchronous image endpoints. The gateway itself
  // times out image requests after 10 minutes by default (REQUEST_TIMEOUT_MS).
  requestTimeoutMs: 15 * 60 * 1000,
  downloadTimeoutMs: 10 * 60 * 1000,
  pollIntervalMs: 2500,
  maxSchemaOptions: 60,
  // Optional explicitly accepted client id. Empty = reuse the newest accepted client
  // recorded by Wujie Canvas in comfyui-gateway/data/agreement-consent.json.
  clientId: '',
}

const VIDEO_TERMINAL = new Set(['completed', 'failed', 'cancelled'])

const IMAGE_PATH_HINT = '本地文件绝对路径（或相对 DSH 进程工作目录的路径）'

// ---------------------------------------------------------------------------
// Settings and small helpers
// ---------------------------------------------------------------------------

function settingsOf(config) {
  const input = config && typeof config === 'object' ? config : {}
  const settings = { ...DEFAULTS, ...input }
  const positive = (value, fallback) => {
    const number = Number(value)
    return Number.isFinite(number) && number > 0 ? number : fallback
  }
  settings.requestTimeoutMs = positive(settings.requestTimeoutMs, DEFAULTS.requestTimeoutMs)
  settings.downloadTimeoutMs = positive(settings.downloadTimeoutMs, DEFAULTS.downloadTimeoutMs)
  settings.pollIntervalMs = Math.max(500, positive(settings.pollIntervalMs, DEFAULTS.pollIntervalMs))
  settings.maxSchemaOptions = Math.max(1, Math.floor(positive(settings.maxSchemaOptions, DEFAULTS.maxSchemaOptions)))
  settings.workbenchRoot = String(settings.workbenchRoot ?? '').trim()
  settings.gateway = String(settings.gateway ?? '').trim()
  settings.clientId = String(settings.clientId ?? '').trim()
  const rawOutput = String(settings.outputDir ?? '').trim()
  settings.outputDir = rawOutput ? resolvePath(rawOutput) : join(tmpdir(), 'wujie-output')
  return settings
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

// The canvas page proxy is built once at plugin start. Prefer the live runtime
// gateway URL (which follows launcher port drift), then an explicit config override.
function gatewayAtStartup(settings) {
  if (settings.gateway) return settings.gateway
  try {
    const text = readFileSync(join(settings.workbenchRoot, 'infinite-canvas', 'web', 'dist', 'config.js'), 'utf8')
    const match = text.match(/"LOCAL_GATEWAY_URL"\s*:\s*"([^"]+)"/)
    if (match) return trimmedBase(match[1])
  } catch {
    // fall back to installCanvas's default gateway
  }
  return ''
}

function trimmedBase(value) {
  let text = String(value || '').trim()
  if (!text) return ''
  text = text.replace(/\/+$/, '')
  text = text.replace(/\/v1$/i, '')
  return text
}

function jsonRender(value) {
  return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
}

// ---------------------------------------------------------------------------
// HTTP against the Wujie Canvas gateway
// ---------------------------------------------------------------------------

function timeoutSignal(signal, timeoutMs) {
  const timeout = AbortSignal.timeout(Math.max(1, Math.floor(timeoutMs)))
  if (!signal) return timeout
  if (typeof AbortSignal.any === 'function') return AbortSignal.any([signal, timeout])
  const controller = new AbortController()
  const abort = () => controller.abort()
  if (signal.aborted || timeout.aborted) controller.abort()
  else {
    signal.addEventListener('abort', abort, { once: true })
    timeout.addEventListener('abort', abort, { once: true })
  }
  return controller.signal
}

async function fetchOrThrow(url, init, { base, timeoutMs, signal }) {
  try {
    return await fetch(url, { ...init, signal: timeoutSignal(signal, timeoutMs) })
  } catch (error) {
    if (signal?.aborted) throw new Error('请求已取消')
    if (error?.name === 'TimeoutError') {
      throw new Error(`无界画布网关请求超时（已等待 ${Math.round(timeoutMs / 1000)} 秒）`)
    }
    const cause = error?.cause?.code || error?.cause?.message || error?.message || String(error)
    throw new Error(`无法连接无界画布网关 ${base}（${cause}）。请确认无界画布正在运行（D:\\wujie\\start-local.bat 或启动器）。`)
  }
}

function errorFromText(status, text) {
  let parsed = null
  try {
    parsed = text ? JSON.parse(text) : null
  } catch {
    parsed = null
  }
  const err = parsed?.error
  let message = typeof err === 'string' ? err : err?.message ?? parsed?.message ?? ''
  const code = isPlainObject(err) && err.code ? String(err.code) : parsed?.code ? String(parsed.code) : ''
  if (!message) message = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300) || `HTTP ${status}`
  return { message, code }
}

async function requestJson(base, pathname, { method = 'GET', headers = {}, json, body, timeoutMs = 30000, signal } = {}) {
  const url = new URL(pathname, `${base}/`).href
  const finalHeaders = { accept: 'application/json', ...headers }
  let payload = body
  if (json !== undefined) {
    finalHeaders['content-type'] = 'application/json'
    payload = JSON.stringify(json)
  }
  const response = await fetchOrThrow(url, { method, headers: finalHeaders, body: payload, redirect: 'error' }, { base, timeoutMs, signal })
  const text = await response.text()
  if (!response.ok) {
    const { message, code } = errorFromText(response.status, text)
    let full = `无界画布网关返回 HTTP ${response.status}：${message}`
    if (code) full += `（${code}）`
    if (code === 'agreement_required') {
      full = `无界画布的《使用协议》尚未同意：请先在无界画布页面同意协议（版本 ${AGREEMENT_CACHE.get(base)?.version || '1.0.0'}），再重试。`
    }
    const error = new Error(full)
    error.status = response.status
    error.code = code
    throw error
  }
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    throw new Error(`无界画布网关返回了非 JSON 响应（HTTP ${response.status}，${pathname}）`)
  }
}

const AGREEMENT_CACHE = new Map()

async function readRuntimeGateway(settings) {
  if (!settings.workbenchRoot) return ''
  try {
    const text = await readFile(join(settings.workbenchRoot, 'infinite-canvas', 'web', 'dist', 'config.js'), 'utf8')
    const match = text.match(/"LOCAL_GATEWAY_URL"\s*:\s*"([^"]+)"/)
    if (match) return trimmedBase(match[1])
  } catch {
    // older layouts may not have this file; the explicit config / default is used next
  }
  return ''
}

async function candidateGateways(settings) {
  const list = []
  const add = (value) => {
    const base = trimmedBase(value)
    if (base && !list.includes(base)) list.push(base)
  }
  if (settings.gateway) {
    for (const part of settings.gateway.split(',')) add(part)
  }
  add(await readRuntimeGateway(settings))
  add('http://127.0.0.1:8190')
  return list
}

async function resolveGateway(settings, signal) {
  const candidates = await candidateGateways(settings)
  for (const base of candidates) {
    try {
      const response = await fetchOrThrow(new URL('/health', `${base}/`).href, {}, { base, timeoutMs: 1500, signal })
      if (!response.ok) continue
      const payload = await response.json().catch(() => null)
      if (payload?.status === 'ok') return base
    } catch (error) {
      if (signal?.aborted) throw error
      // try the next candidate (explicit port may be a stale pre-drift value)
    }
  }
  return candidates[0]
}

async function newestAcceptedClient(settings, agreement) {
  if (!settings.workbenchRoot) return ''
  try {
    const raw = await readFile(join(settings.workbenchRoot, 'comfyui-gateway', 'data', 'agreement-consent.json'), 'utf8')
    const consent = JSON.parse(raw.replace(/^\uFEFF/, ''))
    const clients = (Array.isArray(consent?.clients) ? consent.clients : [])
      .filter((entry) => entry && entry.version === agreement.version && entry.sha256 === agreement.sha256 && entry.clientId)
      .sort((a, b) => (Date.parse(b.acceptedAt) || 0) - (Date.parse(a.acceptedAt) || 0))
    return clients[0]?.clientId || ''
  } catch {
    return ''
  }
}

async function consentHeaders(base, settings, signal) {
  let agreement
  try {
    agreement = await requestJson(base, '/api/agreement', { timeoutMs: 20000, signal })
  } catch (error) {
    throw new Error(`无法读取无界画布使用协议信息：${error.message}`)
  }
  if (!agreement?.version || !agreement?.sha256) {
    throw new Error('无界画布 /api/agreement 返回了无法识别的协议信息')
  }
  AGREEMENT_CACHE.set(base, agreement)
  const clientId = settings.clientId || (await newestAcceptedClient(settings, agreement))
  if (!clientId) {
    throw new Error(
      `无界画布的《使用协议》（版本 ${agreement.version}）还没有在本机同意过。`
      + '请先在无界画布页面同意协议一次；插件不会自动替你同意。若已同意，请检查 config.workbenchRoot 是否指向有效的无界画布目录（D:\\wujie）。',
    )
  }
  return {
    'x-canvas-agreement-version': agreement.version,
    'x-canvas-agreement-sha256': agreement.sha256,
    'x-canvas-client-id': clientId,
  }
}

// ---------------------------------------------------------------------------
// File helpers
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Video task helpers
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Plugin registration
// ---------------------------------------------------------------------------

/**
 * Register the Wujie Canvas tools on the Host tool registry.
 *
 * @param ctx - plugin context carrying the tools service.
 * @param config - the cordis.patch.yml row config.
 */
export function apply(ctx, config) {
  const settings = settingsOf(config)
  let canvasApi = null

  // Queue freshly generated image files for the currently open Wujie Canvas
  // project. The page-side embed bridge (served into the v1.0.4 front-end by
  // canvas-host.js) picks the command up when a project route is visible and
  // inserts a real image node into that project's IndexedDB store.
  async function queueCanvasImages(images) {
    if (!canvasApi || typeof canvasApi.queue !== 'function') return 0
    let queued = 0
    for (const image of images) {
      try {
        const data = await readFile(image.path)
        canvasApi.queue('add_image_node', {
          dataBase64: data.toString('base64'),
          mimeType: image.mimeType || 'image/png',
          fileName: basename(image.path),
          title: basename(image.path),
        })
        queued += 1
      } catch {
        // Canvas insertion is best effort; a queue failure must not fail generation.
      }
    }
    return queued
  }

  // ---- live canvas agent jobs ---------------------------------------------
  // Jobs are persisted on the Wujie gateway (canvas-agent plugin). The canvas
  // page materializes them as real nodes immediately: loading first, then
  // progress/result in place. If no canvas page is open, jobs wait in the
  // gateway and are delivered the next time a project is opened.
  function agentJobTitle(prompt, fallback) {
    const text = String(prompt || '').replace(/\s+/g, ' ').trim()
    return (fallback + (text ? '：' + text.slice(0, 18) : '')).slice(0, 60)
  }

  async function agentCreate(base, headers, payload, signal) {
    try {
      const data = await requestJson(base, '/api/plugins/canvas-agent/jobs', {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        json: payload,
        timeoutMs: 15000,
        signal,
      })
      return typeof data?.job?.id === 'string' ? data.job.id : null
    } catch {
      return null
    }
  }

  async function agentUpdate(base, headers, jobId, patch) {
    if (!jobId) return null
    try {
      return await requestJson(base, `/api/plugins/canvas-agent/jobs/${encodeURIComponent(jobId)}/update`, {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        json: patch,
        timeoutMs: 15000,
      })
    } catch {
      return null
    }
  }

  async function agentFindByTask(base, headers, taskId) {
    if (!taskId) return null
    try {
      const data = await requestJson(base, `/api/plugins/canvas-agent/jobs/by-task/${encodeURIComponent(taskId)}`, {
        headers,
        timeoutMs: 10000,
      })
      return data?.job || null
    } catch {
      return null
    }
  }

  async function agentFindNodeIdsForFiles(base, headers, paths) {
    if (!Array.isArray(paths) || paths.length === 0) return []
    try {
      const data = await requestJson(base, '/api/plugins/canvas-agent/find-nodes-by-files', {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        json: { paths },
        timeoutMs: 10000,
      })
      const results = Array.isArray(data?.results) ? data.results : []
      return [...new Set(results.map((item) => item && item.nodeId).filter(Boolean))]
    } catch {
      return []
    }
  }

  async function agentUploadMedia(base, settings, headers, jobId, index, bytes, mimeType, fileName) {
    if (!jobId) return false
    try {
      const url = new URL(`/api/plugins/canvas-agent/jobs/${encodeURIComponent(jobId)}/media/${index}`, `${base}/`).href
      const response = await fetchOrThrow(url, {
        method: 'PUT',
        headers: {
          ...headers,
          'content-type': mimeType || 'application/octet-stream',
          'x-media-mime': mimeType || 'application/octet-stream',
          'x-media-name': encodeURIComponent(fileName || `media-${index}`),
        },
        body: bytes,
      }, { base, timeoutMs: 120000 })
      return Boolean(response && response.ok)
    } catch {
      return false
    }
  }

  async function agentPublishImages(base, settings, headers, jobId, images) {
    if (!jobId) return false
    let uploaded = 0
    for (let index = 0; index < images.length; index += 1) {
      const image = images[index]
      try {
        const bytes = await readFile(image.path)
        const ok = await agentUploadMedia(base, settings, headers, jobId, index, bytes, image.mimeType || 'image/png', basename(image.path))
        if (ok) uploaded += 1
      } catch {
        // keep uploading the rest
      }
    }
    if (uploaded === 0) {
      await agentUpdate(base, headers, jobId, { state: 'failed', error: '生成成功但结果回传画布失败' })
      return false
    }
    await agentUpdate(base, headers, jobId, { state: 'succeeded', progress: 1 })
    return true
  }

  async function syncVideoJobSnapshot(base, settings, headers, jobId, snapshot) {
    if (!jobId || !snapshot) return
    if (snapshot.status === 'completed') {
      let uploaded = false
      try {
        const bytes = await readFile(snapshot.path)
        uploaded = await agentUploadMedia(base, settings, headers, jobId, 0, bytes, snapshot.mimeType || 'video/mp4', basename(snapshot.path))
      } catch {
        uploaded = false
      }
      if (uploaded) {
        await agentUpdate(base, headers, jobId, {
          state: 'succeeded', progress: 1, phase: 'completed',
          ...(snapshot.path ? { resultFiles: [snapshot.path] } : {}),
        })
      } else {
        await agentUpdate(base, headers, jobId, { state: 'failed', error: '视频已生成但结果回传画布失败' })
      }
      return
    }
    if (snapshot.status === 'failed') {
      await agentUpdate(base, headers, jobId, { state: 'failed', error: snapshot.error || '视频生成失败' })
      return
    }
    if (snapshot.status === 'cancelled') {
      await agentUpdate(base, headers, jobId, { state: 'cancelled', error: '视频生成已取消' })
      return
    }
    const patch = { state: 'running' }
    if (typeof snapshot.id === 'string' && snapshot.id) patch.taskId = snapshot.id
    if (typeof snapshot.progress === 'number') patch.progress = snapshot.progress
    if (snapshot.phase) patch.phase = snapshot.phase
    if (typeof snapshot.step === 'number') patch.step = snapshot.step
    if (typeof snapshot.totalSteps === 'number') patch.totalSteps = snapshot.totalSteps
    await agentUpdate(base, headers, jobId, patch)
  }

  // Thin DSH-side connector: keep the tool schemas/renderers for the model,
  // but forward actual execution to the Wujie canvas-agent plugin gateway.
  async function runPluginTool(name, args, exec = {}) {
    const base = await resolveGateway(settings, exec.signal)
    const headers = await consentHeaders(base, settings, exec.signal)
    // Video upscale / interpolation adapters can wait up to 25 minutes; keep the
    // thin connector request open longer than the longest adapter timeout.
    const timeoutMs = Math.max(settings.requestTimeoutMs + 180000, 30 * 60 * 1000)
    try {
      const payload = await requestJson(base, '/api/plugins/canvas-agent/tools/execute', {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        json: {
          tool: name,
          args: args || {},
          settings: {
            workbenchRoot: settings.workbenchRoot,
            outputDir: settings.outputDir,
            requestTimeoutMs: settings.requestTimeoutMs,
            downloadTimeoutMs: settings.downloadTimeoutMs,
            pollIntervalMs: settings.pollIntervalMs,
          },
        },
        timeoutMs,
        signal: exec.signal,
      })
      if (!payload || payload.ok !== true) {
        throw new Error(payload && payload.error ? String(payload.error) : '画布插件没有返回执行结果')
      }
      return payload.result
    } catch (error) {
      if (error?.status === 404) {
        const wrapped = new Error('未找到 canvas-agent 画布插件的工具执行接口，请确认无界画布已安装并启用「画布代理与同步」插件（v2.0.0+）')
        wrapped.status = 404
        wrapped.cause = error
        throw wrapped
      }
      throw error
    }
  }

  // One shared system-prompt section for every wujie_* tool. Individual tool
  // descriptions stay short and only state what is unique to that tool; the
  // rules below apply to the whole family and are rendered once by DSH while
  // any of these tools is available to the viewing scope.
  const WUJIE_TOOL_GUIDANCE = Object.freeze({
    section: 'wujie-canvas-tools',
    order: 'TOOLS_SDK',
    text: [
      'Wujie Canvas tools (wujie_*) run through the local gateway and its canvas-agent plugin.',
      '- For model-based generation, call wujie_list_models then wujie_model_schema and pass only schema-defined params. Local input files must be absolute paths. Image generation/editing and video generation accept a top-level `loras` stack or `params.loras` (up to 10 {name, strength} entries from wujie_list_loras where supported).',
      '- waitSeconds controls only how long this call waits. Async video jobs that return queued/running or outlive the wait are owned by the gateway watchdog: it keeps polling, writes progress and final media back to the canvas, and finishes without another tool call. wujie_video_status is optional inspection; wujie_video_cancel cancels by task id and the watchdog records the terminal state.',
      '- Successful results include local output paths and are also published to the canvas as agent nodes. Failed/cancelled jobs are explicit errors, never success; retry by submitting a new task with a new id.',
      '- Local processing tools depend on the machine running canvas-agent: wujie_image_transform and wujie_video_frame need both ffmpeg and ffprobe; wujie_video_reference_prepare needs ffmpeg only. Missing binaries fail only those local tools with a clear error; gateway/ComfyUI tools are unaffected.',
      '- Video modes depend on the model: video-h3-ref2va-novdn needs mode "reference" with reference media or mode "text" for text-only. Missing references/modes or insufficient VRAM surface as errors. Video upscale accepts only workflows the gateway actually registers as upscale: default video-seedvr2-upscale, or video-relayvsr-2x when available; other IDs are rejected with not_upscale_workflow. RIFE interpolation may report numeric progress without step counts.',
    ].join('\n'),
  })

  const register = (tool) => {
    const toolName = tool.name
    const wrappedTool = {
      ...tool,
      guidance: tool.guidance ?? WUJIE_TOOL_GUIDANCE,
      async execute(args = {}, exec = {}) {
        return await runPluginTool(toolName, args, exec)
      },
    }
    const disposer = ctx.tools.register(wrappedTool)
    return disposer
  }

  // ---- wujie_list_models --------------------------------------------------
  register({
    name: 'wujie_list_models',
    description:
      'List image/video models currently available in the local Wujie Canvas gateway. '
      + 'Returns ids, type, label, modes and parameter keys; optional filters: type (image/video) and includeHidden (include draft/helper workflows).',
    parameters: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: ['image', 'video'],
          description: 'Optional filter: only image models or only video models.',
        },
        includeHidden: {
          type: 'boolean',
          description: 'Include models the canvas normally hides from its picker (draft/helper workflows). Default false.',
        },
      },
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          count: { type: 'integer' },
          models: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                type: { type: 'string' },
                label: { type: 'string' },
                params: { type: 'array', items: { type: 'string' } },
                modes: { type: 'array', items: { type: 'string' } },
                description: { type: 'string' },
                pickerHidden: { type: 'boolean' },
              },
              required: ['id', 'type', 'label'],
            },
          },
        },
        required: ['count', 'models'],
      },
      render: (_args, value) => jsonRender(value),
    },
    timeoutMs: 60000,
  })

  // ---- wujie_model_schema -------------------------------------------------
  register({
    name: 'wujie_model_schema',
    description:
      'Read one Wujie Canvas model\'s parameter definitions (keys, types, defaults, ranges, options) and selectable modes. '
      + 'Pass model exactly as returned by wujie_list_models before calling an image or video generation tool.',
    parameters: {
      type: 'object',
      properties: {
        model: { type: 'string', description: 'Model id from wujie_list_models, e.g. "image-qwen21" or "video-h3-ref2va-novdn".' },
      },
      required: ['model'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          model: { type: 'string' },
          type: { type: 'string' },
          label: { type: 'string' },
          defaultMode: { type: 'string' },
          modes: {
            type: 'array',
            items: {
              type: 'object',
              properties: { key: { type: 'string' }, label: { type: 'string' } },
              required: ['key'],
            },
          },
          parameterCount: { type: 'integer' },
          parameters: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                key: { type: 'string' },
                label: { type: 'string' },
                type: { type: 'string' },
                default: {},
                min: { type: 'number' },
                max: { type: 'number' },
                options: { type: 'array' },
                optionsTruncated: { type: 'integer' },
                description: { type: 'string' },
              },
              required: ['key'],
            },
          },
        },
        required: ['model', 'parameters'],
      },
      render: (_args, value) => jsonRender(value),
    },
    timeoutMs: 60000,
  })

  // ---- wujie_generate_image ----------------------------------------------
  register({
    name: 'wujie_generate_image',
    description:
      'Generate one or more images synchronously from a prompt with a Wujie Canvas model, then save them locally and publish them to the canvas. '
      + 'Supports optional mode, size, n and schema-driven params plus a loras stack; use wujie_edit_image for reference-image editing.',
    parameters: {
      type: 'object',
      properties: {
        model: { type: 'string', description: 'Available image model id, e.g. "image-z-image-turbo".' },
        loras: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, strength: { type: 'number' } }, required: ['name'] }, description: 'Optional LoRA stack (max 10); use wujie_list_loras for names.' },
        prompt: { type: 'string', description: 'What to draw (positive prompt).' },
        negative: { type: 'string', description: 'Optional negative prompt.' },
        size: { type: 'string', description: 'Optional output size "WIDTHxHEIGHT", e.g. "1024x1024".' },
        n: { type: 'integer', minimum: 1, maximum: 15, description: 'Optional image count (default 1).' },
        mode: { type: 'string', description: 'Optional workflow variant key from wujie_model_schema, e.g. "t2i".' },
        background: { type: 'string', description: 'Optional background, e.g. "transparent" when the workflow supports it.' },
        quality: { type: 'string', description: 'Optional quality keyword supported by the workflow.' },
        params: {
          type: 'object',
          description: 'Optional workflow-specific parameters object from wujie_model_schema, e.g. {"seed":123,"steps":8,"cfg":1}.',
          additionalProperties: true,
        },
      },
      required: ['model', 'prompt'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          model: { type: 'string' },
          seed: { type: 'integer' },
          count: { type: 'integer' },
          canvasNodesQueued: { type: 'integer' },
          canvasAgentJob: { type: 'string' },
          images: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                path: { type: 'string' },
                bytes: { type: 'integer' },
                mimeType: { type: 'string' },
              },
              required: ['path'],
            },
          },
        },
        required: ['model', 'count', 'images'],
      },
      render: (_args, value) => [{
        type: 'text',
        text: `生成 ${value.count} 张图片（${value.model}${value.seed !== undefined ? `，seed ${value.seed}` : ''}）：\n`
          + value.images.map((image) => `${image.path}（${Math.round(image.bytes / 1024)} KB）`).join('\n')
          + (value.canvasNodesQueued ? `\n已排队写入当前画布：${value.canvasNodesQueued} 张（打开画布项目后自动出现对应图片节点）` : ''),
      }],
    },
    timeoutMs: 16 * 60 * 1000,
  })

  // ---- wujie_edit_image ---------------------------------------------------
  register({
    name: 'wujie_edit_image',
    description:
      'Edit, inpaint, outpaint or remove elements in one or more local reference images with an edit-capable Wujie model. '
      + 'Choose a model/mode from wujie_model_schema (e.g. image-qwen21 edit/inpaint/outpaint/remove or image-h3image edit); blocks until the result is saved and published.',
    parameters: {
      type: 'object',
      properties: {
        model: { type: 'string', description: 'Image model id that supports editing variants, e.g. "image-qwen21".' },
        loras: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, strength: { type: 'number' } }, required: ['name'] }, description: 'Optional LoRA stack (max 10); use wujie_list_loras for names.' },
        prompt: { type: 'string', description: 'Edit instruction / description of the desired result.' },
        images: {
          type: 'array',
          items: { type: 'string' },
          minItems: 1,
          description: `Reference image paths (${IMAGE_PATH_HINT}); order matters.`,
        },
        mode: { type: 'string', description: 'Variant key from wujie_model_schema. Defaults to "edit" when the model has it, else the first non-t2i mode.' },
        negative: { type: 'string', description: 'Optional negative prompt.' },
        size: { type: 'string', description: 'Optional output size "WIDTHxHEIGHT".' },
        n: { type: 'integer', minimum: 1, maximum: 15, description: 'Optional result count (default 1; some single-shot modes force 1).' },
        params: {
          type: 'object',
          description: 'Optional workflow parameters (seed, steps, cfg, megapixels, etc.) from wujie_model_schema.',
          additionalProperties: true,
        },
      },
      required: ['model', 'prompt', 'images'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          model: { type: 'string' },
          mode: { type: 'string' },
          count: { type: 'integer' },
          canvasNodesQueued: { type: 'integer' },
          canvasAgentJob: { type: 'string' },
          images: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                path: { type: 'string' },
                bytes: { type: 'integer' },
                mimeType: { type: 'string' },
              },
              required: ['path'],
            },
          },
        },
        required: ['model', 'count', 'images'],
      },
      render: (_args, value) => [{
        type: 'text',
        text: `编辑完成：${value.count} 张图片（${value.model}${value.mode ? ` / ${value.mode}` : ''}）：\n`
          + value.images.map((image) => `${image.path}（${Math.round(image.bytes / 1024)} KB）`).join('\n')
          + (value.canvasNodesQueued ? `\n已排队写入当前画布：${value.canvasNodesQueued} 张（打开画布项目后自动出现对应图片节点）` : ''),
      }],
    },
    timeoutMs: 16 * 60 * 1000,
  })

  // ---- wujie_generate_video ----------------------------------------------
  register({
    name: 'wujie_generate_video',
    description:
      'Submit an asynchronous video-generation task to a Wujie Canvas video model; waitSeconds defaults to 30 and 0 returns right after submission. '
      + 'Accepts prompt, optional images (up to 8, order matters), videos/audios, seconds, size, ratio, mode and schema-driven params; returns the task id or, when the wait sees completion, the saved video path.',
    parameters: {
      type: 'object',
      properties: {
        model: { type: 'string', description: 'Available video model id, e.g. "video-h3-ref2va-novdn".' },
        loras: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, strength: { type: 'number' } }, required: ['name'] }, description: 'Optional LoRA stack (max 10); use wujie_list_loras for names.' },
        prompt: { type: 'string', description: 'What happens in the video: subject, action, camera, style.' },
        images: {
          type: 'array',
          items: { type: 'string' },
          description: `Optional local reference image paths (${IMAGE_PATH_HINT}); order matters, up to 8.`,
        },
        videos: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional local reference video paths (at most 1).',
        },
        audios: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional local reference audio paths (at most 2).',
        },
        seconds: { type: 'number', description: 'Optional clip length in seconds; workflows have their own limits.' },
        size: { type: 'string', description: 'Optional output size "WIDTHxHEIGHT".' },
        ratio: { type: 'string', description: 'Optional aspect ratio pass-through, e.g. "16:9".' },
        resolution_name: { type: 'string', description: 'Optional resolution/quality name pass-through used by some video workflows.' },
        mode: { type: 'string', description: 'Optional workflow variant key from wujie_model_schema.' },
        params: {
          type: 'object',
          description: 'Optional workflow parameters from wujie_model_schema, e.g. {"seed":123,"steps":8,"cfg":1}.',
          additionalProperties: true,
        },
        interpolation: { type: 'string', enum: ['off', '2x', '3x'], description: 'Optional frame interpolation (needs the interpolation plugin; default off).' },
        waitSeconds: { type: 'number', minimum: 0, maximum: 180, description: 'How long to poll before returning (default 30, max 180). Use 0 to return immediately.' },
      },
      required: ['model', 'prompt'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          status: { type: 'string' },
          progress: { type: 'number' },
          phase: { type: 'string' },
          step: { type: 'number' },
          totalSteps: { type: 'number' },
          model: { type: 'string' },
          error: { type: 'string' },
          path: { type: 'string' },
          bytes: { type: 'integer' },
          mimeType: { type: 'string' },
          createdAt: { type: 'string' },
          completedAt: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['id', 'status'],
      },
      render: (_args, value) => {
        if (value.path) {
          return [{ type: 'text', text: `视频任务 ${value.id} 已完成（${value.model || 'video'}）：${value.path}（${Math.round((value.bytes || 0) / 1024)} KB）` }]
        }
        if (VIDEO_TERMINAL.has(value.status)) {
          return [{ type: 'text', text: `视频任务 ${value.id} 状态：${value.status}${value.error ? ` — ${value.error}` : ''}` }]
        }
        return [{
          type: 'text',
          text: `视频任务 ${value.id} 已提交，当前状态 ${value.status}，进度 ${value.progress ?? 0}。`
            + '网关看门狗会在后台继续跟踪并自动回写画布结果，无需再次调用 wujie_video_status（也可主动查询进度）。',
        }]
      },
    },
    timeoutMs: 5 * 60 * 1000,
  })

  // ---- wujie_video_status -------------------------------------------------
  register({
    name: 'wujie_video_status',
    description:
      'Optionally inspect a Wujie Canvas video task by id; returns status, numeric progress, real step/totalSteps when supplied, timing and error. '
      + 'waitSeconds>0 blocks up to 180 seconds; a completed task is downloaded once to the local output directory and returns path/bytes.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Task id returned by wujie_generate_video.' },
        waitSeconds: { type: 'number', minimum: 0, maximum: 180, description: 'Poll up to this many seconds if the task is still running (default 0 = return immediately).' },
      },
      required: ['id'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          status: { type: 'string' },
          progress: { type: 'number' },
          phase: { type: 'string' },
          step: { type: 'number' },
          totalSteps: { type: 'number' },
          model: { type: 'string' },
          error: { type: 'string' },
          path: { type: 'string' },
          bytes: { type: 'integer' },
          mimeType: { type: 'string' },
          createdAt: { type: 'string' },
          completedAt: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['id', 'status'],
      },
      render: (_args, value) => jsonRender(value),
    },
    timeoutMs: 4 * 60 * 1000,
  })

  // ---- wujie_video_cancel -------------------------------------------------
  register({
    name: 'wujie_video_cancel',
    description:
      'Cancel a queued or running Wujie Canvas video task by task id. '
      + 'Queued tasks cancel immediately; running tasks enter cancelling and are interrupted in ComfyUI, and the returned snapshot may still show cancelling.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Video task id returned by wujie_generate_video.' },
      },
      required: ['id'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          status: { type: 'string' },
          progress: { type: 'number' },
          error: { type: 'string' },
        },
        required: ['id', 'status'],
      },
      render: (_args, value) => jsonRender(value),
    },
    timeoutMs: 60000,
  })

  // Toolkit adapter tools (implemented inside the canvas-agent plugin gateway).
  const forwarded = (name, description, parameters, timeoutMs) => register({
    name,
    description,
    parameters,
    output: { schema: { type: 'object' }, render: (_args, value) => jsonRender(value) },
    render: (_args, value) => jsonRender(value),
    timeoutMs,
  })
  forwarded('wujie_list_loras', 'List available ComfyUI LoRA weights, optionally filtered by name substring q. Returns file names usable as loras/params.loras stacks in supported generation tools.',
    { type: 'object', properties: { q: { type: 'string', description: 'Optional name filter' } } }, 60000)
  forwarded('wujie_image_upscale', 'Upscale one local image through a Wujie Canvas upscale workflow and publish the result to the canvas. model defaults to image-esrgan-upscale (fast RealESRGAN); image-seedvr2-upscale is an optional higher-quality workflow accepting params such as resolution, seed and color_correction.',
    { type: 'object', required: ['image'], properties: {
      image: { type: 'string', description: 'Absolute local path to the source image' },
      model: { type: 'string', description: 'Upscale workflow id, default image-esrgan-upscale' },
      params: { type: 'object', description: 'Workflow params (resolution/seed/color_correction/upscale_model)' },
      prompt: { type: 'string' },
    } }, 16 * 60 * 1000)
  forwarded('wujie_four_view', 'Generate one four-view character sheet (face close-up plus front, side and back full-body views) from one local character reference image using the image-krea2-four-view workflow. Optional prompt overrides the default four-view instruction; intended for a single character, not multi-character fusion.',
    { type: 'object', required: ['image'], properties: {
      image: { type: 'string', description: 'Absolute local path to the character reference image' },
      prompt: { type: 'string', description: 'Overrides the default four-view prompt' },
      params: { type: 'object' },
    } }, 16 * 60 * 1000)
  forwarded('wujie_image_transform', 'Locally rotate, crop, scale or split one image. Use angle for rotate; x/y/width/height for crop (normalized 0-1 or pixels); scale needs scale or width/height; rows/cols define a grid split. Outputs are saved locally and published to the canvas (split creates multiple images).',
    { type: 'object', required: ['image', 'operation'], properties: {
      image: { type: 'string' },
      operation: { type: 'string', enum: ['rotate', 'crop', 'scale', 'split'] },
      angle: { type: 'number', description: 'rotate degrees' },
      x: { type: 'number', description: 'crop left (0-1 normalized or pixels)' },
      y: { type: 'number' },
      width: { type: 'number', description: 'crop width or scale target width' },
      height: { type: 'number', description: 'crop height or scale target height' },
      scale: { type: 'number', description: 'scale multiplier' },
      rows: { type: 'integer', description: 'split rows, default 2' },
      cols: { type: 'integer', description: 'split cols, default 2' },
    } }, 10 * 60 * 1000)
  forwarded('wujie_video_interpolate', 'Interpolate a local video 2x or 3x with RIFE through the Wujie video-toolkit gateway for a smoother frame rate. multiplier defaults to 2x; waitSeconds defaults to 120 (max 180); returns task status and, on completion, the saved video path/bytes.',
    { type: 'object', required: ['video'], properties: {
      video: { type: 'string', description: 'Absolute local path to the video' },
      multiplier: { type: 'string', enum: ['2x', '3x'], description: 'Default 2x' },
      waitSeconds: { type: 'number', description: 'Seconds to wait, default 120; 0 returns immediately' },
    } }, 20 * 60 * 1000)
  forwarded('wujie_video_upscale', 'Upscale a local video with a gateway workflow registered as an upscale-category video workflow. model defaults to video-seedvr2-upscale; video-relayvsr-2x is a faster option when registered on the current gateway. waitSeconds defaults to 180 and returns task status plus the saved path when completed.',
    { type: 'object', required: ['video'], properties: {
      video: { type: 'string', description: 'Absolute local path to the source video' },
      model: { type: 'string', description: 'Gateway upscale-category video workflow id; default video-seedvr2-upscale, optionally video-relayvsr-2x when registered as upscale.' },
      params: { type: 'object' },
      waitSeconds: { type: 'number', description: 'Default 180' },
    } }, 25 * 60 * 1000)
  forwarded('wujie_video_frame', 'Extract one frame from a local video as PNG: position "first" (default), "last", or "time" with time in seconds. Returns the frame path/size and publishes it to the canvas.',
    { type: 'object', required: ['video'], properties: {
      video: { type: 'string' },
      position: { type: 'string', enum: ['first', 'last', 'time'], description: 'Default first' },
      time: { type: 'number', description: 'Seconds when position=time' },
    } }, 5 * 60 * 1000)
  forwarded('wujie_video_reference_prepare', 'Compose 2-4 local reference images into one PNG arranged left-to-right in a 2-column grid, as an approximate local preparation helper for video reference generation (not accelerated inference). width/height set each cell size (defaults 768x432).',
    { type: 'object', required: ['images'], properties: {
      images: { type: 'array', items: { type: 'string' }, description: '2-4 local image paths' },
      width: { type: 'integer', description: 'Cell width, default 768' },
      height: { type: 'integer', description: 'Cell height, default 432' },
    } }, 5 * 60 * 1000)

  // Sidebar page + embedded Wujie Canvas UI + canvas state/apply tools.
  // (canvas-host.js is the MIT-licensed pre-kernel dsh-wujie-canvas Host half,
  // adapted to DSH 0.3.x global tool registration; client.js is adapted similarly.)
  canvasApi = installCanvas(ctx, {
    prefix: settings.prefix,
    gateway: gatewayAtStartup(settings),
    workbenchRoot: settings.workbenchRoot,
    launcherPort: settings.launcherPort,
    port: settings.port ?? settings.canvasPort,
    assistantProvider: createDshAssistantProvider(ctx),
    // Use the installed, current Wujie Canvas front-end (v1.0.4) rather than a
    // bundled snapshot. The old DSH-embedded front-end build is not shipped.
    canvasDist: String(settings.canvasDist || '').trim()
      || (settings.workbenchRoot ? join(settings.workbenchRoot, 'infinite-canvas', 'web', 'dist') : ''),
    injectBridge: false,
    embedMode: true,
  })
}
