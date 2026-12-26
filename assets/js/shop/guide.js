// Ansicht „Anleitung“ (unter „Mehr“): alles Erklärende an einer Stelle, eingeklappt.

/** Einführung als vier Symbolkarten. */
function introCardsHtml() {
  const card = (ico, title, text, extra = '') => `<li class="ic-card"><span class="ic-ico" aria-hidden="true">${ico}</span><b class="ic-t">${title}</b><span class="ic-x">${text}</span>${extra}</li>`;
  return `<ol class="intro-cards">
    ${card('🎮', 'Beitreten', 'Schreib <code>!join</code> in den Chat – dann bekommst du einen eigenen Kolonisten.')}
    ${card('🪙', 'Coins sammeln', 'Du bekommst sie fürs Dabeisein. <code>!bal</code> zeigt dir, wie viele.')}
    ${card('🔗', 'Verbinden', 'Läuft der Stream, tippe oben auf „Verbinden“ – dann kaufst du per Knopf.')}
    ${card('📋', 'Oder kopieren', 'Befehl antippen, im Chat einfügen, abschicken.')}
  </ol>`;
}

export function guideView() {
  const html = `
    ${introCardsHtml()}
    <details class="help-box">
      <summary>So kommst du an einen Pawn</summary>
      <ul>
        <li>Der Einstieg ist <code>!join</code> (Warteschlange). Nur falls dir im Chat ein Pawn angeboten wird, bestätigst du mit <code>!acceptpawn</code>.</li>
        <li>Je nach Einstellung des Streamers kannst du auch selbst wählen: <code>!pawn Rasse Xenotyp</code>, z. B. <code>!pawn human hussar</code>. Hier siehst du, was die Rassen kosten.</li>
        <li>Zusätzlich kannst du Geschlecht (<code>male</code>/<code>female</code>) und Alter angeben: <code>!pawn human genie female 25</code>.</li>
        <li>Pro Zuschauer gibt es einen Pawn. Xenotypen brauchen das Biotech-DLC.</li>
      </ul>
    </details>
    <details class="help-box">
      <summary>So kaufst du ein Item</summary>
      <ul>
        <li>Wähle die <strong>Menge</strong>, tippe auf den Befehl-Knopf (z. B. <code>!buy steel 100</code>) und füge ihn im Chat ein. Du kannst auch einfach selbst tippen: <code>!buy medicine 5</code>.</li>
        <li>Bei Waffen und Kleidung sind Qualität und Material optional, z. B. <code>!buy &lt;Item&gt; excellent</code>. Qualitäten: awful, poor, normal, good, excellent, masterwork, legendary. Namen mit mehreren Wörtern schreibst du zusammen, ohne Leerzeichen.</li>
        <li><code>!use</code> benutzt es sofort, <code>!equip</code> rüstet es aus, <code>!wear</code> zieht es an. Das geht nur bei Items mit der passenden Markierung.</li>
        <li>Den genauen Preis für deine Wunschkombination zeigt <code>!pricecheck Steel</code>.</li>
      </ul>
    </details>
    <details class="help-box">
      <summary>So funktionieren Events</summary>
      <ul>
        <li>Tippe auf den Befehl-Knopf (z. B. <code>!event aurora</code>), füge ihn im Chat ein – das Event passiert im Spiel, und die Coins werden abgezogen.</li>
        <li><strong>Gut</strong> belohnt dein Karma, <strong>Schlecht</strong> und <strong>Katastrophe</strong> kosten Karma. Katastrophen sind sehr gefährlich und teuer.</li>
        <li><strong>Pause</strong> heißt: Danach muss ein paar Spieltage gewartet werden, bevor dasselbe Event wieder geht (falls der Streamer das eingeschaltet hat).</li>
        <li>Alle Events auf einmal im Chat: <code>!event list</code>. Etwas Bestimmtes suchen: <code>!lookup event raid</code>.</li>
      </ul>
    </details>
    <details class="help-box">
      <summary>So änderst du das Wetter</summary>
      <ul><li>Tippe auf den Befehl-Knopf (z. B. <code>!weather rain</code>) und füge ihn im Chat ein. Das Wetter wechselt, die Coins werden abgezogen.</li>
      <li>Teile des Namens reichen: „rain“ findet auch „foggy rain“. Gefährliche Wetterlagen sind als „Schlecht“ oder „Katastrophe“ markiert.</li></ul>
    </details>
    <details class="help-box">
      <summary>So änderst du die Eigenschaften deines Pawns</summary>
      <ul>
        <li><code>!addtrait Name</code> fügt eine hinzu, <code>!removetrait Name</code> entfernt eine, <code>!replacetrait alt neu</code> tauscht.</li>
        <li>Ein Pawn kann nur eine begrenzte Anzahl haben, und manche Eigenschaften schließen einander aus (steht in der Karte).</li>
        <li>Mehr zu einer Eigenschaft: <code>!trait Name</code>.</li>
      </ul>
    </details>
    <details class="help-box" id="app">
      <summary>Als App auf den Startbildschirm</summary>
      <ul>
        <li>iPhone (Safari): Teilen → „Zum Home-Bildschirm“.</li>
        <li>Android (Chrome): Menü ⋮ → „Zum Startbildschirm hinzufügen“ oder „App installieren“.</li>
      </ul>
    </details>
    <details class="help-box">
      <summary>Begriffe</summary>
      <dl class="glossary" style="margin:0">
        <dt>Coins</dt><dd>Die Währung. Damit bezahlst du Items, Events, Operationen und mehr.</dd>
        <dt>Karma</dt><dd>Gutes tun (Heilen, Helfen, gute Events) belohnt dich, Schlechtes (Überfälle, Katastrophen) kostet Karma. Manche Befehle brauchen ein Mindest-Karma. Mit <code>!karmasettings</code> siehst du die Regeln.</dd>
        <dt>Pawn</dt><dd>Dein Kolonist im Spiel. Er gehört dir, bis er stirbt oder du ihn mit <code>!leave</code> abgibst.</dd>
        <dt>Pause (Cooldown)</dt><dd>Viele Events und Befehle kann man nicht dauernd wiederholen. Die Pause zählt in Spieltagen.</dd>
        <dt>Katastrophe</dt><dd>So heißen die gefährlichsten Events (englisch „Doom“) – sie können die Kolonie ernsthaft bedrohen und sind teuer.</dd>
      </dl>
    </details>`;
  function bind(root) {   // #/anleitung/app klappt den Abschnitt zur App auf
    const d = location.hash.endsWith('/app') && root.querySelector('#app');
    if (d) { d.open = true; d.scrollIntoView({ block: 'center' }); }
  }
  return { html, bind };
}
