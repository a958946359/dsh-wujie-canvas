# NOTICE — Upstream Attribution and Thanks

This project (`a958946359/dsh-wujie-canvas`, package name `dsh-wujie-bridge`)
originates from **[1314521gjy/dsh-wujie-canvas](https://github.com/1314521gjy/dsh-wujie-canvas)**
v0.3.2, the original plugin project that brought 无界画布 (Wujie Canvas) into
DeepSeek Harness (DSH).

We sincerely thank the upstream author **GitHub [@1314521gjy](https://github.com/1314521gjy)**
and all upstream contributors for their original design, plugin skeleton,
embedded canvas page, local workbench server, and for releasing their work under
the MIT License. Their work made this project possible. This repository is a
community derivative adapted for DSH 0.3.x; it is not the official upstream
repository, and later changes are maintained here.

- `client.js` and `canvas-host.js` derive from the MIT-licensed upstream project
  at v0.3.2, adapted here for DSH 0.3.x slot/tool registration, a themed
  toolbar/status/startup-cover UI, thin forwarding to the `canvas-agent`
  gateway, and the DSH-model bridge for the canvas's built-in assistant. The
  former right-side DSH chat dock, message collapsing and voice-input entry
  were removed in 1.7.0. The upstream copyright and permission notice are
  retained verbatim in `LICENSE-wujie-canvas`.
- The **front-end is not bundled** by this plugin. It serves the user's installed
  无界画布 front-end from `<workbenchRoot>\infinite-canvas\web\dist` (v1.0.4 at the time of
  writing), which belongs to the user's workbench installation and keeps its own
  upstream license/notices.
- ComfyUI is licensed GPL-3.0 and is **not** bundled with this plugin. The
  plugin connects to a user-installed local ComfyUI through the user's
  无界工作台 gateway.
- No models, CUDA/PyTorch runtimes, API keys, or user data are included.
