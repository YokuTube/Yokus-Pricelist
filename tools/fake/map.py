"""Karte: Gelände, Figuren, Gebäude (/api/map…)."""
import hashlib
import math
import os
import time

from .pawns import PAWNS
from .state import FAKE_START

MAP_W = MAP_H = 100
_TERR = {}
# Kategorie-Zeichen -> TerrainDef (nur Fake). Bilder: siehe WS_TERRAIN weiter unten (fehlende -> 404 = Ersatzfarbe).
TERR_DEF = {"g": "Soil", "t": "SoilRich", "s": "Sand", "w": "WaterShallow", "W": "WaterDeep", "r": "Granite_Rough", "f": "WoodPlankFloor",
            "b": "BridgeWood", "m": "Mud", "i": "Ice", "c": "Gravel"}


def map_terrain():
    """Gelaende in voller Aufloesung (250x250, step 1) mit den Zeichen g s w W r t + f b m i c. Einmal berechnet."""
    if "t" in _TERR:
        return _TERR["t"]
    n = 250
    rows = []
    prows = []
    for gz in range(n):
        r = []
        pr = []
        for gx in range(n):
            bx = 125 + 28 * math.sin(gz / 22.0)
            bach = abs(gx - bx) < 3
            teich = (gx - 185) ** 2 + (gz - 170) ** 2 < 300
            tief = (gx - 185) ** 2 + (gz - 170) ** 2 < 50
            fels = (gx - 45) ** 2 + (gz - 55) ** 2 < 700 or (gx - 210) ** 2 + (gz - 40) ** 2 < 400
            h = hashlib.md5(("%d,%d" % (gx, gz)).encode()).digest()[0]
            baum = h < 38 and (gx < 90 or gz > 190)
            sand = abs(gx - bx) < 8
            bruecke = bach and 118 <= gz <= 123
            boden = 100 <= gx <= 150 and 105 <= gz <= 145
            schlamm = (gx - 200) ** 2 + (gz - 215) ** 2 < 260 or (gx < 60 and gz > 200 and h < 140)
            eis = gz < 15 and gx > 120
            kies = (gx - 60) ** 2 + (gz - 150) ** 2 < 350 and h < 200
            ch = ("b" if bruecke else "W" if tief else "w" if bach or teich else "f" if boden and h < 220 else "r" if fels else "m" if schlamm else "i" if eis
                  else "c" if kies else "t" if baum else "s" if sand else "g")
            r.append(ch)
            pch = 0                                   # Pflanzen (Index in PDEFS): 0 keine, 1 Gras, 2 Busch, 3 Baum, 4 Reis (Feld), 5 Moos
            if os.environ.get("FAKE_NOPLANTS") != "1":
                crop = 88 <= gx <= 98 and 105 <= gz <= 125 and ch == "g"
                pch = (4 if crop and h < 230 else 3 if ch == "t" and h < 14 else 2 if ch == "t" and h < 26 else 1 if ch in "tg" and h < 150
                       else 2 if ch == "g" and h < 162 else 5 if ch == "r" and h < 25 else 0)
            pr.append(pch)
        rows.append("".join(r)); prows.append(pr)
    _TERR["t"] = {"id": "m1", "w": n, "h": n, "step": 1, "sizeX": 250, "sizeZ": 250, "rows": rows}
    if os.environ.get("FAKE_NOGFX") != "1":           # Spielgrafik-Felder (Plan karte-spielgrafik): defs + cells (enc 1). FAKE_NOGFX=1 = alte Mod ohne
        defs = [TERR_DEF[c] for c in "gtswWrfbmic"]
        alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
        ix = {c: alpha[i] for i, c in enumerate("gtswWrfbmic")}
        _TERR["t"]["defs"] = defs
        _TERR["t"]["cells"] = ["".join(ix.get(ch, "A") for ch in r) for r in rows]
        if os.environ.get("FAKE_NOPLANTS") != "1":    # Pflanzen-Felder (Nachtrag): pdefs/pkinds/pcells, Index 0 = keine
            _TERR["t"]["pdefs"] = ["", "Plant_Grass", "Plant_Bush", "Plant_TreeOak", "Plant_Rice", "Plant_Moss"]
            _TERR["t"]["pkinds"] = ["", "grass", "bush", "tree", "crop", "other"]
            _TERR["t"]["pcells"] = ["".join(alpha[v] for v in pr) for pr in prows]
    return _TERR["t"]


def terrain_ver():
    return 1 + int((time.time() - FAKE_START) // 120)   # steigt alle 2 Minuten: Seite muss Gelaende neu laden


def map_live():
    t = time.time()
    pawns = []
    homes = {"yoku": (120, 120), "mira_spielt": (130, 118), "luna_88": (118, 132), "eddi_tv": (150, 100)}
    for i, (k, p) in enumerate(PAWNS.items()):
        bx, bz = homes.get(k, (110 + i * 9, 125 - i * 4))
        a = t / 6.0 + i * 1.7
        x, z = int(bx + 10 * math.sin(a)), int(bz + 8 * math.cos(a * 0.8))
        pawns.append({"id": p["id"], "name": p["name"], "x": x, "z": z, "job": p.get("job") or "Steht herum", "food": 80 - i * 9, "rest": 90 - i * 12,
                      "thirst": 70 - i * 6, "mood": int(p.get("moodPct") or 50), "health": [100, 74, 41, 18][i % 4], "sleeping": i == 3,
                      "dx": bx + 14, "dz": bz - 6})
    blds = [{"id": "b1", "x": 125, "z": 125, "k": "fire", "sx": 1, "sz": 1, "label": "Lagerfeuer"}]
    n = 2
    for j in range(7):
        blds.append({"id": "b%d" % n, "x": 108 + j * 4, "z": 112, "k": "bed", "sx": 1, "sz": 2, "label": "Schlafplatz"}); n += 1
    for j in range(5):
        blds.append({"id": "b%d" % n, "x": 134, "z": 140 + j, "k": "wall", "sx": 1, "sz": 1, "label": "Wand"}); n += 1
    blds.append({"id": "b%d" % n, "x": 140, "z": 128, "k": "build", "sx": 2, "sz": 2, "label": "Reuse"}); n += 1
    kinds = [("bench", "Schmiede", 3, 1), ("table", "Esstisch", 2, 1), ("seat", "Stuhl", 1, 1), ("turret", "Mini-Geschuetz", 1, 1), ("storage", "Regal", 2, 1),
             ("joy", "Hufeisenplatz", 1, 1), ("power", "Generator", 2, 2), ("light", "Stehlampe", 1, 1), ("plant", "Pflanzgefaess", 1, 1), ("med", "Krankenbett", 1, 2),
             ("other", "Kuehlschrank", 2, 1), ("door", "Tuer", 1, 1)]
    for i, (k, lab, sx, sz) in enumerate(kinds):
        blds.append({"id": "b%d" % n, "x": 112 + (i % 6) * 5, "z": 120 + (i // 6) * 5, "k": k, "sx": sx, "sz": sz, "label": lab}); n += 1
    if os.environ.get("FAKE_MANY_BLDS", "1") == "1":     # Leistungsprobe: ~900 Wandteile/Sonstiges
        for i in range(900):
            blds.append({"id": "b%d" % n, "x": 20 + (i % 60) * 3, "z": 10 + (i // 60) * 3, "k": "wall" if i % 3 else "other", "sx": 1, "sz": 1, "label": "Gebaeude"}); n += 1
    animals = []
    spec = [("a201", "Rex", "Dog", "Hund", 120, 125, "yoku", "Yoku"), ("a202", None, "Cat", "Katze", 128, 128, None, None), ("a203", "Lama Dora", "Alpaca", "Alpaka", 105, 128, None, None),
            ("a204", None, "Chicken", "Huhn", 100, 118, None, None), ("a205", None, "Chicken", "Huhn", 101, 119, None, None), ("a206", "Kuno", "Donkey", "Esel", 150, 135, None, None)]
    for i, (aid, nm, kind, lab, bx, bz, bond, bondName) in enumerate(spec):
        a = t / 5.0 + i * 2.1
        d = {"id": aid, "name": nm, "kind": kind if kind != "Chicken" else "404", "label": lab, "x": int(bx + 4 * math.sin(a)), "z": int(bz + 3 * math.cos(a)),
             "job": "Wandert umher" if i % 2 else "Frisst", "sleeping": i == 1, "health": 100 - i * 8, "food": 70 - i * 9}
        if bond:
            d["bondId"] = PAWNS[bond]["id"]; d["bondName"] = bondName
        if i == 2:
            d["masterId"] = PAWNS["mira_spielt"]["id"]
        animals.append(d)
    strangers = [
        {"id": "p301", "name": "Gruenkohl", "label": "Pirat", "x": 160 + int(6 * math.sin(t / 7)), "z": 170, "dx": 140, "dz": 140, "rel": "enemy", "faction": "Plunderer-Bande"},
        {"id": "p302", "name": "Hanna", "label": "Haendler", "x": 90, "z": 150, "rel": "guest", "faction": "Handelsgilde"},
        {"id": "p303", "name": "Gregor", "label": "Gefangener", "x": 118, "z": 108, "rel": "prisoner", "faction": "Plunderer-Bande"},
        {"id": "p304", "name": "Bo", "label": "Sklave", "x": 132, "z": 112, "rel": "slave", "faction": None},
        {"id": "p305", "name": None, "label": "Mech", "x": 70, "z": 100, "rel": "other", "faction": None}]
    if os.environ.get("FAKE_NOGFX") != "1":
        for b in blds:
            b["def"] = BLD_DEF.get(b["k"], "Reuse"); b["rot"] = (b["x"] + b["z"]) % 4
            if b["k"] in BLD_COL and os.environ.get("FAKE_NOPLANTS") != "1":
                b["col"] = BLD_COL[b["k"]]
    return {"maps": [{"id": "m1", "name": "Strand", "sizeX": 250, "sizeZ": 250, "pawns": pawns, "buildings": blds, "animals": animals, "strangers": strangers, "terrainVer": terrain_ver()}],
            "world": [{"kind": "settlement", "name": "Strand", "lon": 12.0, "lat": 48.0},
                      {"kind": "caravan", "name": "Karawane", "lon": 14.5, "lat": 47.0, "destLon": 18.0, "destLat": 45.0, "pawns": ["yoku"]}]}
BLD_DEF = {"fire": "Campfire", "bed": "Bed", "wall": "Wall", "door": "Door", "build": "Reuse", "bench": "TableSmithing", "table": "Table2x2", "seat": "Stool",
           "turret": "Turret_MiniTurret", "storage": "Shelf", "joy": "HorseshoesPin", "power": "Generator", "light": "TorchLamp", "plant": "PlantPot",
           "med": "HospitalBed", "other": "Fridge"}
BLD_COL = {"wall": "#8c6a3e", "door": "#8c6a3e", "bed": "#b04a4a", "table": "#a07848", "bench": "#7d8088", "storage": "#9a7a50"}   # Zeichenfarbe (Material), nur wenn nicht weiss
_THING_SEEN = set()


def thing_info(tid):
    for b in map_live()["maps"][0]["buildings"]:
        if b["id"] == tid:
            break
    else:
        return 404, {"error": "Unbekannt"}
    if tid not in _THING_SEEN:
        _THING_SEEN.add(tid)
        return 202, {"pending": True}
    d = {"id": tid, "label": b["label"], "k": b["k"], "x": b["x"], "z": b["z"], "hp": 180, "hpMax": 200, "quality": "gut", "stuff": "Stahl"}
    if b["k"] == "bench":
        d["bills"] = ["Kurzschwert herstellen x3", "Stahl schmelzen (dauerhaft)"]; d["user"] = {"id": PAWNS["yoku"]["id"], "name": "Yoku"}
    if b["k"] == "power":
        d["power"] = "an"; d["fuel"] = 64
    if b["k"] == "light":
        d["power"] = "aus"
    return 200, d
