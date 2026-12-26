"""Kolonie: Tiere, Forschung, Gedenken, Fraktionen, Besucher, Vorratswerte, Testbilder."""
import hashlib
import os
import struct
import zlib

from .news import EVENTS
from .pawns import cond
from .pawns_extra import TREES


# ---------- Tiere, Quirk-Angebote, Forschung ----------
def an(id_, name, kind, gender, age, health, bond=None, master=None, img="", sponsor=None, conditions=None, pain=0):
    conditions = conditions or []
    return {"id": id_, "name": name, "kind": kind, "gender": gender, "age": age, "healthPct": health, "bond": bond, "master": master,
            "img": img or None, "sponsor": sponsor, "conditions": conditions, "pain": pain,
            "bleeding": any(c["bleeding"] for c in conditions),
            "bondId": FAKE_IDS.get(bond), "masterId": FAKE_IDS.get(master),
            "needs": [{"label": "Hunger", "pct": (sum(map(ord, id_)) * 37) % 100}, {"label": "Ruhe", "pct": (sum(map(ord, id_)) * 53) % 100},
                      {"label": "Freude", "pct": (sum(map(ord, id_)) * 71) % 100}]}
FAKE_IDS = {"Kira": "yoku", "Mira": "mira_spielt", "Eddi": "eddi_tv", "Luna": "luna_88"}
ANIMALS = [
    an("p101", "Rex", "Husky", "Männlich", 4.2, 96, "Kira", "Kira", "husky", sponsor="luna_88"),
    an("p102", "Mieze", "Katze", "Weiblich", 2.1, 88, "Luna", None, "katze", conditions=[cond("Narbe", "Ohr", bad=False)]),
    an("p103", "Bruno", "Alpaka", "Männlich", 5.0, 100, None, "Luna", "alpaka"),
    an("p104", None, "Huhn", "Weiblich", 1.3, 74, None, None, "huhn", conditions=[cond("Grippe", None)], pain=12),
    an("p105", None, "Huhn", "Weiblich", 0.8, 100, None, None, "huhn"),
    an("p106", "Schnauzi", "Wildschwein", "Männlich", 3.4, 35, None, None, "",   # ohne Bild (img null) -> Platzhalter
       conditions=[cond("Schusswunde", "Flanke", bleeding=True), cond("Biss", "Bein"), cond("Infektion", None), cond("Prellung", "Kopf"), cond("Narbe", "Rücken", bad=False)], pain=58),
    an("p107", "Fridolin", "Ziege", "Männlich", 2.5, 90, None, None, "404"),         # Bild liefert 404 -> Platzhalter per onerror
]
if os.environ.get("FAKE_MANY"):
    ANIMALS += [an("p2%02d" % i, None, "Huhn", "Weiblich", 1.0 + i / 10, 60 + i * 5, img="huhn", pain=8 if i == 2 else 0) for i in range(5)]
    ANIMALS += [an("p3%02d" % i, None, "Alpaka", "Männlich", 2.0 + i, 90, None, "Luna" if i == 0 else None, "alpaka") for i in range(3)]
QUIRK_OFFERS = [
    {"label": "Frühaufsteher", "desc": "Braucht weniger Schlaf und ist morgens besonders fit.", "rarity": "common"},
    {"label": "Glückskind", "desc": "Hin und wieder fällt ein kleines Geschenk vom Himmel.", "rarity": "uncommon"},
    {"label": "Drachenblut", "desc": "Feuer kann dir deutlich weniger anhaben.", "rarity": "rare"},
    {"label": "Unsterblicher Funke", "desc": "Einmal pro Jahr kehrst du aus dem Tod zurück.", "rarity": "legendary"},
]


def research_info():
    def pr(label, state, pct=0, desc=""):
        return {"label": label, "state": state, "pct": pct, "desc": desc or "Beschreibung zu " + label + "."}
    return {
        "current": {"label": "Elektrizität", "pct": 62},
        "tabs": [
            {"label": "Grundlagen", "done": 6, "total": 9, "projects": [
                pr("Steinmetzkunst", 3), pr("Töpferei", 3), pr("Kochen", 3), pr("Pflanzenanbau", 3), pr("Schmiedekunst", 3), pr("Holzverarbeitung", 3),
                pr("Elektrizität", 2, 62, "Strom für Lampen, Kühlschrank und mehr."), pr("Batterien", 1), pr("Solarenergie", 0)]},
            {"label": "Waffen", "done": 2, "total": 8, "projects": [
                pr("Bögen", 3), pr("Einfache Gewehre", 3), pr("Granaten", 1, 0, "Wurfwaffe mit großem Schaden."), pr("Mörser", 1),
                pr("Sturmgewehre", 0), pr("Raketenwerfer", 0), pr("Plasmawaffen", 0), pr("Monoschwerter", 0)]},
            {"label": "Medizin", "done": 3, "total": 7, "projects": [
                pr("Kräutermedizin", 3), pr("Verbandszeug", 3), pr("Prothesen", 3), pr("Medizinische Maschinen", 1),
                pr("Bionik", 0), pr("Organtransplantation", 0), pr("Neuroimplantate", 0)]},
        ],
    }


def isekai_info():
    return {"skilling": True, "trees": list(TREES.values())}


def png(seed):
    """Kleines generiertes PNG (64x64) - Verlauf mit einer Figur aus Kreisen."""
    w = h = 64
    h1 = hashlib.md5(seed.encode()).digest()
    base = (h1[0] // 2 + 60, h1[1] // 2 + 60, h1[2] // 2 + 60)
    rows = []
    for y in range(h):
        row = bytearray([0])
        for x in range(w):
            r, g, b = base
            d_head = (x - 32) ** 2 + (y - 22) ** 2
            d_body = (x - 32) ** 2 / 1.8 + (y - 52) ** 2 / 0.9
            if d_head < 150:
                r, g, b = 230, 190, 160
            elif d_body < 380:
                r, g, b = h1[3], h1[4], h1[5]
            else:
                f = 0.7 + 0.3 * (y / h)
                r, g, b = int(r * f), int(g * f), int(b * f)
            row += bytes((r, g, b))
        rows.append(bytes(row))
    raw = b"".join(rows)

    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))


def summary(p):
    keys = ["id", "user", "displayName", "name", "portrait", "healthPct", "moodPct", "state", "stateLabel", "job",
            "kills", "daysInColony", "isekaiLevel"]
    return {k: p[k] for k in keys}
# ---------- Gedenkwand, Koloniewert-Verlauf, Fraktionen, Besucher (GameInfo) ----------
for _i, _e in enumerate(EVENTS):
    _e["letterDef"] = {"threat": "ThreatBig", "bad": "NegativeEvent", "good": "PositiveEvent"}.get(_e["kind"], "NeutralEvent")
    _e["def"] = ["RaidEnemy", "OrbitalTraderArrival", "ShortCircuit", "FoodFight", None, "Disease_Flu", "WandererJoin", "WeatherChange"][_i % 8] or _e["letterDef"]
MEMORIALS = [
    {"name": "Olaf", "fullName": "Olaf Aldemar", "user": None, "cause": "Schussverletzung (Plünderer)",
     "diedDay": 29, "joinedDay": 3, "age": 58, "kills": 6, "ago": "8 Tage", "portrait": "m_olaf", "causeKind": "shot"},
    {"name": "Fenja", "fullName": "Fenja Pixel", "user": "fenja_pixel", "cause": "Blutverlust nach einem Angriff",
     "diedDay": 33, "joinedDay": 20, "age": 22, "kills": 2, "ago": "4 Tage", "portrait": None, "causeKind": "bleed"},
]
NOISE = [0, 90, -60, 40, -120, 70, 20, 0, 10]   # kleine Schwankungen; Tag 37 (letzter Punkt) ist exakt 48250
WEALTH_HISTORY = [[d, 41000 + (d - 8) * 250 + NOISE[(d * 7) % 9]] for d in range(8, 38)]
FACTIONS = [
    {"name": "Glitzerwelt", "kind": "Imperium", "goodwill": 62, "hasGoodwill": True, "relation": "ally", "img": "f_Empire_FFD700"},
    {"name": "Pilzbund", "kind": "Stamm", "goodwill": 8, "hasGoodwill": True, "relation": "neutral", "img": "f_Tribe_55AA55"},
    {"name": "Schwarzer Pakt", "kind": "Piraten", "goodwill": -74, "hasGoodwill": True, "relation": "hostile", "img": "f_Pirate_CC3333"},
    {"name": "Raumhafen-Kette", "kind": "Händler", "goodwill": 0, "hasGoodwill": False, "relation": "neutral", "img": None},
]
VISITORS = {
    "groups": [{"faction": "Glitzerwelt", "count": 4, "trader": "Waffenhändler"}],
    "ships": ["Handelsschiff Silbermöwe"],
}
