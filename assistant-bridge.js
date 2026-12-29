/**
 * DSH model bridge for the Wujie Canvas built-in assistant.
 *
 * The embedded canvas talks to this loopback-only bridge (served by
 * canvas-host.js on the same origin) instead of asking the user for another
 * API key. Every call goes through DSH's own `llm` service and follows the
 * current DSH default provider/model (including the WorkBuddy account pool).
 */

function textOfContent(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  let out = ''
  for (const part of content) {
    if (typeof part === 'string') out += part
    else if (part && typeof part === 'object') {
      if (part.type === 'text' || part.type === 'input_text' || part.type === 'output_text') out += String(part.text ?? '')
      else if (typeof part.text === 'string' && !part.type) out += part.text
    }
  }
  return out
}

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function openAiToolsToDsh(tools) {
  if (!Array.isArray(tools)) return undefined
  const out = []
  for (const item of tools) {
    const fn = item && item.type === 'function' && isObject(item.function) ? item.function : item
    if (!isObject(fn) || typeof fn.name !== 'string' || !fn.name.trim()) continue
    out.push({
      name: fn.name.trim(),
      description: String(fn.description || '').slice(0, 4000),
      parameters: isObject(fn.parameters) ? fn.parameters : { type: 'object', properties: {} },
    })
  }
  return out.length > 0 ? out : undefined
}

function openAiHistoryToDsh(history, provider, model) {
  const systemParts = []
  const messages = []
  let index = 0
  for (const raw of Array.isArray(history) ? history : []) {
    if (!isObject(raw)) continue
    const role = String(raw.role || '')
    const text = textOfContent(raw.content)
    if (role === 'system' || role === 'developer') {
      if (text.trim()) systemParts.push(text)
      continue
    }
    if (role === 'user') {
      messages.push({ role: 'user', content: [{ type: 'text', text }] })
      index += 1
      continue
    }
    if (role === 'assistant') {
      const content = []
      if (text) content.push({ type: 'text', text })
      const calls = Array.isArray(raw.tool_calls) ? raw.tool_calls : []
      for (let i = 0; i < calls.length; i += 1) {
        const call = isObject(calls[i]) ? calls[i] : {}
        const fn = isObject(call.function) ? call.function : call
        const name = String(fn.name || call.name || '').trim()
        if (!name) continue
        const rawArgs = fn.arguments !== undefined ? fn.arguments : call.arguments
        const args = typeof rawArgs === 'string' ? rawArgs : JSON.stringify(rawArgs ?? {})
        content.push({
          type: 'tool-call',
          id: String(call.id || `call_${index}_${i}`),
          name,
          arguments: args || '{}',
        })
      }
      messages.push({
        role: 'assistant',
        id: `canvas-assistant-${index}`,
        source: { kind: 'model', provider, model },
        content,
      })
      index += 1
      continue
    }
    if (role === 'tool') {
      const callId = String(raw.tool_call_id || raw.callId || raw.source?.callId || '')
      if (!callId) continue
      messages.push({
        role: 'tool',
        id: `canvas-tool-${index}`,
        source: { kind: 'tool', callId },
        toolCallId: callId,
        content: [{ type: 'text', text: text || '(no output)' }],
        isError: raw.isError === true,
      })
      index += 1
    }
  }
  return { system: systemParts.join('\n\n') || undefined, messages }
}

function abortError() {
  const error = new Error('模型请求已取消')
  error.name = 'AbortError'
  return error
}

export function createDshAssistantProvider(ctx) {
  const getLlm = () => ctx?.llm || (typeof ctx?.get === 'function' ? ctx.get('llm') : undefined)
  const getDefaultModel = () => ctx?.agentDefaultModel || (typeof ctx?.get === 'function' ? ctx.get('agentDefaultModel') : undefined)
  const warn = (...args) => { try { ctx?.logger?.warn?.('[dsh-wujie-assistant]', ...args) } catch {} }

  function currentSelection() {
    try {
      const selection = getDefaultModel()?.currentSelection?.()
      if (!selection || typeof selection !== 'object') return null
      return {
        provider: String(selection.provider || ''),
        model: String(selection.model || ''),
        ...(selection.reasoningEffort ? { reasoningEffort: String(selection.reasoningEffort) } : {}),
      }
    } catch (error) {
      warn('read default model failed:', error?.message || String(error))
      return null
    }
  }

  async function configInfo() {
    const llm = getLlm()
    if (!llm) return { ok: false, error: 'DSH 的模型服务（llm）不可用' }
    const selection = currentSelection()
    if (!selection?.provider || !selection?.model) return { ok: false, error: 'DSH 尚未选择默认模型' }
    return {
      ok: true,
      mode: 'dsh',
      source: 'dsh',
      embedded: true,
      configured: true,
      hasKey: true,
      provider: selection.provider,
      model: selection.model,
      ...(selection.reasoningEffort ? { reasoningEffort: selection.reasoningEffort } : {}),
      label: `${selection.provider} · ${selection.model}`,
    }
  }

  async function modelsInfo() {
    const llm = getLlm()
    if (!llm) return { ok: false, error: 'DSH 的模型服务（llm）不可用' }
    const selection = currentSelection()
    let providers = []
    try {
      providers = await llm.listProviders()
    } catch (error) {
      return { ok: false, error: `读取 DSH 模型提供方失败：${error?.message || String(error)}` }
    }
    const models = []
    const seen = new Set()
    const warnings = []
    let truncated = false
    for (const provider of Array.isArray(providers) ? providers : []) {
      const providerId = String(provider?.id || provider?.provider || '').trim()
      if (!providerId) continue
      const providerName = String(provider?.name || providerId)
      let list = []
      try {
        list = await llm.listModels(providerId)
      } catch (error) {
        warnings.push(`${providerName}：${error?.message || String(error)}`)
        continue
      }
      for (const item of Array.isArray(list) ? list : []) {
        const id = String(item?.id || item?.model || '').trim()
        if (!id) continue
        const key = `${providerId}\u0000${id}`
        if (seen.has(key)) continue
        seen.add(key)
        if (models.length >= 500) {
          truncated = true
          break
        }
        models.push({
          provider: providerId,
          providerName,
          id,
          name: String(item?.name || id),
          ...(item?.description ? { description: String(item.description).slice(0, 240) } : {}),
        })
      }
      if (truncated) break
    }
    return {
      ok: true,
      default: selection?.provider && selection?.model
        ? { provider: selection.provider, model: selection.model }
        : null,
      models,
      ...(warnings.length > 0 ? { warnings } : {}),
      ...(truncated ? { truncated: true } : {}),
    }
  }

  async function chat(body, signal) {
    if (signal?.aborted) throw abortError()
    const llm = getLlm()
    if (!llm) return { ok: false, error: 'DSH 的模型服务（llm）不可用' }
    const fallbackSelection = currentSelection()
    let selection = fallbackSelection
    const requestedProvider = typeof body?.provider === 'string' ? body.provider.trim() : ''
    const requestedModel = typeof body?.model === 'string' ? body.model.trim() : ''
    if (requestedProvider && requestedModel) {
      const sameAsDefault = Boolean(
        fallbackSelection
        && fallbackSelection.provider === requestedProvider
        && fallbackSelection.model === requestedModel
      )
      selection = {
        provider: requestedProvider,
        model: requestedModel,
        ...(sameAsDefault && fallbackSelection.reasoningEffort ? { reasoningEffort: fallbackSelection.reasoningEffort } : {}),
      }
    }
    if (!selection?.provider || !selection?.model) return { ok: false, error: 'DSH 尚未选择可用模型' }
    const rawMessages = Array.isArray(body?.messages) ? body.messages : []
    if (rawMessages.length === 0) return { ok: false, error: '缺少对话消息' }
    const { system, messages } = openAiHistoryToDsh(rawMessages, selection.provider, selection.model)
    if (messages.length === 0) return { ok: false, error: '缺少可发送的消息' }
    const tools = openAiToolsToDsh(body?.tools)
    const options = {
      provider: selection.provider,
      model: selection.model,
      messages,
      ...(system ? { system } : {}),
      ...(tools ? { tools } : {}),
      temperature: Number.isFinite(Number(body?.temperature)) ? Math.max(0, Math.min(2, Number(body.temperature))) : 0.7,
      maxTokens: Number.isFinite(Number(body?.max_tokens))
        ? Math.max(64, Math.min(32000, Math.round(Number(body.max_tokens))))
        : 8192,
      ...(selection.reasoningEffort ? { reasoningEffort: selection.reasoningEffort } : {}),
      ...(signal ? { signal } : {}),
    }

    let text = ''
    let sawTextDelta = false
    const toolCalls = new Map()
    let usage = null
    let failure = null
    try {
      const stream = llm.stream(options)
      for await (const chunk of stream) {
        if (!chunk || typeof chunk !== 'object') continue
        if (chunk.type === 'text-delta') {
          if (typeof chunk.text === 'string' && chunk.text) {
            text += chunk.text
            sawTextDelta = true
          }
        } else if (chunk.type === 'tool-call-delta') {
          const id = String(chunk.id || `call_${toolCalls.size + 1}`)
          const entry = toolCalls.get(id) || { id, name: '', arguments: '' }
          if (chunk.name) entry.name = String(chunk.name)
          if (typeof chunk.argumentsDelta === 'string') entry.arguments += chunk.argumentsDelta
          toolCalls.set(id, entry)
        } else if (chunk.type === 'block-end') {
          const block = chunk.block
          if (block?.type === 'tool-call') {
            const id = String(block.id || `call_${toolCalls.size + 1}`)
            const entry = toolCalls.get(id) || { id, name: '', arguments: '' }
            if (block.name) entry.name = String(block.name)
            entry.arguments = typeof block.arguments === 'string'
              ? block.arguments
              : JSON.stringify(block.arguments ?? {})
            toolCalls.set(id, entry)
          } else if (block?.type === 'text' && !sawTextDelta && typeof block.text === 'string') {
            text += block.text
          }
        } else if (chunk.type === 'usage' && isObject(chunk.usage)) {
          usage = chunk.usage
        } else if (chunk.type === 'finish') {
          const reason = chunk.reason
          if (reason?.kind === 'error') {
            failure = reason.failure?.message || 'DSH 模型调用失败'
          } else if (reason?.kind === 'aborted' || signal?.aborted) {
            throw abortError()
          }
        }
      }
    } catch (error) {
      if (error?.name === 'AbortError' || signal?.aborted) throw error?.name === 'AbortError' ? error : abortError()
      return { ok: false, error: `DSH 模型调用失败：${error?.message || String(error)}` }
    }
    if (signal?.aborted) throw abortError()
    if (failure) return { ok: false, error: failure }

    const calls = []
    for (const entry of toolCalls.values()) {
      if (!entry.name) continue
      calls.push({
        id: entry.id,
        type: 'function',
        function: {
          name: entry.name,
          arguments: entry.arguments || '{}',
        },
      })
    }
    return {
      ok: true,
      message: {
        role: 'assistant',
        content: text || (calls.length > 0 ? '' : ' '),
        ...(calls.length > 0 ? { tool_calls: calls } : {}),
      },
      model: selection.model,
      provider: selection.provider,
      usage: usage ? {
        prompt_tokens: usage.inputTokens,
        completion_tokens: usage.outputTokens,
        total_tokens: usage.totalTokens ?? ((usage.inputTokens || 0) + (usage.outputTokens || 0)),
        ...usage,
      } : null,
    }
  }

  return { configInfo, modelsInfo, chat, currentSelection }
}
