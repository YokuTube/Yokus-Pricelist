// Verzeihende Suche für alle Listen (Wortstamm, Alltagsbegriffe).
import { plain } from './html.js';

// Alltagsbegriffe der Zuschauer -> was in den (teils englischen) Daten steht
const SYN = {
  kauf: ['buy', 'shop'], heil: ['heal', 'healpawn', 'medicine'], beleb: ['revive'], tot: ['revive', 'dead'],
  heirat: ['marry'], hochzeit: ['marry'], flirt: ['flirt'], kuss: ['flirt'], streit: ['duel', 'insult'],
  kampf: ['duel', 'attack', 'draft'], pruegel: ['duel'], prügel: ['duel'], schlag: ['duel'],
  wetter: ['weather'], regen: ['rain'], schnee: ['snow'], gewitter: ['thunder'],
  ueberfall: ['raid'], überfall: ['raid'], angriff: ['raid', 'attack'], raid: ['raid'],
  geld: ['coins', 'bal'], coin: ['coins', 'bal'], muenz: ['coins'], münz: ['coins'],
  farbe: ['dye', 'color'], haar: ['hair'], bart: ['beard'], haut: ['skin'], kopf: ['head'], tattoo: ['tattoo'],
  geschlecht: ['gender'], eigenschaft: ['trait'], wunsch: ['wants', 'wish'], ziel: ['goal', 'aspirations'],
  abstimm: ['vote'], pawn: ['pawn', 'mypawn'], kolonist: ['pawn', 'colonist'], waffe: ['weapon', 'equip'],
  kleid: ['wear', 'apparel'], essen: ['food', 'meal'], arbeit: ['work'], schlaf: ['sleep', 'work'],
  hilfe: ['help', 'militaryaid'], gen: ['gene', 'geneedit'], tier: ['animal'], operation: ['surgery'],
  join: ['join', 'queue'], beitret: ['join', 'queue'], mitspiel: ['join', 'queue'], warteschlange: ['queue', 'join'], anmeld: ['join'],
  bier: ['beer'], wein: ['wine'], medizin: ['medicine'], stahl: ['steel'], holz: ['wood'], silber: ['silver'], gold: ['gold'],
  gewehr: ['rifle'], pistole: ['pistol'], schwert: ['sword'], ruestung: ['armor', 'vest'], rüstung: ['armor', 'vest'],
  bett: ['bed'], droge: ['drug'], zigarett: ['smokeleaf'], fleisch: ['meat'], gemuese: ['vegetable'], gemüse: ['vegetable'],
  stoff: ['cloth'], leder: ['leather'], bauen: ['build'], nahrung: ['food'], mahlzeit: ['meal'],
};

/** Verzeihende Suche: Teilwörter, einfacher Wortstamm („heilen“ findet „heilt“), Alltagsbegriffe. */
export function makeMatcher(query) {
  const q = plain(query).toLowerCase();
  if (!q) return () => true;
  const terms = new Set([q]);
  // Deutscher Wortstamm: "heilen" -> "heil" (findet "heilt"). Der Rest muss mindestens 4 Buchstaben haben.
  for (const suf of ['en', 'er', 'st', 'e', 'n', 't']) {
    if (q.endsWith(suf) && q.length - suf.length >= 4) { terms.add(q.slice(0, -suf.length)); break; }
  }
  // Sehr kurze Stämme (gen, tot) zählen nur am Wortanfang, sonst fände „regen“ auch Gene
  const hits = (stem) => (stem.length > 3 ? q.includes(stem) : q.split(' ').some((w) => w.startsWith(stem)));
  for (const [stem, extra] of Object.entries(SYN)) if (hits(stem) || (q.length >= 3 && stem.startsWith(q))) extra.forEach((x) => terms.add(x));
  const list = [...terms];
  return (hay) => { const h = String(hay).toLowerCase(); return list.some((t) => h.includes(t)); };
}
