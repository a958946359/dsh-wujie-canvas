// Standalone contract check for the static DSH declarations. It starts no
// network work and exits after inspecting the 15 registered tool definitions.
// Run: node test/tools-contract.mjs
import assert from 'node:assert/strict'
import { apply } from '../index.js'

// Keep this required-argument map aligned with canvas-agent/tests/tools-contract.test.mjs.
const REQUIRED = {
  wujie_list_models: [],
  wujie_model_schema: ['model'],
  wujie_generate_image: ['model', 'prompt'],
  wujie_edit_image: ['model', 'prompt', 'images'],
  wujie_generate_video: ['model', 'prompt'],
  wujie_video_status: ['id'],
  wujie_video_cancel: ['id'],
  wujie_list_loras: [],
  wujie_image_upscale: ['image'],
  wujie_four_view: ['image'],
  wujie_image_transform: ['image', 'operation'],
  wujie_video_interpolate: ['video'],
  wujie_video_upscale: ['video'],
  wujie_video_frame: ['video'],
  wujie_video_reference_prepare: ['images'],
}

const tools = new Map()
try {
  apply({ effect: (fn) => fn(), tools: { register(tool) { tools.set(tool.name, tool); return () => tools.delete(tool.name) } } }, { workbenchRoot: '', outputDir: '' })
} catch (error) {
  // The tool declarations are registered before the canvas-host UI is installed.
  // Minimal fakes cannot provide every host facility; that later failure is irrelevant here.
  if (tools.size !== 15) throw error
}

assert.equal(tools.size, 15)
assert.deepEqual([...tools.keys()].sort(), Object.keys(REQUIRED).sort())
let guidance = null
for (const [name, tool] of tools) {
  assert.ok(tool.description && tool.description.length > 0, `${name} description`)
  assert.equal(tool.parameters?.type, 'object', `${name} parameters.type`)
  assert.equal(typeof tool.parameters.properties, 'object', `${name} parameters.properties`)
  const required = tool.parameters.required || []
  assert.deepEqual([...required].sort(), [...REQUIRED[name]].sort(), `${name} required contract`)
  for (const key of required) assert.ok(Object.hasOwn(tool.parameters.properties, key), `${name}.${key} declared`)
  assert.ok(tool.output?.schema, `${name} output schema`)
  assert.equal(tool.timeoutMs > 0, true, `${name} timeoutMs`)
  if (!guidance) guidance = tool.guidance
  assert.equal(tool.guidance, guidance, `${name} must share the same guidance object`)
}
assert.equal(guidance?.section, 'wujie-canvas-tools')
assert.equal(guidance?.order, 'TOOLS_SDK')
assert.match(guidance?.text || '', /watchdog/)
assert.match(guidance?.text || '', /ffprobe/)
assert.equal((guidance?.text || '').includes('video-esrgan_2x'), false)

const video = tools.get('wujie_video_upscale')
assert.match(video.description, /upscale/i)
assert.equal(video.description.includes('video-esrgan_2x'), false)
for (const name of ['wujie_generate_image', 'wujie_edit_image', 'wujie_generate_video']) {
  assert.equal(tools.get(name).parameters.properties.loras?.type, 'array', `${name} loras schema`)
}

console.log(`OK: DSH ${tools.size} tools, shared guidance ${guidance.text.length} chars, required/LoRA declarations match contract`)
process.exit(0)
