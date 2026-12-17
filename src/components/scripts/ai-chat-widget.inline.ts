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

  // Quartz's SPA router morphs document.body. Yandex injects its floating
  // launcher as a body-level node, so micromorph would otherwise remove it on
  // every route change. Track only nodes added directly to body outside the
  // Quartz app root, detach them before morphing, and restore them afterwards.
  const externalBodyNodes = new Set<HTMLElement>();
  const pendingBodyRestore = new Set<HTMLElement>();
  const isQuartzOwnedNode = (node: HTMLElement): boolean =>
    node.id === "quartz-root" || node.tagName.toLowerCase() === "route-announcer" ||
    node.classList.contains("navigation-progress") || node.tagName === "SCRIPT";
  const bodyObserver = new MutationObserver((records) => {
    for (const record of records) {
      for (const added of Array.from(record.addedNodes)) {
        if (added instanceof HTMLElement && !isQuartzOwnedNode(added)) {
          externalBodyNodes.add(added);
        }
      }
    }
  });
  if (document.body) bodyObserver.observe(document.body, { childList: true });
  const detachExternalBodyNodes = (): void => {
    for (const node of externalBodyNodes) {
      if (node.parentElement === document.body) {
        pendingBodyRestore.add(node);
        node.remove();
      }
    }
  };
  document.addEventListener("prenav", detachExternalBodyNodes);
  const restoreExternalBodyNodes = (): void => {
    for (const node of pendingBodyRestore) {
      if (!node.isConnected) document.body.appendChild(node);
    }
    pendingBodyRestore.clear();
  };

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
      if (isExcluded()) {
        detachExternalBodyNodes();
        state.mounted = false;
      }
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
    if (isExcluded()) {
      // Keep the widget detached on excluded routes without destroying the
      // Yandex instance; its original DOM is restored on the next allowed page.
      state.mounted = false;
      return;
    }
    if (!loaderScript) { injectScript(); return; }

    // Restore the original launcher DOM after Quartz has patched body.
    // The loader and its internal iframe/session remain alive across routes.
    restoreExternalBodyNodes();
  };
  document.addEventListener("nav", onNav);
  // afterDOMLoaded выполняется при первичной загрузке; не полагаемся на nav,
  // который мог произойти до регистрации обработчика.
  onNav();
})();
