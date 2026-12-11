import type {
  QuartzComponent,
  QuartzComponentConstructor,
  QuartzComponentProps,
} from "@quartz-community/types";
// @ts-expect-error - Inline script is loaded as text (transpiled to JS) by the tsup text-loader.
import script from "./scripts/ai-chat-widget.inline.ts";

export interface AiChatWidgetOptions {
  /** Включает или отключает виджет. */
  enabled?: boolean;
  /** Идентификатор канала из консоли Yandex AI Studio (параметр channel-id в коде виджета). */
  channelId?: string;
  /** Адрес загрузчика виджета. По умолчанию — загрузчик Yandex AI Studio. */
  scriptUrl?: string;
  /** Страницы, на которых виджет не показывается: slug или его начало, например "404" или "private/". */
  excludeSlugs?: string[];
  /**
   * Дополнительные настройки, которые передаются загрузчику как window.AiStudioChatWidgetConfig
   * (например, locale или position). Допустимые поля определяет Yandex AI Studio.
   */
  config?: Record<string, unknown>;
}

const DEFAULT_SCRIPT_URL = "https://widget.aistudio.yandexcloud.net/scripts/widget-loader.js";

/** JSON, безопасный для вставки внутрь <script>. */
const toSafeJson = (value: unknown): string =>
  JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .split(String.fromCharCode(0x2028)).join("\\u2028")
    .split(String.fromCharCode(0x2029)).join("\\u2029");

export default ((opts?: AiChatWidgetOptions) => {
  const channelId = opts?.channelId?.trim() ?? "";
  const options = {
    enabled: opts?.enabled !== false && channelId.length > 0,
    channelId,
    scriptUrl: opts?.scriptUrl?.trim() || DEFAULT_SCRIPT_URL,
    excludeSlugs: (opts?.excludeSlugs ?? []).map((s) => String(s)),
    config: opts?.config ?? {},
  };

  // Компонент ничего не рисует: нужен только скрипт, который Quartz подключает ко всем страницам.
  const AiChatWidget: QuartzComponent = (_props: QuartzComponentProps) => null;

  AiChatWidget.afterDOMLoaded = options.enabled
    ? `window.__TDOC_AI_CHAT_OPTIONS__ = ${toSafeJson(options)};\n${script}`
    : "";
  return AiChatWidget;
}) satisfies QuartzComponentConstructor<AiChatWidgetOptions>;
