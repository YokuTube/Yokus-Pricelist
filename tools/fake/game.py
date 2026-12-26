"""GameInfo (/api/game) samt laufendem Duell und Münz-Ticker."""
import time

from .colony import ANIMALS, FACTIONS, MEMORIALS, QUIRK_OFFERS, VISITORS, WEALTH_HISTORY
from .pawns import PAWNS
from .state import LOCK, STATE, fake_cooldowns_global


def duel_fight(t):
    """Fake-Duell Mira gegen Luna: immer vorhanden; 40 s Wetten offen, 20 s zu (Zyklus 60 s). Wettsummen wachsen mit der Zeit."""
    ph = t % 60
    open_ = ph < 40
    ba, bb = 300 + ph * 9, 180 + ph * 5 + BETS["b"]
    return {"a": {"name": "Mira", "user": "mira_spielt", "id": "mira_spielt", "healthPct": max(10, 100 - ph) if not open_ else None, "bets": ba + BETS["a"]},
            "b": {"name": "Luna", "user": "luna_88", "id": "luna_88", "healthPct": max(15, 90 - ph // 2) if not open_ else None, "bets": bb},
            "betOpen": open_, "betSecondsLeft": max(0, 40 - ph) if open_ else 0, "minBet": 10, "maxBet": 500,  # Sekunden = Spielsekunden
            "pot": ba + BETS["a"] + bb}
BETS = {"a": 0, "b": 0}


def game_info():
    t = int(time.time())
    return {
        "giftPrice": 150,
        "slots": {"minBet": 10, "maxBet": 200, "cooldownHours": 6},
        "duel": duel_fight(t),
        "praise": {"yoku": 12, "mira_spielt": 7, "luna_88": 3, "eddi_tv": 0},
        "tutor": {"price": 100, "minLevel": 6, "gap": 2},
        "sponsorPrice": 300,
        "cooldowns": fake_cooldowns_global(),
        "researchBoost": {"price": 800, "percent": 25, "viewerCooldownHours": 24, "maxPerDay": 3},
        "colony": "Neu-Yoku", "date": "5. Aprimay 5501", "day": 37, "hour": (t // 20) % 24,
        "season": "Frühling", "seasonKey": "Spring", "weatherDef": "RainyLight", "weather": "Leichter Regen", "temperature": "12 °C", "wealth": 48250 + (t // 10) % 7 * 10,
        "colonists": 6, "prisoners": 1, "animals": 9, "viewerPawns": len(PAWNS),
        "storyteller": "Cassandra Classic", "difficulty": "Herausforderung",
        "research": {"label": "Elektrizität", "pct": 62},
        "conditions": [
            {"label": "Hitzewelle", "desc": "Es ist ungewöhnlich heiß.", "left": "1,2 Tage", "kind": "HeatWave", "good": False},
            {"label": "Toxischer Niederschlag", "desc": "Gift liegt in der Luft.", "left": "3 Tage", "kind": "ToxicFallout", "good": False},
            {"label": "Polarlicht", "desc": "Der Himmel leuchtet.", "left": "8 Stunden", "kind": "Aurora", "good": True},
            {"label": "Ruhige Zeiten", "desc": "Der Erzähler hält sich zurück.", "left": None, "kind": "QuietTimes", "good": None}],
        "events": [
            {"label": "Überfall: Plünderer", "kind": "threat", "ago": "vor 2 Stunden", "day": 37, "def": "RaidEnemy", "letterDef": "ThreatBig"},
            {"label": "Händler aus Fernost", "kind": "good", "ago": "vor 7 Stunden", "day": 37, "def": "OrbitalTraderArrival", "letterDef": "PositiveEvent"},
            {"label": "Pawn ist krank: Grippe", "kind": "bad", "ago": "vor 1 Tag", "day": 36},
            {"label": "Wanderer schließt sich an", "kind": "good", "ago": "vor 2 Tagen", "day": 35},
            {"label": "Wetterwechsel", "kind": "neutral", "ago": "vor 3 Tagen", "day": 34}],
        "animalList": ANIMALS,
        "quirkOffers": QUIRK_OFFERS,
        "isekaiSkilling": True,
        "goals": [
            {"title": "Festmahl", "what": "Die Kolonie serviert gemeinsam 50 Mahlzeiten.", "current": 32, "target": 50, "done": False,
             "reward": "300 Coins für alle", "top": [{"user": "yoku", "amount": 12}, {"user": "mira_spielt", "amount": 9}, {"user": "luna_88", "amount": 6}]},
            {"title": "Rosenfest", "what": "20 Rosen anbauen.", "current": 20, "target": 20, "done": True,
             "reward": 500, "top": [{"user": "luna_88", "amount": 14}, {"user": "yoku", "amount": 6}]},
        ],
        "memorials": MEMORIALS,
        "wealthHistory": WEALTH_HISTORY,
        "factions": FACTIONS,
        "visitors": VISITORS,
        "stock": {"foodNutrition": 2140, "foodDays": 6.4,
                  "items": [{"label": "Reis", "count": 120, "def": "RawRice", "img": "t_RawRice"}, {"label": "Bier", "count": 14, "def": "Beer", "img": "t_Beer"},
                            {"label": "Medizin", "count": 22, "def": "MedicineIndustrial", "img": "t_MedicineIndustrial"}, {"label": "Stahl", "count": 540, "def": "Steel", "img": "t_Steel"}]},
    }


def ticker():
    while True:
        time.sleep(10)
        with LOCK:
            STATE["coins"] += 50
