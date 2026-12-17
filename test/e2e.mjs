// Проверка в настоящем Chromium: настоящий micromorph (тот же, что в Quartz) + имитация загрузчика Яндекса.
// Запуск: npm run build && node test/e2e.mjs
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { AiChatWidget } = await import(pathToFileURL(path.join(here, "../dist/index.js")).href);

// Имитация загрузчика: читает channel-id из своего адреса, создаёт кнопку в <body>, даёт window.AiStudioChatWidget.
const MOCK_LOADER = `
(() => {
  const src = document.currentScript.src;
  const stats = (window.__mock = window.__mock || { mounts: 0, destroys: 0, channel: null });
  stats.channel = new URL(src).searchParams.get("channel-id");
  stats.configLocale = window.AiStudioChatWidgetConfig?.locale ?? null;
  let btn = null;
  const api = {
    mount() { if (btn && btn.isConnected) return; btn = document.createElement("button"); btn.id = "mock-trigger"; btn.textContent = "chat"; document.body.appendChild(btn); stats.mounts++; },
    destroy() { if (btn) btn.remove(); btn = null; stats.destroys++; },
  };
  window.AiStudioChatWidget = api;
  api.mount();
})();
`;

const pluginScript = (opts) => AiChatWidget(opts).afterDOMLoaded;
const MOCK_CONFIG = `window.AiStudioChatWidgetConfig = { locale: "ru" };`;
const OPTS = { channelId: "TEST_CHANNEL", scriptUrl: "/scripts/widget-loader.js", excludeSlugs: ["404"], config: { locale: "ru" } };

const page = (slug, mode, opts = OPTS, prefix = "") => `<!doctype html><html><head><meta charset="utf-8"><title>${slug}</title></head>
<body data-slug="${slug}">
<main><h1>${slug}</h1>
<a id="to-p1" href="${prefix}/p1.html">p1</a> <a id="to-p2" href="${prefix}/p2.html">p2</a> <a id="to-404" href="${prefix}/404.html">404</a></main>
<script type="module">
import micromorph from "/micromorph.mjs";
const notify = () => document.dispatchEvent(new CustomEvent("nav", { detail: { url: location.pathname } }));
async function go(url, push) {
  document.dispatchEvent(new CustomEvent("prenav", { detail: {} }));
  const html = new DOMParser().parseFromString(await fetch(url).then(r => r.text()), "text/html");
  if (push) history.pushState({}, "", url);
  document.title = html.title;
  await micromorph(document.body, html.body);   // как в quartz/components/scripts/spa.inline.ts
  notify();
}
window.addEventListener("click", (e) => { const a = e.target.closest("a"); if (!a) return; e.preventDefault(); go(a.href, true); });
window.addEventListener("popstate", () => go(location.href, false));
${mode === "plugin" ? "" : ""}
</script>
${mode === "plugin" ? `<script>${pluginScript(opts)}</script>` : `<script src="/scripts/widget-loader.js?channel-id=BARE"></script>`}
<script type="module">document.dispatchEvent(new CustomEvent("nav", { detail: {} }));</script>
</body></html>`;

const routes = {
  "/micromorph.mjs": ["text/javascript", fs.readFileSync(path.join(here, "micromorph.mjs"))],
  "/scripts/widget-loader.js": ["text/javascript", MOCK_LOADER],
  "/scripts/ai-chat-widget-config.js": ["text/javascript", MOCK_CONFIG],
};
for (const mode of ["plugin", "bare", "off", "nochannel", "custom"]) {
  for (const slug of ["p1", "p2", "404"]) {
    const opts = mode === "off" ? { ...OPTS, enabled: false } : mode === "nochannel" ? { ...OPTS, channelId: "" } : mode === "custom" ? { mode: "custom", customConfigUrl: "/scripts/ai-chat-widget-config.js", scriptUrl: "/scripts/widget-loader.js", excludeSlugs: ["404"] } : OPTS;
    routes[`/${mode}/${slug}.html`] = ["text/html", page(slug, mode === "bare" ? "bare" : "plugin", opts, `/${mode}`)];
  }
}
const server = http.createServer((req, res) => {
  const r = routes[new URL(req.url, "http://x").pathname];
  if (!r) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": r[0] }); res.end(r[1]);
});
await new Promise((ok) => server.listen(0, ok));
const base = `http://127.0.0.1:${server.address().port}`;

let failed = 0;
const check = (name, cond, extra = "") => { console.log(`${cond ? "✓" : "✗"} ${name}${extra ? "  " + extra : ""}`); if (!cond) failed++; };
const triggers = (p) => p.locator("#mock-trigger").count();
const settle = (p) => p.waitForTimeout(400);

const browser = await chromium.launch();
const ctx = await browser.newContext();

// 0. Без плагина (как сейчас, вставкой скрипта): SPA-переход удаляет кнопку чата.
{
  const p = await ctx.newPage(); await p.goto(`${base}/bare/p1.html`); await settle(p);
  const before = await triggers(p);
  await p.click("#to-p2"); await p.waitForURL("**/p2.html"); await settle(p);
  check("без плагина: после SPA-перехода кнопка пропадает (подтверждение проблемы)", before === 1 && (await triggers(p)) === 0, `было ${before}, стало ${await triggers(p)}`);
  await p.close();
}
// 1. С плагином.
{
  const p = await ctx.newPage(); const errors = []; p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await p.goto(`${base}/plugin/p1.html`); await settle(p);
  check("первая загрузка: ровно одна кнопка", (await triggers(p)) === 1);
  check("channel-id передан в адрес загрузчика", (await p.evaluate(() => window.__mock?.channel)) === "TEST_CHANNEL");
  check("config передан как window.AiStudioChatWidgetConfig", (await p.evaluate(() => window.AiStudioChatWidgetConfig?.locale)) === "ru");
  check("тег загрузчика добавлен один раз", (await p.locator("script[data-tdoc-ai-chat]").count()) === 1);

  await p.click("#to-p2"); await p.waitForURL("**/p2.html"); await settle(p);
  check("после SPA-перехода: одна кнопка", (await triggers(p)) === 1, `mounts=${await p.evaluate(() => window.__mock.mounts)}`);
  check("после SPA-перехода исходный DOM виджета сохранён без повторного mount/destroy", await p.evaluate(() => window.__mock.mounts === 1 && window.__mock.destroys === 0));
  await p.click("#to-p1"); await p.waitForURL("**/p1.html"); await settle(p);
  check("ещё переход: всё ещё одна кнопка", (await triggers(p)) === 1);
  check("повторные переходы сохраняют исходный экземпляр виджета", await p.evaluate(() => window.__mock.mounts === 1 && window.__mock.destroys === 0));
  check("загрузчик не подключался повторно", (await p.locator("script[data-tdoc-ai-chat]").count()) === 1);

  await p.click("#to-404"); await p.waitForURL("**/404.html"); await settle(p);
  check("исключённая страница (404): кнопки нет", (await triggers(p)) === 0);
  await p.goBack(); await settle(p);
  check("назад из исключённой страницы: кнопка вернулась", (await triggers(p)) === 1);
  await p.goBack(); await settle(p);
  check("кнопка одна и после истории браузера", (await triggers(p)) <= 1);
  check("в консоли нет ошибок", errors.length === 0, errors.join(" | "));
  await p.close();
}
// 2. Исключённая страница при первой загрузке.
{
  const p = await ctx.newPage(); await p.goto(`${base}/plugin/404.html`); await settle(p);
  check("первая загрузка на исключённой странице: загрузчик не подключён", (await p.locator("script[data-tdoc-ai-chat]").count()) === 0 && (await triggers(p)) === 0);
  await p.click("#to-p1"); await p.waitForURL("**/p1.html"); await settle(p);
  check("переход с исключённой на обычную: виджет появился", (await triggers(p)) === 1);
  await p.close();
}
// 4. Пользовательский режим: конфигурационный файл загружается до загрузчика, без channel-id в URL.
{
  const p = await ctx.newPage(); await p.goto(base + "/custom/p1.html"); await settle(p);
  check("custom: отдельный конфигурационный файл загружен один раз", (await p.locator("script[data-tdoc-ai-chat-config]").count()) === 1);
  check("custom: конфигурация применена до загрузчика", (await p.evaluate(() => window.__mock?.configLocale)) === "ru");
  check("custom: загрузчик не получает channel-id в URL", (await p.evaluate(() => window.__mock?.channel)) === null);
  await p.click("#to-p2"); await p.waitForURL("**/p2.html"); await settle(p);
  check("custom: виджет сохраняется после SPA-перехода", (await triggers(p)) === 1);
  await p.close();
}
// 3. Отключён или нет channelId.
for (const mode of ["off", "nochannel"]) {
  const p = await ctx.newPage(); await p.goto(`${base}/${mode}/p1.html`); await settle(p);
  check(`${mode}: ничего не подключается`, (await p.locator("script[data-tdoc-ai-chat]").count()) === 0 && (await triggers(p)) === 0);
  await p.close();
}
await browser.close(); server.close();
console.log(failed ? `\nПровалено проверок: ${failed}` : "\nВсе проверки пройдены");
process.exit(failed ? 1 : 0);
