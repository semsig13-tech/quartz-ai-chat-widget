import type {
  QuartzComponent,
  QuartzComponentConstructor,
  QuartzComponentProps,
} from "@quartz-community/types";
// @ts-expect-error - Inline script is loaded as text (transpiled to JS) by the tsup text-loader.
import script from "./scripts/ai-chat-widget.inline.ts";

export type AiChatWidgetMode = "default" | "custom";

export interface AiChatWidgetOptions {
  /** Включает или отключает виджет. */
  enabled?: boolean;
  /** Режим подключения: стандартный URL с channel-id или пользовательский JS-файл конфигурации. */
  mode?: AiChatWidgetMode;
  /** Идентификатор канала Yandex AI Studio для стандартного режима. */
  channelId?: string;
  /** Адрес загрузчика виджета. */
  scriptUrl?: string;
  /** URL отдельного JS-файла, который задаёт window.AiStudioChatWidgetConfig (только mode: custom). */
  customConfigUrl?: string;
  /** Страницы, на которых виджет не показывается: slug или его начало. */
  excludeSlugs?: string[];
  /** Дополнительная конфигурация для стандартного режима. */
  config?: Record<string, unknown>;
}

const DEFAULT_SCRIPT_URL = "https://widget.aistudio.yandexcloud.net/scripts/widget-loader.js";

const toSafeJson = (value: unknown): string =>
  JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .split(String.fromCharCode(0x2028)).join("\\u2028")
    .split(String.fromCharCode(0x2029)).join("\\u2029");

export default ((opts?: AiChatWidgetOptions) => {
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
    config: opts?.config ?? {},
  };

  const AiChatWidget: QuartzComponent = (_props: QuartzComponentProps) => null;
  AiChatWidget.afterDOMLoaded = options.enabled
    ? `window.__TDOC_AI_CHAT_OPTIONS__ = ${toSafeJson(options)};\\n${script}`
    : "";
  return AiChatWidget;
}) satisfies QuartzComponentConstructor<AiChatWidgetOptions>;
