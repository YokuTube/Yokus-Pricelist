// Eigenschaften (Traits) einordnen: gut / schlecht / neutral, veraltet, ausgeblendet.
// Vanilla-Eigenschaften nach DefName[:Grad] (die Daten enthalten dafür keinen Wert); Mods: Vorzeichen der Wirkungen, sonst neutral.
const T_GOOD = new Set(['Kind', 'Nimble', 'FastLearner', 'GreatMemory', 'Tough', 'Industriousness:1', 'Industriousness:2', 'Nerves:1', 'Nerves:2', 'NaturalMood:1', 'NaturalMood:2', 'Beauty:1', 'Beauty:2',
  'Immunity:1', 'SpeedOffset:1', 'SpeedOffset:2', 'PsychicSensitivity:1', 'PsychicSensitivity:2', 'ShootingAccuracy:1']);
const T_BAD = new Set(['Abrasive', 'Greedy', 'Jealous', 'AnnoyingVoice', 'CreepyBreathing', 'Pyromaniac', 'Wimp', 'SlowLearner', 'Delicate', 'Industriousness:-1', 'Industriousness:-2', 'Nerves:-1', 'Nerves:-2',
  'NaturalMood:-1', 'NaturalMood:-2', 'Beauty:-1', 'Beauty:-2', 'Immunity:-1', 'SpeedOffset:-1', 'PsychicSensitivity:-1', 'PsychicSensitivity:-2', 'ShootingAccuracy:-1', 'DislikesMen', 'DislikesWomen',
  ]);
export function traitTone(t) {
  const k = `${t.defName}:${t.degree || 0}`;
  if (T_GOOD.has(k) || T_GOOD.has(t.defName)) return 'good';
  if (T_BAD.has(k) || T_BAD.has(t.defName)) return 'bad';
  const stats = Array.isArray(t.stats) ? t.stats : [];
  let p = 0, n = 0;
  for (const s of stats) { const x = String(s).trim(); if (/^[-−]/.test(x)) n++; else if (/^\+/.test(x)) p++; }
  if (p > n) return 'good';
  if (n > p) return 'bad';
  return 'neutral';
}
/** Veraltete/abgelegte Eigenschaften (z. B. „Abgelegter Titel“ aus einer früheren Mod-Version). */
export const traitLegacy = (t) => /^abgelegt|veraltet|obsolete|deprecated/i.test(t.name || '') || /früheren version|nicht mehr verwendet|veraltet/i.test(t.description || '');
export const TRAIT_SYM = { good: '▲', bad: '▼', neutral: '■' };
export const TRAIT_LABEL = { good: 'Eher vorteilhaft', bad: 'Eher nachteilig', neutral: 'Neutral / Geschmackssache' };

/** Eigenschaften, die jeder Kolonist hat (Mod-Grundausstattung) – auf der Seite nichtssagend, deshalb ausgeblendet (Nutzerwunsch 2026-10-24). */
export const HIDDEN_TRAITS = new Set(['PE_FirearmProficiency']);
