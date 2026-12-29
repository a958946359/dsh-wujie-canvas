window.__ModuleLoader__.load({
  id: "dsh-wujie-bridge",
  factory(require) {
    const React = require("react");
    const h = React.createElement;
    const MAIN_ID = "wujie-canvas";
    const PANEL_URL = "/wujie/";
    const LOCALE_NS = "dsh-wujie-bridge";
    const STRINGS = {
      zh: {
        "app.title": "无界画布",
        "err.canvasUnavailable": "无法连接画布服务",
        "err.startFailed": "启动失败",
        "bar.starting": "正在启动…",
        "bar.start": "启动工作台",
        "bar.refresh": "刷新",
        "bar.fullscreen": "全屏",
        "bar.exitFullscreen": "退出全屏",
        "bar.checking": "检查本机工作台…",
        "bar.gatewayOnline": "网关在线",
        "bar.comfyOnline": "ComfyUI 在线",
        "bar.comfyOffline": "ComfyUI 离线",
        "bar.startingWorkbench": "本机工作台启动中…",
        "bar.notStarted": "本机工作台未启动",
        "cover.notStarted": "本机工作台未启动",
        "cover.notFound": "未找到无界工作台",
        "cover.bodyInstalled": "无界画布需要本机网关和 ComfyUI。启动会运行你已安装的工作台（含 ComfyUI），不会重复安装。",
        "cover.bodyMissing": "没有找到工作台目录：{root}。请先安装，或在插件配置里填写 workbenchRoot。",
        "cover.launcherOk": "检测到启动器已在运行，可直接启动画布。",
        "cover.startLocal": "启动本机工作台",
        "cover.browseOnly": "仅浏览画布",
        "cover.footDetect": "启动后会自动检测网关；ComfyUI 准备好后即可生成。",
        "cover.footSync": "若已在无界画布启用「画布代理与同步」插件，本页画布会和同一网关下其他本地浏览器的画布共享同步；否则数据仅保存在本页浏览器中。",
      },
      en: {
        "app.title": "Wujie Canvas",
        "err.canvasUnavailable": "Cannot connect to the canvas service",
        "err.startFailed": "Start failed",
        "bar.starting": "Starting…",
        "bar.start": "Start workbench",
        "bar.refresh": "Refresh",
        "bar.fullscreen": "Fullscreen",
        "bar.exitFullscreen": "Exit fullscreen",
        "bar.checking": "Checking local workbench…",
        "bar.gatewayOnline": "Gateway online",
        "bar.comfyOnline": "ComfyUI online",
        "bar.comfyOffline": "ComfyUI offline",
        "bar.startingWorkbench": "Local workbench starting…",
        "bar.notStarted": "Local workbench not started",
        "cover.notStarted": "Local workbench not started",
        "cover.notFound": "Wujie workbench not found",
        "cover.bodyInstalled": "Wujie Canvas needs the local gateway and ComfyUI. Starting it runs your installed workbench (including ComfyUI) without reinstalling anything.",
        "cover.bodyMissing": "Workbench directory not found: {root}. Install it first, or set workbenchRoot in the plugin config.",
        "cover.launcherOk": "The launcher is already running; you can start the canvas directly.",
        "cover.startLocal": "Start local workbench",
        "cover.browseOnly": "Browse canvas only",
        "cover.footDetect": "The gateway is detected automatically after startup; generation is available once ComfyUI is ready.",
        "cover.footSync": "With the Wujie Canvas Agent & Sync plugin enabled, this canvas shares edits with other local browsers using the same gateway; otherwise data stays only in this browser page.",
      },
    };
    let translateFn = null;
    function tr(key, params) {
      if (typeof translateFn === "function") {
        try {
          const value = translateFn(key, params);
          if (typeof value === "string" && value !== key) return value;
        } catch {}
      }
      let text = (STRINGS.zh && STRINGS.zh[key]) || key;
      if (params && typeof params === "object") {
        for (const name of Object.keys(params)) text = text.split("{" + name + "}").join(String(params[name]));
      }
      return text;
    }

    const buttonStyle = {
      border: "1px solid var(--dsw-alias-border-l1)",
      background: "var(--dsw-alias-bg-layer-2)",
      color: "var(--dsw-alias-label-primary)",
      borderRadius: 7,
      padding: "3px 8px",
      fontSize: 11,
      cursor: "pointer",
    };
    const primaryButtonStyle = {
      ...buttonStyle,
      borderColor: "var(--dsw-alias-brand-primary)",
      background: "var(--dsw-alias-button-primary-fill)",
      color: "var(--dsw-alias-label-primary-inverted)",
      fontWeight: 600,
      padding: "7px 14px",
      fontSize: 12,
    };

    function WujieIcon(props) {
      const size = (props && props.size) || 16;
      return h("svg", {
        width: size,
        height: size,
        viewBox: "0 0 24 24",
        fill: "none",
        "aria-hidden": true,
      }, h("path", {
        d: "M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z",
        fill: "currentColor",
      }));
    }

    function WujiePage(props) {
      const boxRef = React.useRef(null);
      const [nonce, setNonce] = React.useState(0);
      const [full, setFull] = React.useState(false);
      const [status, setStatus] = React.useState(null);
      const [starting, setStarting] = React.useState(false);
      const [startError, setStartError] = React.useState("");
      const [dismissed, setDismissed] = React.useState(false);
      React.useEffect(() => {
        const onChange = () => setFull(Boolean(document.fullscreenElement));
        document.addEventListener("fullscreenchange", onChange);
        return () => document.removeEventListener("fullscreenchange", onChange);
      }, []);

      React.useEffect(() => {
        let stopped = false;
        const tick = async () => {
          try {
            const response = await fetch("/wujie/__status", { cache: "no-store" });
            const body = await response.json();
            if (!stopped) setStatus(body);
          } catch {
            if (!stopped) setStatus((current) => current || { ok: false, error: tr("err.canvasUnavailable") });
          }
        };
        tick();
        const timer = window.setInterval(tick, 5000);
        return () => {
          stopped = true;
          window.clearInterval(timer);
        };
      }, []);

      React.useEffect(() => {
        if (status && status.gatewayOk) setDismissed(false);
      }, [status && status.gatewayOk]);

      const toggleFullscreen = () => {
        const el = boxRef.current;
        if (!el) return;
        if (document.fullscreenElement) void document.exitFullscreen();
        else void el.requestFullscreen?.();
      };

      const startWorkbench = async () => {
        if (starting || (status && status.starting)) return;
        setStarting(true);
        setStartError("");
        try {
          const response = await fetch("/wujie/__start", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: "{}",
          });
          const body = await response.json();
          if (!response.ok || body.ok === false) throw new Error(body.error || tr("err.startFailed"));
        } catch (error) {
          setStartError(error && error.message ? error.message : String(error));
        } finally {
          setStarting(false);
        }
      };

      const gatewayOk = Boolean(status && status.gatewayOk === true);
      const comfyOk = Boolean(status && status.comfyOk === true);
      const launcherOk = Boolean(status && status.launcherOk === true);
      const installed = !status || status.installed !== false;
      const busy = starting || Boolean(status && status.starting === true);
      const showCover = status !== null && !gatewayOk && !dismissed;
      const statusText = status === null
        ? tr("bar.checking")
        : gatewayOk
          ? tr("bar.gatewayOnline") + (comfyOk ? " · " + tr("bar.comfyOnline") : " · " + tr("bar.comfyOffline"))
          : status.starting
            ? tr("bar.startingWorkbench")
            : tr("bar.notStarted");
      const statusColor = gatewayOk ? (comfyOk ? "var(--dsw-alias-state-success-primary)" : "var(--dsw-alias-state-business-primary)") : "var(--dsw-alias-state-error-primary)";

      return h("div", {
        ref: boxRef,
        style: {
          display: "flex",
          flexDirection: "column",
          height: "100%",
          minHeight: 0,
          background: "var(--dsw-alias-bg-base)",
          color: "var(--dsw-alias-label-primary)",
        },
      },
        h("div", {
          style: {
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "6px 10px",
            borderBottom: "1px solid var(--dsw-alias-border-l1)",
            fontSize: 12,
            flex: "0 0 auto",
          },
        },
          h("span", { style: { color: "var(--dsw-alias-label-primary)", fontWeight: 600, marginRight: 4 } }, tr("app.title")),
          h("span", { style: { color: statusColor, fontSize: 11, marginRight: "auto" } }, statusText),
          !gatewayOk && installed ? h("button", {
            type: "button",
            onClick: startWorkbench,
            disabled: busy,
            style: primaryButtonStyle,
          }, busy ? tr("bar.starting") : tr("bar.start")) : null,
          h("button", { type: "button", onClick: () => setNonce((value) => value + 1), style: buttonStyle }, tr("bar.refresh")),
          h("button", { type: "button", onClick: toggleFullscreen, style: buttonStyle }, full ? tr("bar.exitFullscreen") : tr("bar.fullscreen"))
        ),
        h("div", {
          style: { position: "relative", flex: 1, minHeight: 0, display: "flex", minWidth: 0 },
        },
          h("div", { style: { position: "relative", flex: 1, minWidth: 0, minHeight: 0 } },
            h("iframe", {
              key: nonce,
              src: PANEL_URL,
              title: tr("app.title"),
              allow: "clipboard-read; clipboard-write; fullscreen",
              style: { position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, background: "var(--dsw-alias-bg-base)" },
            }),
            showCover ? h("div", {
              style: {
                position: "absolute",
                inset: 0,
                zIndex: 5,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 24,
                background: "var(--dsw-alias-bg-mask-1)",
                backdropFilter: "blur(4px)",
              },
            },
              h("div", {
                style: {
                  width: 460,
                  maxWidth: "90%",
                  padding: "28px 30px",
                  border: "1px solid var(--dsw-alias-border-l1)",
                  borderRadius: 16,
                  background: "var(--dsw-alias-bg-overlay)",
                  
                },
              },
                h("div", { style: { fontSize: 12, letterSpacing: 2, color: "var(--dsw-alias-label-tertiary)", marginBottom: 10 } }, tr("app.title")),
                h("h2", { style: { margin: "0 0 10px", fontSize: 20 } }, installed ? tr("bar.notStarted") : tr("cover.notFound")),
                h("p", { style: { margin: "0 0 12px", color: "var(--dsw-alias-label-secondary)", fontSize: 13, lineHeight: 1.8 } },
                  installed
                    ? tr("cover.bodyInstalled")
                    : tr("cover.bodyMissing", { root: status && status.workbenchRoot ? status.workbenchRoot : "—" })
                ),
                launcherOk ? h("p", { style: { margin: "0 0 16px", color: "var(--dsw-alias-link)", fontSize: 12 } }, tr("cover.launcherOk")) : null,
                startError ? h("p", { style: { margin: "0 0 12px", color: "var(--dsw-alias-state-error-primary)", fontSize: 12 } }, startError) : null,
                h("div", { style: { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" } },
                  installed ? h("button", {
                    type: "button",
                    onClick: startWorkbench,
                    disabled: busy,
                    style: primaryButtonStyle,
                  }, busy ? tr("bar.starting") : tr("cover.startLocal")) : null,
                  h("button", {
                    type: "button",
                    onClick: () => setDismissed(true),
                    style: buttonStyle,
                  }, tr("cover.browseOnly"))
                ),
                h("div", { style: { marginTop: 14, fontSize: 11, color: "var(--dsw-alias-label-tertiary)", lineHeight: 1.7 } },
                  tr("cover.footDetect"),
                  h("br", null),
                  tr("cover.footSync")
                )
              )
            ) : null
          )
        )
      );
    }

    function apply(ctx) {
      try {
        if (ctx.locale && typeof ctx.locale.bind === "function") {
          translateFn = ctx.locale.bind(LOCALE_NS);
          ctx.effect(() => ctx.locale.register(LOCALE_NS, STRINGS));
        }
      } catch (error) {
        console.warn("[dsh-wujie-bridge] locale registration failed", error && error.message ? error.message : error);
      }
      ctx.slots.inject("main", () => ctx.slots.register({
        name: "main",
        key: MAIN_ID,
        locale: LOCALE_NS,
      }, WujiePage));
      ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
        name: "sidebar.panellist",
        id: MAIN_ID,
        order: 30,
        locale: LOCALE_NS,
        label: () => tr("app.title"),
      }, WujieIcon));
    }

    return { inject: ["slots", "locale"], apply };
  },
});
