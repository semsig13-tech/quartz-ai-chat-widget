// Generated from src/components/scripts/ai-chat-widget.inline.ts and src/components/AiChatWidget.tsx.
const ai_chat_widget_inline_default = "(() => {\n    const w = window;\n    const opts = w.__TDOC_AI_CHAT_OPTIONS__;\n    if (!opts?.enabled) return;\n    const state = (w.__tdocAiChat ?? (w.__tdocAiChat = { started: false, ready: false, mounted: false }));\n    if (state.started) return;\n    state.started = true;\n    const currentSlug = () => {\n        const fromBody = document.body?.dataset?.slug;\n        return fromBody || decodeURIComponent(location.pathname).replace(/^\\\\/+|\\\\/+$/g, \"\");\n    };\n    const isExcluded = () => opts.excludeSlugs.some((p) => p && (currentSlug() === p || currentSlug().startsWith(p)));\n    const api = () => w.AiStudioChatWidget;\n    let loaderScript = null;\n    let configScript = null;\n    const loadWidgetLoader = () => {\n        if (loaderScript) return;\n        if (opts.mode === \"default\") w.AiStudioChatWidgetConfig = { ...(w.AiStudioChatWidgetConfig ?? {}), ...opts.config };\n        const url = new URL(opts.scriptUrl, location.href);\n        if (opts.mode === \"default\") url.searchParams.set(\"channel-id\", opts.channelId);\n        loaderScript = document.createElement(\"script\");\n        loaderScript.src = url.toString();\n        loaderScript.async = true;\n        loaderScript.dataset.tdocAiChat = \"\";\n        loaderScript.addEventListener(\"load\", () => {\n            state.ready = true;\n            state.mounted = true;\n            if (isExcluded()) unmount();\n        });\n        loaderScript.addEventListener(\"error\", () => console.warn(\"[ai-chat-widget] не удалось загрузить загрузчик Yandex AI Studio\"));\n        document.head.appendChild(loaderScript);\n    };\n    const injectScript = () => {\n        if (opts.mode !== \"custom\") { loadWidgetLoader(); return; }\n        if (configScript || loaderScript) return;\n        const url = new URL(opts.customConfigUrl, document.querySelector('link[rel=\"canonical\"]')?.href || location.origin + \"/\");\n        configScript = document.createElement(\"script\");\n        configScript.src = url.toString();\n        configScript.async = false;\n        configScript.dataset.tdocAiChatConfig = \"\";\n        configScript.addEventListener(\"load\", loadWidgetLoader, { once: true });\n        configScript.addEventListener(\"error\", () => console.warn(\"[ai-chat-widget] не удалось загрузить пользовательскую конфигурацию:\", url.toString()), { once: true });\n        document.head.appendChild(configScript);\n    };\n    const unmount = () => { try { api()?.destroy?.(); } catch { /* виджет уже удалён */ } state.mounted = false; };\n    const mount = () => {\n        if (!state.ready) return;\n        try { api()?.mount?.(); state.mounted = true; }\n        catch (e) { console.warn(\"[ai-chat-widget] не удалось смонтировать виджет\", e); }\n    };\n    let first = true;\n    const onNav = () => {\n        if (first) { first = false; if (!isExcluded()) injectScript(); return; }\n        if (isExcluded()) { unmount(); return; }\n        if (!loaderScript) { injectScript(); return; }\n        unmount(); mount();\n    };\n    document.addEventListener(\"nav\", onNav);\n    if (document.readyState !== \"loading\") window.setTimeout(() => { if (first) onNav(); }, 0);\n})();";
const DEFAULT_SCRIPT_URL = "https://widget.aistudio.yandexcloud.net/scripts/widget-loader.js";
const toSafeJson = (value) => JSON.stringify(value).replace(/</g, "\\u003c").split(String.fromCharCode(8232)).join("\\u2028").split(String.fromCharCode(8233)).join("\\u2029");
const AiChatWidget_default = ((opts) => {
  const mode = opts?.mode === "custom" ? "custom" : "default";
  const channelId = opts?.channelId?.trim() ?? "";
  const customConfigUrl = opts?.customConfigUrl?.trim() ?? "";
  const options = {
    enabled: opts?.enabled !== false && (mode === "default" ? channelId.length > 0 : customConfigUrl.length > 0),
    mode,
    channelId,
    customConfigUrl,
    scriptUrl: opts?.scriptUrl?.trim() || DEFAULT_SCRIPT_URL,
    excludeSlugs: (opts?.excludeSlugs ?? []).map((s) => String(s)),
    config: opts?.config ?? {}
  };
  const AiChatWidget = (_props) => null;
  AiChatWidget.afterDOMLoaded = options.enabled ? "window.__TDOC_AI_CHAT_OPTIONS__ = " + toSafeJson(options) + ";" + String.fromCharCode(10) + ai_chat_widget_inline_default : "";
  return AiChatWidget;
});
export { AiChatWidget_default as AiChatWidget };
//# sourceMappingURL=index.js.map
