import { QuartzComponent } from '@quartz-community/types';

interface AiChatWidgetOptions {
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
declare const _default: (opts?: AiChatWidgetOptions) => QuartzComponent;

export { _default as AiChatWidget, type AiChatWidgetOptions };
