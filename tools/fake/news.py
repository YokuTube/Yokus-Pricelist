"""Ereignisse, Abstimmung/Frage und eingehende Duelle."""
import os
import secrets
import time

# ---------- Ereignisse (Chronik mit Text) ----------
EVENTS = [
    {"label": "🟡 Rimazon Delivery - Luna", "text": "RIMAZON INVOICE ==== Customer: luna_88 Item: 2x Bier Delivery: Locker Delivery. Thank you for shopping with Rimazon!", "kind": "neutral", "ago": "6 Stunden", "day": 37},
    {"label": "Rimazon Pet Delivery - Eddi", "text": "Ein Tier wurde geliefert.", "kind": "good", "ago": "8 Stunden", "day": 37},
    {"img": {"type": "img", "img": "faction-pirates", "name": "Plünderer"}, "label": "Überfall: Plünderer", "text": "Fünf Plünderer sind über den Nordpass gekommen. Zwei wurden erledigt, die übrigen flohen.", "kind": "threat", "ago": "2 Stunden", "day": 37},
    {"img": {"type": "img", "img": "Steel", "name": "Stahl"}, "label": "Händler aus Fernost", "text": "Ein Händler hat drei Kisten Stahl gegen Reis getauscht.", "kind": "good", "ago": "7 Stunden", "day": 37},
    {"label": "Zwielicht am Himmel", "text": "Ein seltsames Licht stand über dem Tal. Danach war alles wie vorher.", "kind": "neutral", "ago": "9 Stunden", "day": 37},
    {"img": {"type": "pawn", "id": "mira_spielt", "name": "Mira Voss", "portrait": 1}, "label": "Pawn ist krank: Grippe", "text": "Mira hat sich bei einem Wanderer angesteckt und liegt im Bett.", "kind": "bad", "ago": "1 Tag", "day": 36},
    {"img": {"type": "pawn", "id": "jan", "name": "Jan", "portrait": 0}, "label": "Wanderer schließt sich an", "text": "Ein Wanderer aus dem Westen wollte bleiben. Sein Name ist Jan.", "kind": "good", "ago": "2 Tage", "day": 35},
    {"label": "Wetterwechsel", "text": "Der Regen hat aufgehört. Es ist jetzt trocken und warm.", "kind": "neutral", "ago": "3 Tage", "day": 34},
    {"img": {"type": "img", "img": "404", "name": "Fehlt"}, "label": "Kurze Kälte", "text": "Die Temperatur ist für einen Tag unter den Gefrierpunkt gefallen.", "kind": "bad", "ago": "4 Tage", "day": 33},
    {"label": "Schwarm Fledermäuse", "text": "Ein Schwarm ist in die Höhle gezogen. Niemand wurde verletzt.", "kind": "neutral", "ago": "5 Tage", "day": 32},
    {"label": "Mondfest", "text": "Die Kolonie hat gefeiert. Die Stimmung ist deutlich gestiegen.", "kind": "good", "ago": "6 Tage", "day": 31},
]
# ---------- Abstimmung (RICS Voting): 90 s offen, dann 20 s Pause ----------
ASK = os.environ.get("FAKE_ASK") == "1"   # eigene freie Frage des Streamers statt Event-Abstimmung
ASK_Q = "Was soll Svenja heute als Erstes bauen?"
VOTE_OPTS = ["Eine Hütte", "Ein Lagerfeuer", "Eine Falle"] if ASK else ["Überfall: Plünderer", "Hitzewelle", "Händler-Besuch", "Wanderer aufnehmen"]
VOTE = {"cycle": -1, "counts": [0] * len(VOTE_OPTS)}


def vote_phase():
    t = int(time.time())
    return t // 110, t % 110


def vote_state():
    cyc, ph = vote_phase()
    if ph >= 90:
        return {"open": False}
    if VOTE["cycle"] != cyc:
        VOTE["cycle"] = cyc
        VOTE["counts"] = [5 + secrets.randbelow(20) for _ in VOTE_OPTS]
    total = sum(VOTE["counts"])
    opts = [{"label": l, "count": c, "pct": round(c * 100 / total) if total else 0} for l, c in zip(VOTE_OPTS, VOTE["counts"])]
    res = {"open": True, "kind": "frage" if ASK else "event", "options": opts, "total": total, "secondsLeft": 90 - ph}
    if ASK:
        res.update({"question": ASK_Q, "answers": list(VOTE_OPTS), "votes": list(VOTE["counts"]), "remaining": 90 - ph})
    return res
# ---------- Herausforderung (Duell): alle 120 s fuer 45 s, Antwort beendet sie ----------
DUEL = {"answered": -1}


def duel_state():
    t = int(time.time())
    cyc, ph = t // 120, t % 120
    if not (30 <= ph < 75) or DUEL["answered"] == cyc:
        return None
    return {"from": "Mira", "fromUser": "mira_spielt", "secondsLeft": 75 - ph}
