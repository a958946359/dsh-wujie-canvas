# NOTICE

- `client.js` and `canvas-host.js` derive from the MIT-licensed
  https://github.com/1314521gjy/dsh-wujie-canvas (v0.3.2), adapted for DSH 0.3.x
  slot/tool registration. See `LICENSE-wujie-canvas`.
- The **front-end is not bundled** by this plugin. It serves the user's installed
  无界画布 front-end from `<workbenchRoot>\infinite-canvas\web\dist` (v1.0.4 at the time of
  writing), which belongs to the user's workbench installation and keeps its own
  upstream license/notices.
- ComfyUI is licensed GPL-3.0 and is **not** bundled with this plugin. The
  plugin connects to a user-installed local ComfyUI through the user's
  无界工作台 gateway.
- No models, CUDA/PyTorch runtimes, API keys, or user data are included.
