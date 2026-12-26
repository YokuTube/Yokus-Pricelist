// Bedientests im echten Browser (ohne Spiel, mit live-fake.py). Braucht Node und Playwright; dauert unter einer Minute.
//
// Start:  node tools/test.mjs             alle Tests
//         node tools/test.mjs Stream      nur Tests, deren Name passt (Regex)
//
// Die Seite kommt direkt aus dem Projektordner, das Internet ist abgeklemmt (Twitch, GitHub = Attrappen).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(import.meta.dirname, '..');
const SITE = 'http://localhost:8765', LIVE_PORT = 8799, LIVE = `http://127.0.0.1:${LIVE_PORT}`;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const only = new RegExp(process.argv[2] || '.');

const fake = spawn(process.platform === 'win32' ? 'python' : 'python3', [path.join(ROOT, 'tools/live-fake.py'), String(LIVE_PORT)], { stdio: 'ignore' });
const browser = await chromium.launch();
const results = [], pending = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const expect = (ok, what) => { if (!ok) throw new Error('erwartet: ' + what); };

/** Anfragen beantworten: Seite von der Platte, Live-Mod vom Testserver, alles andere Attrappe. `net` steuert Störungen. */
async function answer(route, net, site) {
  const req = route.request(), url = new URL(req.url());
  if (url.origin === SITE) {
    net.hits[url.pathname] = (net.hits[url.pathname] || 0) + 1;
    const special = site?.(url.pathname, net.hits[url.pathname]);
    if (special) return route.fulfill(special);
    const file = path.join(ROOT, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
    return fs.existsSync(file) ? route.fulfill({ body: fs.readFileSync(file), contentType: MIME[path.extname(file)] }) : route.fulfill({ status: 404, body: '' });
  }
  if (url.origin === LIVE) {
    const cors = { 'access-control-allow-origin': SITE, 'access-control-allow-headers': 'authorization,content-type,if-none-match', 'access-control-expose-headers': 'ETag' };
    if (net.down()) return route.abort();
    if (net.noImages && /\/api\/(img|animalimg|portrait|art)\//.test(url.pathname)) return route.fulfill({ status: 404, headers: cors, body: '' });
    const headers = { origin: SITE };
    for (const k of ['authorization', 'content-type', 'if-none-match']) if (req.headers()[k]) headers[k] = req.headers()[k];
    const res = await fetch(req.url(), { method: req.method(), headers, body: req.method() === 'POST' ? req.postData() : undefined }).catch(() => null);
    return res ? route.fulfill({ status: res.status, headers: { ...Object.fromEntries(res.headers), ...cors }, body: Buffer.from(await res.arrayBuffer()) }) : route.abort();
  }
  const open = { 'access-control-allow-origin': '*' };
  if (url.hostname === 'api.github.com') return route.fulfill({ status: net.github, headers: open, body: '{}' });
  if (url.hostname === 'raw.githubusercontent.com') { net.raw += 1; return route.fulfill({ status: 200, headers: open, body: '{"online":false,"stream":false}' }); }
  return route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Attrappe</p>' });
}

/** o: size [b, h], errors = Konsolenfehler erlaubt, site = eigene Antworten für Dateien der Seite. */
function test(name, o, run) {
  if (!only.test(name)) return;
  pending.push(async () => {
    const [width, height] = o.size || [1280, 900];
    const ctx = await browser.newContext({ viewport: { width, height }, locale: 'de-DE', permissions: ['clipboard-read', 'clipboard-write'] });
    const net = { hits: {}, raw: 0, github: 404, noImages: false, down: () => false }, problems = [];
    await ctx.route('**/*', (r) => answer(r, net, o.site));
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) problems.push(m.text()); });
    const open = (hash, live = false) => page.goto(`${SITE}/${live ? `?live=${LIVE}` : ''}${hash}`);
    const go = (hash) => page.evaluate((h) => { location.hash = h; }, hash);
    const text = (sel) => page.textContent(sel);
    try {
      await run({ page, net, open, go, text });
      if (problems.length && !o.errors) throw new Error('Konsole: ' + problems[0]);
      results.push(`ok    ${name}`);
    } catch (e) { results.push(`FEHLT ${name}: ${e.message.replace(/\s*\n\s*/g, ' ').slice(0, 900)}`); process.exitCode = 1; }
    await ctx.close();
  });
}

const link = async ({ page, open }) => { await open('#/start', true); await page.click('.live-strip [data-live="connect"]'); await page.waitForSelector('.live-me'); };
const cssPx = (page, name) => page.evaluate((n) => parseInt(getComputedStyle(document.documentElement).getPropertyValue(n), 10), name);

// ---------- Preisliste ----------
for (const [size, label] of [[[390, 844], 'Handy'], [[1500, 900], 'PC']]) {
  test(`Alle Reiter öffnen ohne Fehler und ohne Querscrollen (${label})`, { size }, async ({ page, open, go }) => {
    await open('#/start', true);
    await page.waitForSelector('.live-strip:not([hidden])');
    await go('#/mehr'); await page.waitForSelector('.more-tile');
    const ids = await page.$$eval('.tab, a.more-tile', (l) => l.map((a) => a.hash));
    expect(ids.length === 16 && await page.evaluate(() => { const t = document.querySelector('#tabs'); return t.scrollWidth <= t.clientWidth; }), 'alle Bereiche erreichbar, Reiter passen ohne Wischen');
    for (const id of [...ids, '#/wetter']) {
      await go(id); await sleep(350);
      expect(!/nicht verfügbar/.test(await page.textContent('#view')), id + ' zeigt Inhalt');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id + ' ohne Querscrollen');
    }
  });
}
test('Befehl kopieren', {}, async ({ page, open, text }) => {
  await open('#/befehle/bal');
  await page.click('.cmd-card[data-cmd="bal"] [data-copy]');
  expect(await page.evaluate(() => navigator.clipboard.readText()) === '!bal', 'Zwischenablage enthält !bal');
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('gesperrt')); document.execCommand = () => false; });
  await page.click('.cmd-card[data-cmd="bal"] [data-copy]'); await sleep(80);
  expect(/klappt hier nicht/.test(await text('#toast')), 'Fehlschlag wird gemeldet');
});
test('Startsuche findet dasselbe wie der Reiter', {}, async ({ page, open, text }) => {
  await open('#/start');
  await page.fill('#u-search', 'überfall');
  await page.waitForSelector('#u-results a[href="#/events"]');
  const n = (await text('#u-results')).match(/Events \((\d+)\)/)[1];
  await page.click('#u-results a[href="#/events"]');
  await page.waitForFunction((x) => document.querySelector('#e-count')?.textContent === `${x} Treffer`, n);
});
test('Menge: gedrückt halten, loslassen, Tastatur', {}, async ({ page, open, text }) => {
  await open('#/items');
  await page.click('.it-tile >> nth=0');
  const plus = page.locator('.qty-btn[data-d="1"]'), value = async () => Number(await page.inputValue('.qty'));
  await plus.scrollIntoViewIfNeeded(); await sleep(400); await plus.hover();
  await page.mouse.down(); await sleep(1100); await page.mouse.up();
  const held = await value(); expect(held >= 4, 'Halten zählt weiter: ' + held);
  await sleep(300); expect(await value() === held, 'nach dem Loslassen steht die Zahl');
  await plus.focus(); await page.keyboard.press('Enter');
  expect(await value() === held + 1 && (await text('.item-detail .cmd .txt')).endsWith(` ${held + 1}`), 'Taste zählt 1, Befehl trägt die Menge');
});
test('Fehlende Datendatei betrifft nur ihren Teil', { errors: true, site: (p) => (p === '/data/Traits.json' ? { status: 404, body: '' } : null) }, async ({ open, text }) => {
  await open('#/start'); expect(/Traits\.json/.test(await text('.warn')), 'Hinweis nennt die Datei');
});

test('Kleine Store-Datei ergibt dieselben Items wie die großen', {}, async ({ page, net, open }) => {
  await open('#/items'); await page.waitForSelector('.it-tile');
  expect(!net.hits['/data/StoreItems.json'] && !net.hits['/data/RICSExtras_Labels.json'], 'große Dateien werden nicht geladen');
  const [small, big] = await page.evaluate(async () => {
    const { loadAll } = await import('/assets/js/shop/data.js');
    const d = await loadAll(), key = (l) => JSON.stringify(l.filter((i) => i.available).sort((a, b) => (a.defName < b.defName ? -1 : 1))), before = key(d.items);
    await d.loadAllItems();
    return [before, key(d.items)];
  });
  expect(small === big && small.length > 1000, 'Namen, Preise, Befehle und Beschreibungen gleich');
});
test('Neu hochgeladene Items erscheinen auch ohne passende Store-Datei', { site: (p) => (p === '/data/meta.json' ? { body: '{"updatedAt":"2099-01-01T00:00:00Z","files":[]}', contentType: 'application/json' } : p === '/data/StoreItems.json' ? { body: JSON.stringify({ items: { Ganzneu: { DefName: 'Ganzneu', CustomName: 'Ganz neu', BasePrice: 5, Enabled: true, modactive: true, Category: 'Misc' } } }), contentType: 'application/json' } : null) }, async ({ page, open }) => {
  await open('#/items'); await page.waitForSelector('.it-tile[data-item="Ganzneu"]');
});
test('Nicht verkaufte Items werden erst bei Bedarf geholt', {}, async ({ page, net, open }) => {
  await open('#/items'); await page.waitForSelector('.it-tile');
  await page.fill('#i-search', 'thrumbo');
  await page.waitForFunction(() => /wird aber gerade nicht verkauft/.test(document.querySelector('#i-hint').textContent));
  expect(net.hits['/data/StoreItems.json'] === 1, 'einmal geladen');
});
test('Was kann ich mir leisten? (ohne Live-Verbindung)', {}, async ({ page, open }) => {
  await open('#/events'); await page.waitForSelector('.ev-card');
  await page.fill('[data-budget-in]', '500'); await sleep(200);
  const costs = await page.$$eval('.ev-card [data-cost]', (l) => l.map((x) => Number(x.dataset.cost)));
  expect(costs.length > 0 && costs.every((c) => c <= 500), 'nur bezahlbare Events');
  await page.click('[data-afford]'); await page.selectOption('#e-sort', 'price-desc');
  expect(/^noch [\d.]+$/.test(await page.textContent('.ev-card .need')), 'fehlender Betrag steht dabei');
  await page.reload(); await page.waitForSelector('.ev-card'); expect(await page.inputValue('[data-budget-in]') === '500', 'Münzstand gemerkt');
});
test('Merkliste: Stern, Startseite, Filter, wieder entfernen', {}, async ({ page, open, go }) => {
  await open('#/events'); await page.waitForSelector('.ev-card');
  expect(await page.locator('[data-flag="__fav"]').isHidden(), 'Filterknopf versteckt, solange nichts gemerkt ist');
  await page.click('.ev-card .star >> nth=0'); await page.click('[data-flag="__fav"]');
  expect(await page.locator('.ev-card').count() === 1, 'Filter zeigt das eine Event');
  await go('#/items'); await page.click('.it-tile >> nth=1'); await page.click('.item-detail .star');
  await page.reload(); await go('#/start'); await page.waitForSelector('.fav-tile');
  expect(await page.locator('.fav-tile').count() === 2, 'beide auf der Startseite');
  await page.click('.fav-tile >> nth=0'); await page.waitForSelector('.favs .item-detail .qty');
  await page.click('.favs .star'); await page.click('.fav-tile'); await page.click('.fav-open .star');
  expect(await page.locator('.favs').count() === 0, 'leer = kein Abschnitt');
});
const firstTiles = (page) => page.$$eval('#s-list .it-tile', (l) => l.slice(0, 3).map((x) => x.dataset.item + (x.querySelector('.nb')?.textContent || '')).join());
test('Startseite: Neues steht vorne, sonst Bekanntes', { site: (p) => (p === '/data/changes.json' ? { body: JSON.stringify({ uploads: [{ at: new Date().toISOString(), items: { MealSurvivalPack: [null, 9], WoodLog: [9, 1], GR_EldritchMilk: [null, 1] }, events: {}, weather: {} }] }), contentType: 'application/json' } : null) }, async ({ page, open }) => {
  await open('#/start'); await page.waitForSelector('#s-list .it-tile');
  expect(await firstTiles(page) === 'MealSurvivalPackneu,WoodLogbilliger,Steel', 'Reihenfolge: ' + await firstTiles(page));
});
test('PC: Kategorien ohne Abschneiden, Schild „neu“ bleibt klein, breiter Schirm wird genutzt', { size: [1920, 1080] }, async (t) => {
  const { page } = t;
  await link(t); await page.waitForSelector('#s-pawns .kol-tile');
  const m = await page.evaluate(() => { const w = (s) => document.querySelector(s)?.getBoundingClientRect().width, c = document.querySelector('#s-cats'); return { cut: c.scrollWidth - c.clientWidth, view: w('#s-shop'), cols: getComputedStyle(document.querySelector('#s-list')).gridTemplateColumns.split(' ').length, nb: Math.max(0, ...[...document.querySelectorAll('.it-tile .nb')].map((e) => e.getBoundingClientRect().width)) }; });
  expect(m.cut <= 0 && m.cols >= 8 && m.view > 1250 && m.nb < 60, JSON.stringify(m));
});
test('Startseite ohne Spiel: direkt Items, Kategorie, Menge', { size: [390, 844], site: (p) => (p === '/data/changes.json' ? { status: 404, body: '' } : null) }, async ({ page, open, text }) => {
  await open('#/start'); await page.waitForSelector('#s-list .it-tile');
  expect((await firstTiles(page)).startsWith('Steel,') && await page.locator('.nb').count() === 0, 'Bekanntes zuerst, keine Plaketten');
  expect((await page.locator('#s-list .it-tile >> nth=0').boundingBox()).y < 420 && await page.locator('#s-pawns').isHidden(), 'Items ohne Scrollen sichtbar');
  await page.click('#s-list .it-tile >> nth=0'); expect(/^!buy \S+$/.test(await text('#s-list .item-detail .cmd .txt')), 'Befehl mit Menge');
  await page.click('#s-cats .cat-btn >> nth=1');
  expect(!(await firstTiles(page)).startsWith('Steel') && await page.locator('#s-list .item-detail').count() === 0, 'Kategorie filtert');
  expect((await page.$$eval('.tab', (l) => l.map((a) => a.textContent))).join() === 'Start,Items,Events,Befehle,Mehr', 'ohne Spiel nur passende Reiter');
});

// ---------- Start und Zwischenspeicher ----------
test('Gemischter Zwischenspeicher: lädt einmal frisch', { errors: true, site: (p, n) => (p === '/assets/js/tabs.js' && n === 1 ? { status: 404, body: '' } : null) }, async ({ page, open }) => {
  await open('#/items'); await page.waitForSelector('.it-tile');
});
test('Seite kaputt: Meldung statt Endlosschleife', { errors: true, site: (p) => (p === '/assets/js/core/html.js' ? { body: 'export const x = 1;', contentType: 'text/javascript' } : null) }, async ({ page, net, open }) => {
  await open('#/items');
  await page.waitForFunction(() => /konnte nicht geladen/.test(document.getElementById('view').textContent)); await sleep(400);
  expect(net.hits['/'] === 2, 'genau ein Neuladen');
});
test('GitHub-Abruflimit: live.json kommt aus der Rohdatei', {}, async ({ page, net, open }) => {
  net.github = 403;
  await open('#/start'); await page.waitForSelector('#u-search'); await sleep(400);
  expect(net.raw === 1 && await page.locator('#stream-wrap').isHidden(), 'Rohdatei gelesen, „stream: false“ wirkt');
});

// ---------- Stream ----------
test('Stream: Reiter- und Lagewechsel lädt die iframes nicht neu', { size: [1500, 900] }, async ({ page, open, go }) => {
  await open('#/start'); await page.click('[data-stream-start]');
  await page.evaluate(() => { window.frames0 = [...document.querySelectorAll('#stream-dock iframe')]; });
  for (const b of ['[data-stream-more]', '[data-stream-pos="left"]', '[data-stream-chatside="right"]', '[data-stream-pos="bottom"]', '[data-stream-pos="top"]', '[data-stream-pos="right"]', '[data-stream-collapse]', '#stream-strip']) await page.click(b);
  for (const h of ['#/items', '#/events', '#/start']) { await go(h); await sleep(80); }
  expect(await page.evaluate(() => frames0.length === 2 && frames0.every((f) => f.isConnected)), 'dieselben zwei iframes');
});
test('Handy: Stream klein mit einem Tipp, nichts überdeckt ihn', { size: [390, 844] }, async (t) => {
  const { page, go } = t;
  await link(t); await page.click('#stream-small'); await page.waitForSelector('body.stream-mini #stream-dock iframe');
  await page.evaluate(() => { window.frame0 = document.querySelector('.stream-frame iframe'); });
  const hits = (sel) => page.evaluate((s) => { const a = document.querySelector('.stream-frame').getBoundingClientRect(), l = [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).filter((b) => b.width); return { n: l.length, over: l.filter((b) => b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top).length }; }, sel);
  const free = async (sel) => { const h = await hits(sel); expect(h.n > 0 && h.over === 0, `${sel} liegt neben dem Stream (${JSON.stringify(h)})`); };
  await free('.stream-mini-btn');
  await go('#/items'); await page.click('.it-tile >> nth=7'); await page.waitForSelector('.item-detail .buy-now'); await sleep(900); await free('.item-detail .buy-now');
  await go('#/kolonie'); await page.waitForSelector('.vote-pill'); await free('.vote-pill');
  await page.click('.vote-pill'); await free('.vote-card');
  await page.click('[data-stream-expand]');
  expect(await page.evaluate(() => frame0.isConnected && !document.body.classList.contains('stream-mini')), 'groß: derselbe Stream läuft weiter');
});
test('Stream: Griffe ziehen, Pfeiltasten, Doppelklick', { size: [1500, 900] }, async ({ page, open }) => {
  await open('#/start'); await page.waitForSelector('body.stream-side-right');
  const drag = async (sel, dx, dy) => {
    const b = await page.locator(sel).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 5 }); await page.mouse.up();
  };
  const start = await cssPx(page, '--side-w');
  await page.click('#stream-resizer'); expect(await cssPx(page, '--side-w') === start, 'Antippen ändert nichts');
  await drag('#stream-resizer', -100, 0); expect(await cssPx(page, '--side-w') === start + 100, 'Ziehen um 100');
  await page.reload(); await page.waitForSelector('body.stream-side-right'); expect(await cssPx(page, '--side-w') === start + 100, 'Breite gemerkt');
  await page.focus('#stream-resizer'); await page.keyboard.press('ArrowRight'); expect(await cssPx(page, '--side-w') === start + 80, 'Pfeiltaste');
  await page.dblclick('#stream-resizer'); expect(await cssPx(page, '--side-w') === 440, 'Doppelklick setzt zurück');
  await drag('#stream-split', 0, -60); expect(await page.evaluate(() => JSON.parse(localStorage['ys-stream']).vh > 80), 'Videohöhe gemerkt');
});

test('Tab-Taste: gewähltes Element liegt nie unter Reitern oder Stream', {}, async ({ page, open }) => {
  await open('#/mods'); await page.waitForSelector('#m-list a');
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, 3000); });
  await page.locator('#m-list a >> nth=30').focus();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Shift+Tab'); await sleep(40);
    expect(await page.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(); return a.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }), 'sichtbar nach Schritt ' + (i + 1));
  }
});

// ---------- Live ----------
test('Verbinden, sofort auslösen, abmelden', {}, async ({ page, open, go }) => {
  await link({ page, open });
  await go('#/events'); await page.click('#e-karma [data-k="Neutral"]'); await sleep(400);
  const coins = await page.getAttribute('[data-live-coins]', 'data-v');
  await page.locator('.ev-card:not(.cd-locked) [data-live-buy]:not([disabled]):not(.poor)').first().click();
  await page.waitForFunction((c) => document.querySelector('[data-live-coins]').dataset.v !== c, coins);
  await go('#/ich'); await page.click('[data-live="logout"]'); await page.waitForSelector('.live-card [data-live="connect"]');
});
test('Charakter: alle Bereiche, Suche behält Fokus, Arbeit übernehmen', {}, async ({ page, open, go }) => {
  await link({ page, open }); await go('#/ich');
  for (const tab of await page.$$eval('.ch-tab', (l) => l.map((b) => b.dataset.sub))) {
    await page.click(`.ch-tab[data-sub="${tab}"]`); await sleep(120);
    for (const a of await page.$$eval('[data-area]', (l) => l.map((b) => b.dataset.area))) { await page.click(`[data-area="${a}"]`); await sleep(150); expect(!/nicht verfügbar/.test(await page.textContent('.ch-panel')), a); }
  }
  await page.click('.ch-tab[data-sub="style"]'); await page.click('[data-area="style"]'); await page.click('[data-style-search]'); await page.keyboard.type('a'); await sleep(1500);
  expect(await page.evaluate(() => document.activeElement.matches('[data-style-search]') && document.activeElement.value === 'a'), 'Fokus bleibt in der Suche');
  await page.click('[data-area="work"]'); await page.click('[data-wk][data-d="up"] >> nth=1'); await page.click('[data-wk-apply]');
  await page.waitForFunction(() => !document.querySelector('[data-wk-apply]'));
});
test('Seit du weg warst: zeigt Änderungen, lässt sich ausblenden', { size: [390, 844] }, async (t) => {
  const { page, go } = t;
  await link(t); await go('#/ich'); await page.waitForSelector('.ch-hero'); await sleep(300);
  expect(await page.locator('.since').count() === 0, 'beim ersten Besuch nichts');
  await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('ys-zuletzt')); b.last.at -= 3 * 86400000; b.last.kills -= 2; b.last.skills.Kochen -= 1; localStorage.setItem('ys-zuletzt', JSON.stringify(b)); });
  await page.reload(); await page.waitForSelector('.since');
  const seen = await page.textContent('.since');
  expect(/vor 3 Tagen/.test(seen) && /Kochen \d+ → \d+/.test(seen) && /2 Gegner besiegt/.test(seen) && await page.locator('.sw-chip').count() === 2, 'genau die zwei Änderungen: ' + seen.trim());
  await page.click('[data-since-close]'); await page.reload(); await page.waitForSelector('.ch-hero'); await sleep(300);
  expect(await page.locator('.since').count() === 0, 'bleibt ausgeblendet');
});
test('Startseite live: Kolonisten vorne mit Meinung, direkt kaufen', { size: [390, 844] }, async (t) => {
  const { page } = t;
  await link(t); await page.waitForSelector('#s-pawns .like');
  expect(await page.locator('#s-pawns .kol-tile >> nth=0').evaluate((e) => e.classList.contains('mine') && e.hash === '#/ich'), 'eigener Kolonist zuerst');
  expect(/\+30/.test(await t.text('#s-pawns .kol-tile[href$="mira_spielt"] .like')), 'Meinung an der Kachel');
  await page.click('#s-list .it-tile >> nth=0'); await page.waitForSelector('#s-list .buy-now');   // gekauft wird nicht: Der Testserver hat beim Kaufen immer Pause
  expect(await page.getAttribute('#s-list .buy-now', 'data-live-buy') === await page.getAttribute('#s-list .item-detail [data-copy]', 'data-copy'), 'Kaufen-Knopf direkt auf der Startseite');
});
test('Als App: Manifest und Symbole vollständig, Anleitung klappt auf', {}, async ({ page, open }) => {
  await open('#/mehr'); const missing = await page.evaluate(async () => { const url = document.querySelector('link[rel="manifest"]').href, m = await (await fetch(url)).json(), out = []; for (const i of m.icons) { const img = new Image(); img.src = new URL(i.src, url); await img.decode().catch(() => {}); if (`${img.naturalWidth}x${img.naturalHeight}` !== i.sizes) out.push(i.src); } return m.display === 'standalone' ? out : ['display']; });
  expect(!missing.length, 'fehlt: ' + missing);
  await page.click('[data-install]'); await page.waitForSelector('#app[open]');
});
test('Fremder Kolonist: steht dabei, was er von mir hält', {}, async (t) => {
  await link(t); await t.go('#/kolonie/mira_spielt'); await t.page.waitForSelector('.ab-op .op');
  expect(/Mira mag dich/.test(await t.text('.ab-op')), 'Meinung aus dem Spiel');
});
test('Kolonisten-Karte: Bild mit Porträt, speicherbar', {}, async ({ page, open }) => {
  await open('#/kolonie/luna_88', true); await page.click('[data-sharecard]'); await page.waitForSelector('.sc-img');
  expect(await page.getAttribute('[data-sc="save"]', 'download') === 'Luna.png', 'Dateiname');
  const [w, h] = await page.$eval('.sc-img', async (i) => { await i.decode(); return [i.naturalWidth, i.naturalHeight]; });
  expect(w === 1080 && h === 1350, 'Größe');
});
test('Bingo-Regeln: jedes Feld kann abgehakt werden, nichts beim Start, nichts Falsches', {}, async ({ page, open }) => {
  await open('#/start'); await page.waitForSelector('#s-list .it-tile');
  const bad = await page.evaluate(async () => {
    const { FIELDS } = await import('/assets/js/live/bingo/fields.js'), { advance } = await import('/assets/js/live/bingo/rules.js');
    const raw = await (await fetch('/data/Incidents.json')).json(), defs = Object.keys(raw.incidents || raw), out = [];
    const pawn = (o = {}) => ({ id: 'a', moodPct: 50, state: 'ok', kills: 0, ...o });
    const calm = () => ({ game: { day: 5, colony: 'X', colonists: 3, animals: 2, wealth: 1000, praise: { a: 1 }, goals: [{ title: 'G', done: false }], memorials: [], conditions: [], weatherDef: 'Clear', research: { label: 'Strom', pct: 95 } }, pawns: [pawn(), pawn({ id: 'b' }), pawn({ id: 'c' })], letters: [{ day: 5, label: 'Überfall', def: 'RaidEnemy' }], talk: [{ kind: 'Insult', text: 'alt' }] });
    const run = (edit) => { const s = { card: FIELDS.map((f) => f.id), done: [], seen: [], talk: [], base: null, prev: null }, w = calm(); if (advance(s, w).length) out.push('hakt beim Start ab'); if (advance(s, calm()).length) out.push('hakt ohne Änderung ab'); edit(w); return advance(s, w); };
    const all = (w, o) => { w.pawns.forEach((p) => Object.assign(p, o)); };
    const letter = (def, label = '') => (w) => w.letters.unshift({ day: 5, label, def }), said = (kind) => (w) => w.talk.unshift({ kind, text: 'neu' });
    const how = { duel: (w) => { w.game.duel = { a: { id: 'a' }, b: { id: 'b' } }; }, praise: (w) => { w.game.praise.a = 4; }, downed: (w) => { w.pawns[0].state = 'downed'; }, mental: (w) => { w.pawns[0].state = 'mental'; }, asleep: (w) => all(w, { state: 'sleeping' }), happy: (w) => all(w, { moodPct: 70 }), sad: (w) => { w.pawns[0].moodPct = 5; },
      join: (w) => { w.game.colonists = 4; }, pets: (w) => { w.game.animals = 3; }, rich: (w) => { w.game.wealth = 1060; }, research: (w) => { w.game.research = { label: 'Funk', pct: 0 }; }, goal: (w) => { w.game.goals[0].done = true; }, kills: (w) => { w.pawns[0].kills = 5; }, death: (w) => { w.game.memorials = [{ name: 'Z', diedDay: 5 }]; },
      insult: said('Insult'), flirt: said('RomanceAttempt'), gift: said('Gift'), ring: said('MarriageProposal'), split: said('Breakup'), baby: letter('', 'Geburt') };
    for (const f of FIELDS) {
      const def = f.def && defs.find((d) => f.def.test(d));
      if (!def && !how[f.id]) { out.push(f.id + ': kein echtes Ereignis passt'); continue; }
      const got = run(how[f.id] || letter(def)); if (!got.includes(f.id)) out.push(f.id + ': wird nicht abgehakt');
      if (how[f.id] && got.length !== 1) out.push(f.id + ': hakt auch ab: ' + got);
    }
    if (run((w) => { w.game.conditions = [{ kind: 'Aurora' }]; }).join() !== 'aurora') out.push('Zustand Polarlicht');
    if (run((w) => { w.letters.unshift({ day: 5, label: 'Rimazon Delivery', def: 'RaidEnemy' }); }).length) out.push('Lieferung zählt als Überfall');
    for (const d of ['VEE_VisitorGroupRaid', 'VEE_WandererJoinsTraitor', 'MetalhorrorImplantation', 'RaidFriendly']) if (run(letter(d)).length) out.push(d + ' verrät etwas oder zählt falsch');
    if (run((w) => { w.game.day = 3; w.game.colonists = 9; letter('Aurora')(w); }).length) out.push('älterer Spielstand hakt ab');
    return out;
  });
  expect(!bad.length, bad.join(' · '));
});
test('Bingo: mitspielen, abhaken, Reihe voll, angeben', { size: [390, 844] }, async (t) => {
  const { page, go } = t;
  await link(t); await go('#/bingo'); expect(await page.locator('.bg-chip').count() === 0, 'ohne Mitspielen keine Anzeige');
  await page.click('[data-bingo-new]'); await page.waitForFunction(() => JSON.parse(localStorage['ys-bingo']).base);
  expect(await page.locator('.bg-cell').count() === 16 && await page.locator('.bg-cell.done').count() === 0 && await page.locator('.bg-chip').count() === 1, '16 leere Felder, Stand in der Leiste');
  // So tun, als wären drei Felder einer Reihe geschafft und Duell und Überfall noch nicht gesehen
  await page.evaluate(() => { const s = JSON.parse(localStorage['ys-bingo']), rest = s.card.filter((x) => !['duel', 'raid', 'quest', 'trader'].includes(x)); s.card = ['quest', 'trader', 'raid', 'duel', ...rest].slice(0, 16); s.done = ['quest', 'trader', 'raid']; s.prev.duel = ''; localStorage['ys-bingo'] = JSON.stringify(s); location.reload(); });
  await page.waitForSelector('.bg-cell.won');
  expect(/BINGO!.*Duell/.test(await t.text('#toast')) && await page.locator('.bg-cell.won').count() === 4 && /4\/16/.test(await t.text('.bg-chip')), 'Reihe voll');
  await page.evaluate(() => { navigator.clipboard.writeText = (x) => { window.copied = x; return Promise.resolve(); }; }); await page.click('[data-bingo-brag]');
  expect(await page.evaluate(() => window.copied) === 'BINGO! 🎉 Neue Quest, Händler kommt, Überfall, Ein Duell', 'Text für den Chat');
  await page.click('[data-bingo-new]'); expect(await page.locator('.bg-cell.done').count() === 0 && /1× Bingo/.test(await t.text('.bg-head')), 'neue Karte, Bingo gezählt');
});
test('Kurzer Aussetzer trennt nicht, langer schon', {}, async ({ page, net, open }) => {
  await open('#/spiel', true); await page.waitForSelector('.ov-row');
  const until = Date.now() + 700; net.down = () => Date.now() < until; await sleep(6200);
  expect(await page.locator('.ov-row').count() === 1, 'nach 0,7 s Aussetzer noch verbunden');
  net.down = () => true; await page.waitForSelector('#u-search');
  expect(await page.locator('.live-strip').isHidden(), 'Leiste verschwindet');
});
test('Feedback: Text bleibt beim Verbindungswechsel', {}, async ({ page, open }) => {
  await open('#/start', true); await page.waitForSelector('.live-strip:not([hidden])');
  await page.click('.fb-link[data-feedback]'); await page.fill('.fb-text', 'Mein langer Text');
  await page.evaluate(async () => { (await import('/assets/js/live/http.js')).emit('change'); });
  expect(await page.inputValue('.fb-text') === 'Mein langer Text', 'Text noch da');
  await page.click('.fb-send'); await page.waitForSelector('.fb-panel', { state: 'detached' });
});
test('Bilder fallen aus: überall Ersatz statt kaputter Bilder', {}, async ({ page, net, open, go }) => {
  await open('#/rassen', true); await page.waitForSelector('.live-strip:not([hidden])'); await sleep(400);
  net.noImages = true;
  for (const h of ['#/kolonie', '#/spiel', '#/ereignisse', '#/gedenken']) {
    await go(h); await sleep(700);
    expect(await page.evaluate(() => ![...document.images].some((i) => i.complete && !i.naturalWidth && i.getAttribute('src') && i.offsetParent)), h);
  }
});
test('Karte: Figur, Folgen, Filter, Weltkarte', {}, async ({ page, open }) => {
  await open('#/karte', true);
  await page.click('.mp-strip .mp-chip >> nth=0'); await page.click('.mp-x'); await page.click('.mp-mini button >> nth=1');
  expect(await page.locator('.mp-card').isHidden(), 'Folgen beendet');
  await page.click('.mp-fchip >> nth=4'); expect(await page.getAttribute('.mp-fchip >> nth=4', 'aria-pressed') === 'false', 'Filter aus');
  await page.click('.mp-sub >> nth=1'); expect(!/null/.test(await page.textContent('#mp-body')), 'kein „null“ über der Weltkarte');
});

await sleep(1200);   // Testserver hochfahren lassen
await Promise.all(Array.from({ length: 4 }, async () => { let job; while ((job = pending.shift())) await job(); }));
await browser.close();
fake.kill();
console.log(results.sort().join('\n'));
console.log(process.exitCode ? 'Es gibt Fehler.' : `Alle ${results.length} Tests bestanden.`);
process.exit();
