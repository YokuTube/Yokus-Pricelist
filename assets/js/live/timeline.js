// Zeitleiste (Geschichte, Kampflog): Farbpunkt + Symbol nach Schlüsselwörtern, ein Satz, Rest antippbar.
import { esc } from './ui.js';
import { openKeys } from './open-keys.js';

const HIST = [
  [/gestorben|starb|ist tot|\btot\b|getötet|tod\b|beerdigt|leiche|verstorben/i, '✝', 'doom'],
  [/geboren|geburt|baby|zur welt/i, '👶', 'good'],
  [/krank|grippe|infekt|seuche|malaria|pest\b|fieber|vergift|erkrankt|parasit/i, '🦠', 'bad'],
  [/heirat|vermählt|verlob|verliebt|liebe|ehe\b|kuss|antrag|flirt|romanz|partner/i, '💕', 'good'],
  [/fest\b|party|feier|konzert|ritual|bankett|tanz|gefeiert|spiel(?:abend)?/i, '🎉', 'good'],
  [/kampf|besiegt|angegriffen|erschossen|geschlagen|erstochen|getroffen|schlacht|schlug|prügel|schuss|feuerte|erledigt|niedergestreckt|zerschmettert/i, '⚔', 'bad'],
  [/verletz|wund|schnitt|blutung|blutet|biss|verbrannt|schaden|verstümmel/i, '✚', 'doom'],
  [/gerettet|befreit|geheilt|operiert|behandelt/i, '❤', 'good'],
  [/schloss sich an|beigetreten|angekommen|aufgenommen|rekrutiert|gefangen/i, '🚪', 'neutral'],
  [/gespräch|unterhalt|geredet|plauder|beleidig|gesprochen/i, '💬', 'neutral'],
  [/gearbeitet|gebaut|gekocht|geerntet|geforscht|gepflanzt|geschmiedet|hergestellt/i, '🔨', 'neutral'],
];
export function historyKind(text) {
  const t = String(text || '');
  for (const [re, emo, tone] of HIST) if (re.test(t)) return { emo, tone };
  return { emo: '•', tone: 'neutral' };
}

/** Zeitleisten-Eintrag: Farbpunkt + Symbol, ein Text, Rest antippbar. */
export function timelineItemHtml({ okey, emo, tone, head, textHtml, fullHtml, meta }) {
  const open = openKeys.has(okey);
  return `<details class="tlb tone-${tone}" data-okey="${esc(okey)}"${open ? ' open' : ''}>
    <summary><span class="tlb-dot" aria-hidden="true"><i>${esc(emo)}</i></span>
      ${head ? `<span class="tlb-head">${esc(head)}</span>` : ''}<span class="tlb-text">${textHtml}</span>${meta ? `<span class="tlb-meta">${meta}</span>` : ''}</summary>
    <p class="tlb-full">${fullHtml}</p></details>`;
}
