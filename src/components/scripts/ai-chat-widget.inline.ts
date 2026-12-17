/**
 * Подключает Yandex AI Studio и сохраняет виджет при SPA-переходах Quartz.
 * В custom-режиме сначала загружается отдельный JS-файл с AiStudioChatWidgetConfig,
 * затем стандартный загрузчик Яндекса без query-параметра channel-id.
 */
(() => {
  type Options = {
    enabled: boolean;
    mode: "default" | "custom";
    channelId: string;
    scriptUrl: string;
    customConfigUrl: string;
    excludeSlugs: string[];
    config: Record<string, unknown>;
  };
  type WidgetApi = { mount?: () => void; destroy?: () => void };
  const w = window as unknown as {
    __TDOC_AI_CHAT_OPTIONS__?: Options;
    __tdocAiChat?: { started: boolean; ready: boolean; mounted: boolean };
    AiStudioChatWidget?: WidgetApi;
    AiStudioChatWidgetConfig?: Record<string, unknown>;
  };
  const opts = w.__TDOC_AI_CHAT_OPTIONS__;
  if (!opts?.enabled) return;
  const state = (w.__tdocAiChat ??= { started: false, ready: false, mounted: false });
  if (state.started) return;
  state.started = true;

  const currentSlug = (): string => {
    const fromBody = document.body?.dataset?.slug;
    return fromBody || decodeURIComponent(location.pathname).replace(/^\/+|\/+$/g, "");
  };
  const isExcluded = (): boolean =>
    opts.excludeSlugs.some((p) => p && (currentSlug() === p || currentSlug().startsWith(p)));
  const api = (): WidgetApi | undefined => w.AiStudioChatWidget;
  let loaderScript: HTMLScriptElement | null = null;
  let configScript: HTMLScriptElement | null = null;

  const loadWidgetLoader = (): void => {
    if (loaderScript) return;
    if (opts.mode === "default") {
      w.AiStudioChatWidgetConfig = { ...(w.AiStudioChatWidgetConfig ?? {}), ...opts.config };
    }
    const url = new URL(opts.scriptUrl, location.href);
    if (opts.mode === "default") url.searchParams.set("channel-id", opts.channelId);
    loaderScript = document.createElement("script");
    loaderScript.src = url.toString();
    loaderScript.async = true;
    loaderScript.dataset.tdocAiChat = "";
    loaderScript.addEventListener("load", () => {
      state.ready = true;
      state.mounted = true;
      if (isExcluded()) unmount();
    });
    loaderScript.addEventListener("error", () => {
      console.warn("[ai-chat-widget] не удалось загрузить загрузчик Yandex AI Studio");
    });
    document.head.appendChild(loaderScript);
  };

  const injectScript = (): void => {
    if (opts.mode !== "custom") {
      loadWidgetLoader();
      return;
    }
    if (configScript || loaderScript) return;
    const url = new URL(opts.customConfigUrl, document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href || location.origin + "/");
    configScript = document.createElement("script");
    configScript.src = url.toString();
    configScript.async = false;
    configScript.dataset.tdocAiChatConfig = "";
    configScript.addEventListener("load", () => {
      if (!w.AiStudioChatWidgetConfig?.channelId) {
        console.warn("[ai-chat-widget] пользовательская конфигурация загружена, но channelId не задан");
      }
      loadWidgetLoader();
    }, { once: true });
    configScript.addEventListener("error", () => {
      console.warn("[ai-chat-widget] не удалось загрузить пользовательскую конфигурацию:", url.toString());
    }, { once: true });
    document.head.appendChild(configScript);
  };

  const unmount = (): void => {
    try { api()?.destroy?.(); } catch { /* виджет уже удалён */ }
    state.mounted = false;
  };
  const mount = (): void => {
    if (!state.ready) return;
    try {
      api()?.mount?.();
      state.mounted = true;
    } catch (e) {
      console.warn("[ai-chat-widget] не удалось смонтировать виджет", e);
    }
  };

  let first = true;
  const onNav = (): void => {
    if (first) {
      first = false;
      if (!isExcluded()) injectScript();
      return;
    }
    if (isExcluded()) { unmount(); return; }
    if (!loaderScript) { injectScript(); return; }

    // Quartz SPA replaces body nodes during navigation. The Yandex launcher
    // can therefore be detached from the DOM even though its loader remains
    // alive. Ask the existing widget instance to restore its launcher; do not
    // destroy it first, because destroy() may dispose internal state needed by
    // mount() and the official embed contract does not document that cycle.
    mount();
  };
  document.addEventListener("nav", onNav);
  // afterDOMLoaded выполняется при первичной загрузке; не полагаемся на nav,
  // который мог произойти до регистрации обработчика.
  onNav();
})();
