# Quartz AI Chat Widget

Компонент для [Quartz 5](https://quartz.jzhao.xyz/): подключает чат-виджет Yandex AI Studio на все страницы портала и сохраняет его при переходах между страницами (SPA).

## Зачем нужен плагин

Quartz при переходе по ссылке не перезагружает страницу, а сравнивает `<body>` с новой страницей и удаляет всё, чего в ней нет. Кнопка и окно чата, которые создаёт загрузчик Яндекса, при этом пропадают. Плагин после каждого перехода пересоздаёт виджет через его API (`destroy` → `mount`). Это подтверждается тестом `test/e2e.mjs`: без плагина кнопка исчезает после первого перехода, с плагином — остаётся.

Состояние открытого диалога при переходе не сохраняется: окно чата создаётся заново, как и при обычной перезагрузке страницы.

## Подключение

В `quartz.config.yaml` добавьте запись в существующий раздел `plugins:` (второй раздел `plugins` создавать не нужно):

```yaml
plugins:
  - source: github:semsig13-tech/quartz-ai-chat-widget
    enabled: true
    options:
      channelId: "aac4u0vk9aqghuhieaii"
      excludeSlugs: ["404"]
    layout:
      position: header
      priority: 2
```

`channelId` — значение параметра `channel-id` из кода виджета в консоли Yandex AI Studio:

```html
<script src="https://widget.aistudio.yandexcloud.net/scripts/widget-loader.js?channel-id=<ЭТО ЗНАЧЕНИЕ>" async></script>
```

Для песочницы и основного портала используется один и тот же плагин; различается только `channelId` (если у них разные каналы).

## Параметры

| Параметр | Тип | По умолчанию | Описание |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `true` | Включает или отключает виджет. |
| `channelId` | `string` | — | Идентификатор канала Yandex AI Studio. Без него виджет не подключается. |
| `scriptUrl` | `string` | загрузчик Yandex AI Studio | Адрес загрузчика, если нужен другой. |
| `excludeSlugs` | `string[]` | `[]` | Страницы без виджета: slug или его начало (`"404"`, `"private/"`). |
| `config` | `object` | `{}` | Передаётся загрузчику как `window.AiStudioChatWidgetConfig` (например, `locale`, `position`). Допустимые поля определяет Яндекс. |

## Режимы подключения

Плагин поддерживает два режима, переключаемых параметром `mode` в `quartz.config.yaml`.

### Стандартный режим

~~~yaml
options:
  mode: default
  channelId: "aac4u0vk9aqghuhieaii"
  excludeSlugs: ["404"]
~~~

Плагин добавляет `channel-id` к URL загрузчика и передаёт объект `config` в `window.AiStudioChatWidgetConfig`.

### Пользовательская конфигурация из отдельного файла

~~~yaml
options:
  mode: custom
  customConfigUrl: "https://cdn.jsdelivr.net/gh/semsig13-tech/quartz-ai-chat-widget@main/config/ai-chat-widget-config.js"
  excludeSlugs: ["404"]
~~~

Файл конфигурации можно хранить отдельно от репозитория портала. В этом проекте общая конфигурация находится в `config/ai-chat-widget-config.js` и доступна через jsDelivr CDN. В `customConfigUrl` укажите CDN URL (как в примере выше). Чтобы изменить настройки виджета, достаточно обновить этот файл в ветке `main` плагина — пересборка Quartz-портала не требуется. Из-за кеширования CDN обновление может появиться с небольшой задержкой. Для другого портала можно использовать отдельный файл конфигурации или другой URL.

Пример содержимого файла конфигурации:

~~~js
window.AiStudioChatWidgetConfig = {
  channelId: "aac4u0vk9aqghuhieaii",
  locale: "ru",
  position: "bottom-right",
  chatTrigger: {
    animated: false,
    appearance: { backgroundColor: "#33856e" },
  },
  chat: {
    appearance: { accentColor: "#33856e" },
  },
};
~~~

В режиме `custom` плагин сначала загружает указанный JavaScript-файл, затем — `widget-loader.js` без query-параметра. `customConfigUrl` может быть как локальным URL портала, так и абсолютным HTTPS-адресом CDN.

Остальные параметры (`enabled`, `scriptUrl`, `excludeSlugs`) действуют в обоих режимах. Для возврата к стандартному варианту установите `mode: default` и укажите `channelId`.

## Как это работает

1. При первой загрузке страницы плагин добавляет в `<head>` тег `<script src="…widget-loader.js?channel-id=…" async>`. Загрузчик сам создаёт кнопку чата.
2. После каждого SPA-перехода (событие Quartz `nav`) плагин вызывает `window.AiStudioChatWidget.destroy()` и `mount()`.
3. На страницах из `excludeSlugs` виджет удаляется; при переходе на обычную страницу возвращается.

Пока виджет подключается, в плагине нет ничего, что хранит ключи: идентификатор канала — публичная часть адреса загрузчика.

## Разработка

```shell
npm install
npm run check      # типы и сборка
npm test           # проверка в Chromium (нужен Playwright)
```

Каталог `dist/` хранится в репозитории: Quartz устанавливает плагин из Git и не собирает его. После любых правок в `src/` выполните `npm run build` и закоммитьте `dist/`.

## Ограничения

- Тест использует имитацию загрузчика, написанную по поведению настоящего (`mount`, `destroy`, кнопка в `<body>`). Работу с настоящим загрузчиком проверьте на своём портале после подключения.
- Если Яндекс изменит API загрузчика (названия методов), плагин при ошибке вызова только запишет предупреждение в консоль.
