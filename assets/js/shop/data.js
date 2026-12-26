// Lädt die JSON-Dateien aus data/ und bringt sie in eine einheitliche Form.
import { plain, cap } from '../core/html.js';
import { catDe } from './categories.js';

// RICS ordnet Holz als „Weapon“ ein, weil man Holzstämme schwingen kann (auch Holzarten aus Mods) – hier geradeziehen
const fixedCategory = (def) => (/WoodLog$/.test(def) ? 'Rohstoffe' : '');

const MODS_CORE = new Set(['Core', 'RimWorld']);
const modName = (m) => (!m || MODS_CORE.has(m) ? 'RimWorld' : m);

const FILES = {
  store: 'store',                // klein: nur verkaufte Items samt Namen (tools/build-store.ps1, bei jedem Hochladen neu)
  events: 'Incidents', weather: 'Weather', traits: 'Traits', races: 'RaceSettings', mods: 'ActiveMods', cmdSettings: 'CommandSettings',
  cmdDocs: 'commands', notes: 'event-notes', choices: 'choices', picks: 'picks',
  changes: 'changes',            // Preis- und Sortimentsänderungen der letzten Uploads (Plaketten „neu“/„billiger“)
  meta: 'meta',                  // Zeitpunkt des letzten Hochladens
};
const OPTIONAL = new Set(['store', 'changes', 'meta', 'labels']);   // fehlen sie, geht alles trotzdem
// Groß: alle ~3900 Items des Spiels mit Beschreibungen. Nur geladen, wenn store.json veraltet ist oder jemand nicht verkaufte Items sucht.
const BIG = { items: 'StoreItems', labels: 'RICSExtras_Labels' };

// „no-cache“ heißt: jedes Mal beim Server nachfragen, aber nur Geändertes neu übertragen
async function getJson(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

/** Hängt der Text hinten den Mod-Namen an (so liefert ihn RimWorld, teils doppelt), entfernen – der Name steht schon als Plakette da. */
function stripModTail(text, mod) {
  let t = String(text || '').trim();
  if (mod !== 'RimWorld') while (t.toLowerCase().endsWith(mod.toLowerCase())) t = t.slice(0, -mod.length).trim();
  return t;
}

async function loadFiles(files, failed = []) {
  const out = {};
  await Promise.all(Object.entries(files).map(async ([key, name]) => {
    const url = `data/${name}.json`;
    try { out[key] = await getJson(url); }
    catch (e) { console.warn('Laden fehlgeschlagen:', url, e); out[key] = null; if (!OPTIONAL.has(key)) failed.push(url); }
  }));
  return out;
}

/** Alle Daten laden und aufbereiten. Fehlt eine Datei, bleibt nur ihr Teil leer (`failed` nennt sie). */
export async function loadAll() {
  const failed = [], out = await loadFiles(FILES, failed);
  // store.json gilt nur, wenn sie zum letzten Upload gehört – sonst fehlten gerade erst hinzugefügte Items
  const usable = out.store?.items && Array.isArray(out.store.labels?.icons) && out.store.stamp === out.meta?.updatedAt;
  const small = usable ? out.store : null;
  const big = small ? null : await loadFiles(BIG, failed);
  const labels = (small ? small.labels : big.labels) || {};
  const notes = out.notes || { names: {}, events: {}, weather: {}, types: {} };
  const data = {
    meta: out.meta,
    failed,
    items: processItems(small || big.items, labels.items || {}, labels.itemdesc || {}, new Set(small?.double)),
    allItems: !small,            // false = `items` enthält nur, was verkauft wird
    loadAllItems,
    events: processEvents(out.events, notes, labels.events || {}),
    weather: processWeather(out.weather, notes, labels.weather || {}),
    traits: processTraits(out.traits),
    races: processRaces(out.races, labels),
    icons: Array.isArray(labels.icons) ? labels.icons : Object.keys(labels.icons || {}),
    mods: processMods(out.mods),
    commands: processCommands(out.cmdDocs, out.cmdSettings, out.mods),
    choices: out.choices || {},
    picks: out.picks || {},
    changes: Array.isArray(out.changes?.uploads) ? out.changes.uploads : [],
  };
  let loading = null;
  /** Auch die nicht verkauften Items nachladen (einmal); danach stehen sie in `data.items`. */
  function loadAllItems() {
    if (data.allItems) return Promise.resolve();
    loading ||= loadFiles(BIG).then((b) => {
      if (!b.items) { loading = null; return; }
      data.items = processItems(b.items, b.labels?.items || {}, b.labels?.itemdesc || {});
      data.allItems = true;
    });
    return loading;
  }
  return data;
}

// ---------- Namen für Befehle ----------
// Zuschauer tippen einfach "!buy granitblöcke 5": lesbarer Name, klein und ohne Leerzeichen, solange er eindeutig und
// unkompliziert ist. Sonst der technische DefName (der geht immer).
function assignCmdNames(list, labelOf, double) {
  // RICS sucht Items per Name OHNE Leerzeichen (graniteblocks) oder exaktem DefName. Leerzeichen raus, Satzzeichen bleiben;
  // bei ungewöhnlichen Zeichen oder doppelten Namen den DefName nehmen (der passt immer, auch mit Unterstrich).
  const simple = (s) => (/^[A-Za-z0-9ÄÖÜäöüß '\-.]+$/.test(s.trim()) ? s.trim().toLowerCase().replace(/ +/g, '') : '');
  const counts = new Map();
  list.forEach((x) => { const t = simple(plain(labelOf(x))); if (t) counts.set(t, (counts.get(t) || 0) + 1); });
  list.forEach((x) => {
    const t = simple(plain(labelOf(x)));
    x.cmdName = t && counts.get(t) === 1 && !double.has(x.defName) ? t : x.defName;
  });
}

// ---------- Items ----------
/** double = DefNames, deren Name bei einem nicht mitgelieferten Item noch einmal vorkommt. */
function processItems(raw, game = {}, descs = {}, double = new Set()) {
  const obj = raw?.items ?? raw ?? {};
  const all = Object.entries(obj).map(([key, d]) => ({
    defName: d.DefName || key,
    // Spielname (Deutsch) zuerst: RICS findet Items auch über den aktuellen Spielnamen ohne Leerzeichen (!buy granitblöcke)
    name: cap(game[d.DefName || key] || d.CustomName || d.DefName || key),
    price: d.BasePrice || 0,
    category: fixedCategory(d.DefName || key) || catDe(plain(d.Category) || 'Sonstiges'),   // englische Kategorienamen (Apparel, Weapon …) auf Deutsch
    limit: d.HasQuantityLimit ? (d.QuantityLimit || 0) : 0,
    mod: modName(d.Mod),
    usable: !!d.IsUsable, equippable: !!d.IsEquippable, wearable: !!d.IsWearable,
    enabled: d.Enabled !== false,
    desc: stripModTail(plain(descs[d.DefName || key]), modName(d.Mod)),
    active: d.modactive === true,
  })).filter((i) => i.active && i.price > 0);
  assignCmdNames(all, (i) => i.name, double);
  // "available" = der Streamer verkauft es gerade; den Rest merken wir uns, um erklären zu können, warum etwas fehlt.
  all.forEach((i) => { i.available = i.enabled || i.usable || i.equippable || i.wearable; });
  return all;
}

// ---------- Events & Wetter ----------
function eventType(d) {
  const cat = d.CategoryName || '';
  if (d.IsQuestIncident || cat === 'GiveQuest') return 'quest';
  if (d.IsDiseaseIncident || cat.startsWith('Disease')) return 'disease';
  if (d.IsWeatherIncident) return 'weather';
  if (cat === 'FactionArrival' || cat === 'OrbitalVisitor') return 'visitors';
  if (cat === 'ThreatBig') return d.IsRaidIncident ? 'raid' : 'threat_big';
  if (cat === 'ThreatSmall') return 'threat_small';
  return 'misc';
}

export const EVENT_TYPES = {
  raid: 'Überfall', disease: 'Krankheit', weather: 'Wetter', quest: 'Quest', visitors: 'Besucher',
  threat_big: 'Große Gefahr', threat_small: 'Kleine Gefahr', misc: 'Ereignis',
};

function processEvents(raw, notes, game = {}) {
  const list = Object.entries(raw || {}).map(([key, d]) => {
    const defName = d.DefName || key;
    const type = eventType(d);
    const own = plain(d.Description || '');
    return {
      defName,
      label: game[defName] || d.Label || defName,
      de: notes.names?.[defName] || '',
      cost: d.BaseCost || 0,
      karma: d.KarmaType || 'Neutral',
      mod: modName(d.ModSource),
      cooldownDays: d.CooldownDays || 0,
      uses: d.UsesPerCooldownPeriod || 1,
      type,
      text: stripModTail(notes.events?.[defName] || (own && own.length <= 240 ? own : '') || (type === 'misc' ? '' : notes.types?.[type] || ''), modName(d.ModSource)),
      fromNotes: !!notes.events?.[defName],
      enabled: d.Enabled !== false,
      active: d.modactive === true,
    };
  }).filter((e) => e.active && e.enabled && e.cost > 0);
  // RICS sucht Events nur über den internen Namen oder den gespeicherten ENGLISCHEN Namen -> Befehl immer mit DefName
  list.forEach((e) => { e.cmdName = e.defName; });
  return list;
}

function processWeather(raw, notes, game = {}) {
  const list = Object.entries(raw || {}).map(([key, d]) => {
    const defName = d.DefName || key;
    return {
      defName,
      label: game[defName] || d.Label || defName,
      cost: d.BaseCost || 0,
      karma: d.KarmaType || 'Neutral',
      mod: modName(d.ModSource),
      text: stripModTail(notes.weather?.[defName] || plain(d.Description) || notes.types?.weather || '', modName(d.ModSource)),
      enabled: d.Enabled !== false,
      active: d.modactive === true,
    };
  }).filter((w) => w.active && w.enabled && w.cost > 0);
  list.forEach((w) => { w.cmdName = w.defName; }); // wie bei Events: DefName passt immer
  return list;
}

// ---------- Traits ----------
const PRON = [
  [/[{[]PAWN_nameDef[}\]]/g, 'Dein Pawn'], [/[{[]PAWN_name[}\]]/g, 'Dein Pawn'], [/[{[]PAWN_label[}\]]/g, 'Dein Pawn'],
  [/[{[]PAWN_def[}\]]/g, 'Dein Pawn'], [/[{[]PAWN_pronoun[}\]]/g, 'er/sie'], [/[{[]PAWN_possessive[}\]]/g, 'sein/ihr'],
  [/[{[]PAWN_objective[}\]]/g, 'ihn/sie'],
];

function processTraits(raw) {
  return Object.entries(raw || {}).map(([key, d]) => {
    let desc = String(d.Description || '');
    PRON.forEach(([re, to]) => { desc = desc.replace(re, to); });
    return {
      defName: d.DefName || key,
      degree: Number(d.Degree) || 0,
      name: d.Name || d.DefName || key,
      description: desc,
      stats: Array.isArray(d.Stats) ? d.Stats : [],
      conflicts: Array.isArray(d.Conflicts) ? d.Conflicts : [],
      canAdd: !!d.CanAdd, canRemove: !!d.CanRemove,
      addPrice: d.AddPrice || 0, removePrice: d.RemovePrice || 0,
      bypassLimit: !!d.BypassLimit,
      mod: modName(d.ModSource),
      active: d.modactive === true,
    };
  }).filter((t) => t.active && (t.canAdd || t.canRemove) && (t.addPrice > 0 || t.removePrice > 0));
}

// ---------- Rassen ----------
function processRaces(raw, labels = {}) {
  const xl = labels.xenotypes || {};
  const rl = labels.races || {};
  return Object.entries(raw || {}).map(([key, d]) => {
    const prices = d.XenotypePrices || {};
    const enabled = d.EnabledXenotypes || {};
    const all = Object.keys(prices)
      .map((x) => ({
        def: x, name: plain(xl[x]?.label) || prettyDef(x), desc: plain(xl[x]?.desc), price: Math.round(prices[x]), on: !!enabled[x],
      }))
      .sort((a, b) => (b.on - a.on) || a.price - b.price || a.name.localeCompare(b.name, 'de'));
    const xenos = all.filter((x) => x.on).map((x) => ({ name: x.def, price: x.price }));
    const g = d.AllowedGenders || {};
    return {
      key,
      name: plain(rl[key]?.label) || d.DisplayName || key,
      desc: plain(rl[key]?.desc),
      price: Math.round(d.BasePrice || 0),
      minAge: d.MinAge || 0,
      maxAge: d.MaxAge >= 999999 ? null : d.MaxAge,
      male: !!g.AllowMale, female: !!g.AllowFemale, other: !!g.AllowOther,
      customXeno: !!d.AllowCustomXenotypes,
      xenos,
      xenosAll: all,
      enabled: d.Enabled !== false && d.ModActive !== false,
    };
  }).filter((r) => r.enabled).sort((a, b) => a.name.localeCompare(b.name));
}

/** "Starjack" / "Alien_FooBar" -> "Starjack" / "Alien Foo Bar" (Ersatz, falls kein deutscher Name exportiert wurde). */
function prettyDef(d) {
  return String(d).replace(/_/g, ' ').replace(/([a-zäöü])([A-Z])/g, '$1 $2').trim();
}

// ---------- Mods ----------
function processMods(raw) {
  return (raw?.mods || []).map((m) => ({
    name: plain(m.name) || 'Unbenannt', author: m.author || '', steamId: m.steamId || '', version: m.version || '',
  })).sort((a, b) => a.name.localeCompare(b.name));
}

// ---------- Befehle: gepflegte Beschreibung + Live-Einstellungen aus RICS ----------
const PERM = { everyone: 'Alle', subscriber: 'Subs', vip: 'VIPs', moderator: 'Mods', broadcaster: 'Streamer' };

// Woher ein Befehl kommt -> Name der Mod in ActiveMods.json. Ist die Mod (oder die unter `requires` genannte) nicht aktiv,
// verschwindet der Befehl von der Seite. RICS' CommandSettings.json behaelt Eintraege deaktivierter Mods, taugt dafuer also nicht.
const SRC_MOD = { extras: 'RICS Extras', voting: 'RICS Voting', live: 'RICS Live', addon: 'Rimworld Interactive Chat Service - Addon' };
const modKey = (n) => String(n || '').replace(/\(.*?\)/g, '').trim().toLowerCase();

function processCommands(docs, settings, modsRaw) {
  if (!docs) return { groups: [], list: [] };
  const live = settings || {};
  const active = new Set((modsRaw?.mods || []).map((m) => modKey(m.name)));
  // Ohne Modliste (Datei fehlt/leer) nichts ausblenden
  const has = (name) => !active.size || !name || active.has(modKey(name));
  const list = (docs.commands || []).filter((c) => has(SRC_MOD[c.src]) && has(c.requires)).map((c) => {
    const s = live[c.cmd];
    return {
      ...c,
      known: !!s,
      enabled: s ? s.Enabled !== false : true,
      perm: s?.PermissionLevel || (c.group === 'mod' ? 'moderator' : 'everyone'),
      permLabel: PERM[s?.PermissionLevel || (c.group === 'mod' ? 'moderator' : 'everyone')] || (s?.PermissionLevel || ''),
      alias: s?.CommandAlias || '',
      cooldown: s?.CooldownSeconds || 0,
      cost: s?.SupportsCost && s.Cost > 0 ? s.Cost : 0,
    };
  });
  return { groups: docs.groups || [], list };
}
