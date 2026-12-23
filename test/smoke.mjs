// Manual smoke harness for the Host-only Wujie bridge. Not shipped in the bundle.
// Usage: node test/smoke.mjs [--live] [--video]
//   default: list models + schema (read only)
//   --live: also generate one small image with the first available image model
//   --video: also submit a tiny video task and poll briefly (GPU work!)
import { apply } from '../index.js'

const tools = new Map()
const ctx = { tools: { register(tool) { tools.set(tool.name, tool); return () => tools.delete(tool.name) } } }
apply(ctx, {
  workbenchRoot: process.env.WUJIE_WORKBENCH_ROOT || '',
  outputDir: process.env.WUJIE_OUTPUT_DIR || '',
})

const args = new Set(process.argv.slice(2))
const controller = new AbortController()
const exec = { signal: controller.signal }

async function call(name, input) {
  const tool = tools.get(name)
  if (!tool) throw new Error('missing tool ' + name)
  const t0 = Date.now()
  try {
    const value = await tool.execute(input, exec)
    console.log(`\n[ok ${Date.now() - t0}ms] ${name}(${JSON.stringify(input).slice(0, 160)})`)
    console.log(JSON.stringify(value, null, 2))
    return value
  } catch (error) {
    console.log(`\n[FAIL ${Date.now() - t0}ms] ${name}: ${error.message}`)
    throw error
  }
}

console.log('registered tools:', [...tools.keys()].join(', '))
const models = await call('wujie_list_models', {})
const images = models.models.filter((m) => m.type === 'image')
const videos = models.models.filter((m) => m.type === 'video')
console.log(`\nimage models: ${images.map((m) => m.id).join(', ')}`)
console.log(`video models: ${videos.map((m) => m.id).join(', ')}`)

await call('wujie_model_schema', { model: 'image-qwen21' })
await call('wujie_model_schema', { model: 'video-h3-ref2va-novdn' })

if (args.has('--live')) {
  const good = images.find((m) => m.id === 'image-z-image-turbo') || images[0]
  const out = await call('wujie_generate_image', {
    model: good.id,
    prompt: 'a single ripe red apple on a clean white table, studio softbox lighting, product photo, simple composition',
    size: '512x512',
    params: { seed: 12345 },
  })
  console.log('generated files:', out.images.map((i) => i.path).join(', '))
}

if (args.has('--edit')) {
  const input = process.env.WUJIE_EDIT_INPUT
  if (!input) throw new Error('set WUJIE_EDIT_INPUT to the reference image path')
  await call('wujie_edit_image', {
    model: process.env.WUJIE_EDIT_MODEL || 'image-qwen21',
    prompt: process.env.WUJIE_EDIT_PROMPT || 'Turn the apple into a soft watercolor painting on white paper, keep the composition',
    images: [input],
    ...(process.env.WUJIE_EDIT_PARAMS ? { params: JSON.parse(process.env.WUJIE_EDIT_PARAMS) } : {}),
  })
}

if (args.has('--video')) {
  const good = videos.find((m) => m.id === 'video-h3-ref2va-novdn') || videos[0]
  const seconds = Number(process.env.WUJIE_TEST_SECONDS || 0) || undefined
  const refImage = process.env.WUJIE_TEST_VIDEO_IMAGE || ''
  const submitted = await call('wujie_generate_video', {
    model: good.id,
    prompt: 'a red apple slowly rotating on a white table, soft studio light, minimal product shot',
    size: process.env.WUJIE_TEST_VIDEO_SIZE || '768x448',
    waitSeconds: Number(process.env.WUJIE_TEST_WAIT || 15),
    ...(seconds ? { seconds } : {}),
    ...(refImage ? { images: [refImage] } : {}),
  })
  if (submitted.status !== 'completed' && submitted.status !== 'failed' && submitted.status !== 'cancelled') {
    if (process.env.WUJIE_TEST_CANCEL === '1') {
      await call('wujie_video_cancel', { id: submitted.id })
    } else {
      await call('wujie_video_status', { id: submitted.id, waitSeconds: Number(process.env.WUJIE_TEST_WAIT || 30) })
    }
  }
}

if (args.has('--status')) {
  const id = process.env.WUJIE_TASK_ID
  if (!id) throw new Error('set WUJIE_TASK_ID')
  await call('wujie_video_status', { id, waitSeconds: Number(process.env.WUJIE_TEST_WAIT || 0) })
}
