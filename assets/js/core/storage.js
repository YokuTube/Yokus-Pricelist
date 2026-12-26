// Browser-Speicher ohne Ausnahmen: Ist er gesperrt (privater Modus, Richtlinien), wird still nichts gemerkt.
const make = (name) => {
  const box = {
    get(key) { try { return window[name].getItem(key); } catch { return null; } },
    set(key, value) { try { window[name].setItem(key, value); } catch { /* gesperrt oder voll */ } },
    remove(key) { try { window[name].removeItem(key); } catch { /* gesperrt */ } },
    /** Gespeichertes JSON; bei Fehler oder fehlendem Eintrag `fallback`. */
    getJson(key, fallback = null) { try { return JSON.parse(box.get(key)) ?? fallback; } catch { return fallback; } },
    setJson(key, value) { box.set(key, JSON.stringify(value)); },
    /** Gespeicherte Wahl aus einer festen Liste, sonst `fallback`. */
    choice(key, allowed, fallback) { const v = box.get(key); return allowed.includes(v) ? v : fallback; },
  };
  return box;
};

export const local = make('localStorage');       // bleibt dauerhaft
export const session = make('sessionStorage');   // nur bis der Tab geschlossen wird
