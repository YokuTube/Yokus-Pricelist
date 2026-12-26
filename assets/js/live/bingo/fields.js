// Felder des Kolonie-Bingos und woran die Seite erkennt, dass etwas passiert ist. Nur Dinge, die die Mod wirklich meldet.
//
// tier: 1 häufig, 2 mittel, 3 selten. hit(c) bekommt aus rules.js:
//   c.letters, c.talk = neue Briefe und Gespräche seit der letzten Prüfung · c.defs = interne Namen von neuen Briefen, Zuständen und Wetter
//   c.now, c.prev, c.base = Stand der Kolonie jetzt, bei der letzten Prüfung, beim Start der Karte (snapshot in rules.js)
// Nichts verraten: Ereignisse, die sich im Spiel tarnen (Besucher, die angreifen; heimliche Verräter), haken kein Feld ab.

/** Ereignis: am internen Namen (def) erkannt, ersatzweise am deutschen Titel des Briefs. */
const event = (id, ico, text, tier, def, label) => ({ id, ico, text, tier, def,
  hit: (c) => c.defs.some((d) => def.test(d)) || (!!label && c.letters.some((e) => label.test(e.label || ''))) });
/** Gespräch unter Kolonisten. */
const talk = (id, ico, text, tier, kind) => ({ id, ico, text, tier, people: true, hit: (c) => c.talk.some((t) => kind.test(t.kind || '')) });
const other = (id, ico, text, tier, hit, more = {}) => ({ id, ico, text, tier, hit, ...more });
const added = (now, prev) => now.some((x) => !prev.includes(x));

export const FIELDS = [
  event('raid', '⚔️', 'Überfall', 1, /^(?!VEE_Visitor).*Raid(?!Friendly)|Assault|GhoulAttack|FleshbeastAttack|ShamblerSwarm/, /überfall|angriff/i),
  event('trader', '💰', 'Händler kommt', 1, /Trader/, /händler|handelskarawane/i),
  event('visitor', '👋', 'Besuch', 1, /VisitorGroup$|TravelerGroup|SW_Visitors|HeroVisit/, /besucher|reisegruppe/i),
  event('quest', '📜', 'Neue Quest', 1, /Quest/, /quest/i),
  event('sick', '🤒', 'Jemand wird krank', 1, /Disease_/, /grippe|seuche|malaria|krank|infekt/i),
  talk('insult', '😠', 'Jemand wird beleidigt', 1, /insult|slight/i),
  talk('flirt', '💘', 'Jemand flirtet', 1, /romance|flirt/i),
  talk('gift', '🎁', 'Ein Geschenk', 1, /gift|geschenk/i),
  other('duel', '🥊', 'Ein Duell', 1, (c) => !!c.now.duel && c.now.duel !== c.prev.duel, { people: true }),
  other('praise', '👏', 'Dreimal gelobt', 1, (c) => c.now.praise >= c.base.praise + 3, { people: true }),
  other('downed', '🩹', 'Jemand liegt am Boden', 1, (c) => added(c.now.downed, c.prev.downed)),
  other('asleep', '💤', 'Alle schlafen', 1, (c) => c.now.n >= 3 && c.now.asleep === c.now.n),
  other('join', '🚪', 'Neuer Kolonist', 1, (c) => c.now.colonists > c.base.colonists),
  other('rich', '📈', 'Kolonie 5 % reicher', 1, (c) => c.base.wealth > 0 && c.now.wealth >= c.base.wealth * 1.05),

  other('mental', '⚡', 'Jemand rastet aus', 2, (c) => added(c.now.mental, c.prev.mental)),
  other('sad', '😭', 'Stimmung unter 20 %', 2, (c) => added(c.now.sad, c.prev.sad)),
  other('happy', '🥳', 'Alle gut gelaunt', 2, (c) => c.now.n >= 3 && c.now.happy === c.now.n),
  other('pets', '🐄', 'Neues Tier', 2, (c) => c.now.animals > c.base.animals),
  other('research', '🔬', 'Forschung fertig', 2, (c) => !!c.prev.research && c.now.research !== c.prev.research && c.prev.researchPct >= 85),
  other('goal', '🏆', 'Ziel geschafft', 2, (c) => added(c.now.goals, c.base.goals)),
  other('kills', '🎯', 'Fünf Gegner erledigt', 2, (c) => c.now.kills >= c.base.kills + 5),
  talk('ring', '💍', 'Heiratsantrag', 2, /marriage|proposal|antrag/i),
  event('pods', '📦', 'Kapseln vom Himmel', 2, /PodCrash|Cargo[Pp]ods|DropPod/, /kapsel/i),
  event('wreck', '🛰️', 'Etwas stürzt ab', 2, /ShipChunk|PartCrash|ChunkCrash|ModuleCrash|ShipCrash|SpaceBattle|ShuttleCrash|JunkChunk/, /absturz/i),
  event('crazy', '🐾', 'Tiere drehen durch', 2, /AnimalInsanity|Manhunter|FrenziedAnimals/, /verrückt|menschenjag|rasende/i),
  event('power', '🔌', 'Ärger mit dem Strom', 2, /ShortCircuit|PowerTrip|PowerDrain|FrayedWires|SolarFlare|TurretMalfunction/, /kurzschluss|strom|sonneneruption/i),
  event('heat', '🌡️', 'Hitze oder Kälte', 2, /HeatWave|ColdSnap|Scorch|Whiteout/, /hitzewelle|kältewelle|gluthitze/i),
  event('bugs', '🐛', 'Insektenplage', 2, /^(?!LE_Rat).*Infestation|InfestedC|RoamingInsect|BlackHive|BurrowSiege/, /insekten/i),
  event('meteor', '☄️', 'Meteorit', 2, /Meteor/, /meteor/i),
  event('storm', '⛈️', 'Gewitter oder Sturm', 2, /Thunder|Flashstorm|Blizzard|Tornado|Sandstorm/, /gewitter|sturm|tornado/i),
  event('fight', '💢', 'Streit eskaliert', 2, /Brawl|Quarrel|ScandalousInsult|Clique/, /schlägerei|streit/i),
  event('boss', '👹', 'Isekai-Monster', 2, /WorldBoss|HuntSpawn|DungeonBreak|TowerRises|IsekaiCreatures/, /weltboss|isekai|dungeon/i),

  other('death', '✝️', 'Jemand stirbt', 3, (c) => added(c.now.dead, c.base.dead)),
  talk('split', '💔', 'Trennung', 3, /breakup|divorce|trennung/i),
  event('baby', '👶', 'Ein Baby', 3, /Birth/, /geburt|geboren|baby/i),
  event('aurora', '🌌', 'Polarlicht', 3, /Aurora/, /polarlicht/i),
  event('dark', '🌑', 'Finsternis', 3, /Eclipse|LongNight|UnnaturalDarkness/, /finsternis|lange nacht/i),
  event('toxic', '☣️', 'Giftige Luft', 3, /ToxicFallout|NoxiousHaze|ToxRain|BloodRain|DeathPall/, /fallout|säuresmog|giftregen|blutregen/i),
  event('thrumbo', '🦄', 'Thrumbos', 3, /Thrumbo/, /thrumbo/i),
  event('quake', '🌍', 'Die Erde bebt', 3, /Earthquake|Tremor/, /beben/i),
  event('thief', '🕵️', 'Dieb oder Verräter', 3, /Thief|Sabotage|TraitorEvent/, /dieb|sabotage|verräter/i),
];

export const fieldOf = (id) => FIELDS.find((f) => f.id === id);
