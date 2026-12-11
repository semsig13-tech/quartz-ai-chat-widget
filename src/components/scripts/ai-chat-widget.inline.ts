/**
 * Подключает виджет Yandex AI Studio и сохраняет его при SPA-переходах Quartz.
 *
 * Проблема: Quartz при переходе между страницами сравнивает <body> со страницей, пришедшей с сервера,
 * и удаляет всё, чего в ней нет, — в том числе кнопку и окно чата, которые создал загрузчик.
 * Решение: после каждого перехода пересоздаём виджет через его API (destroy → mount).
 * Если у загрузчика нет такого API, скрипт подключается заново.
 */
(() => {
  type Options = {
    enabled: boolean;
    channelId: string;
    scriptUrl: string;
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
  if (!opts || !opts.enabled || !opts.channelId) return;

  // Скрипт выполняется один раз, но защищаемся от повторного подключения.
  const state = (w.__tdocAiChat ??= { started: false, ready: false, mounted: false });
  if (state.started) return;
  state.started = true;

  const currentSlug = (): string => {
    const fromBody = document.body?.dataset?.slug;
    if (fromBody) return fromBody;
    return decodeURIComponent(location.pathname).replace(/^\/+|\/+$/g, "");
  };
  const isExcluded = (): boolean => {
    const slug = currentSlug();
    return opts.excludeSlugs.some((p) => p && (slug === p || slug.startsWith(p)));
  };
  const api = (): WidgetApi | undefined => w.AiStudioChatWidget;

  let scriptEl: HTMLScriptElement | null = null;

  const injectScript = (): void => {
    if (scriptEl) return;
    w.AiStudioChatWidgetConfig = { ...(w.AiStudioChatWidgetConfig ?? {}), ...opts.config };
    const url = new URL(opts.scriptUrl, location.href);
    url.searchParams.set("channel-id", opts.channelId);
    scriptEl = document.createElement("script");
    scriptEl.src = url.toString();
    scriptEl.async = true;
    scriptEl.dataset.tdocAiChat = "";
    scriptEl.addEventListener("load", () => {
      state.ready = true;
      state.mounted = true; // загрузчик монтирует виджет сам
      // Могли успеть перейти на страницу, где виджет не нужен.
      if (isExcluded()) unmount();
    });
    document.head.appendChild(scriptEl);
  };

  const unmount = (): void => {
    try {
      api()?.destroy?.();
    } catch {
      /* виджет уже удалён вместе со страницей */
    }
    state.mounted = false;
  };

  const mount = (): void => {
    if (!state.ready) return;
    const a = api();
    if (a?.mount) {
      try {
        a.mount();
        state.mounted = true;
      } catch (e) {
        console.warn("[ai-chat-widget] не удалось смонтировать виджет", e);
      }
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
      unmount();
      return;
    }
    if (!scriptEl) {
      injectScript();
      return;
    }
    // Quartz мог удалить кнопку и окно чата при переходе: пересоздаём.
    unmount();
    mount();
  };

  document.addEventListener("nav", onNav);
  // Страницы, открытые без SPA-события nav (на случай, если событие уже прошло до загрузки скрипта).
  if (document.readyState !== "loading") {
    window.setTimeout(() => {
      if (first) onNav();
    }, 0);
  }
})();
