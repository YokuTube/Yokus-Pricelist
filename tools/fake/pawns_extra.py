"""Zusatzdaten der Kolonisten: Isekai-Bäume, Gene, Ausrüstung, Arbeit, Tage in der Kolonie."""
import hashlib
import os

from .pawns import PAWNS


# ---------- Isekai-Baeume ----------
def tree_nodes(spec):
    return [{"id": i, "label": l, "desc": d, "type": t, "x": x, "y": y, "cost": c, "bonuses": ["+3% Nahkampfschaden", "+2% Bewegungstempo"] if t != "start" else []} for (i, l, d, t, x, y, c) in spec]
TREES = {
    "krieger": {
        "id": "krieger", "className": "Klingenmeister",
        "desc": "Nahkampf-Klasse: wer zuerst zuschlägt, gewinnt.", "gimmick": "Klingentanz",
        "gimmickDesc": "Jeder Treffer im Nahkampf erhöht kurz das Angriffstempo.",
        "nodes": tree_nodes([
            ("kr_start", "Kämpferblut", "Der Anfang jedes Klingenmeisters: +5 % Nahkampfschaden.", "start", 0, 0, 0),
            ("kr_a1", "Stahlhaut", "+4 % Schadensreduktion.", "minor", -1, 1, 1),
            ("kr_a2", "Harte Hiebe", "+6 % Nahkampfschaden.", "minor", 1, 1, 1),
            ("kr_a3", "Eiserne Haut", "Wunden heilen 20 % schneller, Rüstung wirkt besser.", "notable", -2, 2, 2),
            ("kr_a4", "Kampfrausch", "Nach jedem Treffer: +10 % Tempo für 5 Sekunden.", "notable", 0, 2, 2),
            ("kr_a5", "Schneller Schritt", "+8 % Bewegungstempo.", "minor", 2, 2, 1),
            ("kr_a6", "Zähigkeit", "+10 Lebenspunkte.", "minor", -1, 3, 1),
            ("kr_a7", "Wirbelschlag", "Chance auf einen Rundumschlag gegen mehrere Gegner.", "minor", 1, 3, 1),
            ("kr_a8", "Bollwerk", "Blockt Fernkampfschaden zu 15 %.", "notable", -2, 4, 2),
            ("kr_a9", "Unbesiegbar", "Fällt dein Leben unter 20 %, wirst du einmal pro Tag vollständig geheilt.", "keystone", 0, 4, 4),
            ("kr_a10", "Klingenorkan", "Nahkampfangriffe treffen alle Gegner im Umkreis.", "notable", 2, 4, 3),
            ("kr_a11", "Letzter Atemzug", "Im Niedergestreckt-Zustand: kurz unverwundbar.", "minor", 0, 5, 1),
        ]),
        "links": [["kr_start", "kr_a1"], ["kr_start", "kr_a2"], ["kr_a1", "kr_a3"], ["kr_a1", "kr_a4"], ["kr_a2", "kr_a4"],
                  ["kr_a2", "kr_a5"], ["kr_a3", "kr_a6"], ["kr_a4", "kr_a6"], ["kr_a4", "kr_a7"], ["kr_a5", "kr_a7"],
                  ["kr_a6", "kr_a8"], ["kr_a6", "kr_a9"], ["kr_a7", "kr_a9"], ["kr_a7", "kr_a10"], ["kr_a9", "kr_a11"]],
    },
    "magier": {
        "id": "magier", "className": "Äthermagier",
        "desc": "Fernkampf und Zauber aus sicherer Entfernung.", "gimmick": None, "gimmickDesc": None,
        "nodes": tree_nodes([
            ("mg_start", "Funke des Äthers", "Du spürst den Äther: +5 % Zauberkraft.", "start", 0, 0, 0),
            ("mg_b1", "Konzentration", "+8 % Zauberkraft.", "minor", -2, 1, 1),
            ("mg_b2", "Schneller Zauber", "-10 % Zauberdauer.", "minor", 0, 1, 1),
            ("mg_b3", "Flüsternde Winde", "+6 % Reichweite.", "minor", 2, 1, 1),
            ("mg_b4", "Feuerball", "Schaltet den Feuerball frei.", "notable", -3, 2, 2),
            ("mg_b5", "Blitzschlag", "Schaltet den Blitzschlag frei.", "notable", -1, 2, 2),
            ("mg_b6", "Eisnadel", "Schaltet die Eisnadel frei.", "notable", 1, 2, 2),
            ("mg_b7", "Manafluss", "Mana regeneriert 25 % schneller.", "minor", 3, 2, 1),
            ("mg_b8", "Sturmruf", "Mehrere Blitze auf einmal.", "minor", -2, 3, 1),
            ("mg_b9", "Frostpanzer", "Eis schützt dich vor Schaden.", "minor", 2, 3, 1),
            ("mg_b10", "Erzmagier", "Alle Zauber kosten 30 % weniger Mana.", "keystone", 0, 4, 5),
            ("mg_b11", "Ätherriss", "Teleportiert dich kurz.", "notable", 0, 3, 3),
        ]),
        "links": [["mg_start", "mg_b1"], ["mg_start", "mg_b2"], ["mg_start", "mg_b3"], ["mg_b1", "mg_b4"], ["mg_b1", "mg_b5"],
                  ["mg_b2", "mg_b5"], ["mg_b2", "mg_b6"], ["mg_b3", "mg_b6"], ["mg_b3", "mg_b7"], ["mg_b5", "mg_b8"],
                  ["mg_b6", "mg_b9"], ["mg_b2", "mg_b11"], ["mg_b11", "mg_b10"], ["mg_b8", "mg_b10"], ["mg_b9", "mg_b10"]],
    },
}


def isekai_data(tree, level, xp, xp_next, rank, points, stat_points, stats, unlocked):
    d = {"level": level, "xp": xp, "xpNext": xp_next, "rank": rank, "tree": tree,
         "className": TREES[tree]["className"] if tree else None, "entered": [tree] if tree else [],
         "points": points, "statPoints": stat_points, "stats": stats, "unlocked": unlocked, "learnable": []}
    recompute_learnable(d)
    return d


def recompute_learnable(d):
    """Lernbar = direkter Nachbar eines gelernten Knotens (mit genug Punkten); ohne Klasse die Startknoten."""
    if not d["tree"]:
        d["learnable"] = [t["nodes"][0]["id"] for t in TREES.values()]
        return
    t = TREES[d["tree"]]
    cost = {n["id"]: n["cost"] for n in t["nodes"]}
    out = set()
    for a, b in t["links"]:
        for x, y in ((a, b), (b, a)):
            if x in d["unlocked"] and y not in d["unlocked"]:
                out.add(y)
    d["learnable"] = [n["id"] for n in t["nodes"] if n["id"] in out and cost[n["id"]] <= d["points"]]
# Test: Stimmungen ueberschreiben, z. B. FAKE_MOODS="mira_spielt=3,luna_88=27,yoku=15"; Farb-Tags in Eigenschaft (Test fuer Rich-Text)
for _kv in filter(None, os.environ.get("FAKE_MOODS", "").split(",")):
    _u, _, _v = _kv.partition("=")
    if _u in PAWNS:
        PAWNS[_u]["moodPct"] = float(_v)


def _gene(label, cat, mod, met, arc, cpx, desc, active=True, icon=None):
    return {"label": label, "desc": desc, "cat": cat, "mod": mod, "icon": icon or ("g_" + label.replace(" ", "")),
            "active": active, "met": met, "arc": arc, "cpx": cpx}
PAWNS["yoku"]["genes"] = {
    "xenotype": {"label": "Hochmensch", "icon": "x_Highmate",
                 "desc": "Ein Mensch mit stark verbesserten Genen: hohe Intelligenz, Schönheit und Lebenserwartung. Die Einzigartigkeit hat ihren Preis im Stoffwechsel."},
    "endo": [
        _gene("Schönheit, stark", "Kosmetisch", "Biotech", 0, 0, 1, "Pawns mit diesem Gen sind außergewöhnlich schön.\n\nSchönheit: +2"),
        _gene("Haarfarbe: Kupfer", "Kosmetisch", "Biotech", 0, 0, 1, "Bestimmt die Haarfarbe.", icon="0"),
        _gene("Flinke Finger", "Fähigkeit", "Biotech", -1, 0, 1, "Hände von Natur aus flink.\n\nManipulation: +10 %"),
        _gene("Robust", "Verschiedenes", "Biotech", 1, 0, 1, "Hohe Widerstandskraft gegen Krankheit.\n\nKrankheitsresistenz +20 %"),
        _gene("Dunkle Haut", "Kosmetisch", "Biotech", 0, 0, 1, "Haut dunkel getönt. (Wird von einem anderen Gen überschrieben.)", active=False),
    ],
    "xeno": [
        _gene("Scharfer Verstand", "Fähigkeit", "Biotech", -2, 0, 2, "Der Verstand arbeitet überdurchschnittlich schnell.\n\nBewusstsein: +15 %\nLernen: +25 %"),
        _gene("Langlebig", "Verschiedenes", "Biotech", -1, 0, 1, "Alter wird langsamer. Lebenserwartung +40 %."),
        _gene("Schnelle Wundheilung", "Verschiedenes", "Biotech", -2, 0, 2, "Wunden heilen mehrfach schneller."),
        _gene("Archit: Eisenhaut", "Archit", "Biotech", -3, 1, 3, "Haut so zäh wie Eisen.\n\nRüstung gegen Hieb: +30 %"),
        _gene("Blutspender", "Verschiedenes", "Vanilla Genetics Expanded", 1, 0, 1, "Das Blut ist mit Nährstoffen angereichert. Kann ohne Schaden öfter Blut spenden."),
        _gene("Mondlicht-Seher", "Fähigkeit", "Alpha Genes", 0, 0, 2, "Sieht auch bei Nacht gut.\n\nNachtsicht: keine Lichtstrafe"),
    ],
}
for _g in PAWNS["yoku"]["genes"]["endo"] + PAWNS["yoku"]["genes"]["xeno"]:
    if _g["icon"] == "0":
        _g["icon"] = None   # Gen ohne Symbol testen
PAWNS["yoku"]["traits"].append({"label": "<color=#66B3FF>Rang b</color>", "desc": "<b>Abenteurerrang</b>: <color=#66B3FF>Rang b</color> der Gilde."})
PAWNS["yoku"]["isekai"] = isekai_data("krieger", 7, 340, 500, "D-Rang", 3, 2,
                                      {"str": 12, "dex": 9, "vit": 11, "int": 6, "wis": 7, "cha": 8},
                                      ["kr_start", "kr_a1", "kr_a2", "kr_a4"])
PAWNS["luna_88"]["isekai"] = isekai_data(None, 2, 40, 120, None, 1, 0,
                                         {"str": 5, "dex": 6, "vit": 6, "int": 9, "wis": 8, "cha": 7}, [])


def _gear_item(text):
    """Aus "Revolver (gut)" ein GearItem wie in der Mod machen: label, icon, quality 0-6, qualityLabel, hpPct."""
    if not text:
        return None
    qmap = {"schrott": 0, "schlecht": 1, "normal": 2, "gut": 3, "hervorragend": 4, "meisterhaft": 5, "legendär": 6}
    label, q = text, None
    if "(" in text and text.endswith(")"):
        label, q = text[:text.index("(")].strip(), text[text.index("(") + 1:-1].strip().lower()
    hp = 40 + int(hashlib.md5(text.encode()).hexdigest()[:2], 16) % 61
    return {"label": label, "icon": "t_" + "".join(c for c in label if c.isalnum()),
            "quality": qmap.get(q) if q in qmap else None, "qualityLabel": q.capitalize() if q in qmap else None,
            "hpPct": hp}
for _p in PAWNS.values():
    _g = _p["gear"]
    _g["weaponItem"] = _gear_item(_g.get("weapon"))
    _g["apparelItems"] = [_gear_item(a) for a in _g.get("apparel", [])]
    for _i, _t in enumerate(_p["thoughts"]):   # manche Gedanken haben ein Symbol, manche nicht
        _t["icon"] = ["h_AteFineMeal", "h_Beauty", None, "h_Pain", None][_i % 5]
    if _p["wants"]:
        for _i, _w in enumerate(_p["wants"]["list"]):
            if _i % 3 != 2:   # bei jedem dritten kennt die Mod keinen Teilfortschritt -> Feld fehlt
                _w["pct"] = [35, 80, 0, 12][_i % 4]
    _p.setdefault("isekai", None)
    _p["bonds"] = {"yoku": ["Rex (Husky)"], "luna_88": ["Mieze (Katze)"]}.get(_p["user"], [])
    if _p["wants"]:
        _p["wants"]["rewardPoints"] = 3 if _p["user"] == "yoku" else 0
        for _i, _w in enumerate(_p["wants"]["list"]):
            _w["rerollable"] = _i % 2 == 0
# ---------- Arbeit (work/workEditable) ----------
WORK_DEFS = [("Cooking", "Kochen"), ("Doctor", "Medizin"), ("Firefighter", "Feuerwehr"), ("Construction", "Bauen"),
             ("Mining", "Bergbau"), ("Hauling", "Transport"), ("Cleaning", "Reinigen"), ("Art", "Kunst")]
WORK_PRIO = {
    "yoku": {"Cooking": 1, "Doctor": 3, "Firefighter": 2, "Construction": 2, "Mining": 0, "Hauling": 4, "Cleaning": 3, "Art": 0},
    "mira_spielt": {"Cooking": 0, "Doctor": 2, "Firefighter": 1, "Construction": 3, "Mining": 4, "Hauling": 0, "Cleaning": 0, "Art": 0},
    "eddi_tv": {"Cooking": 3, "Doctor": 0, "Firefighter": 4, "Construction": 1, "Mining": 2, "Hauling": 0, "Cleaning": 3, "Art": 2},
    "luna_88": {"Cooking": 2, "Doctor": 1, "Firefighter": 0, "Construction": 0, "Mining": 0, "Hauling": 3, "Cleaning": 1, "Art": 4},
}
for _p in PAWNS.values():
    _u = _p["user"]
    _p["work"] = [{"id": i, "label": l, "prio": WORK_PRIO[_u].get(i, 0),
                   "disabled": (_p["state"] == "downed" and i in ("Construction", "Mining", "Hauling", "Cleaning"))}
                  for i, l in WORK_DEFS]
    _p["workEditable"] = _u == "yoku"
# ---------- Tage in der Kolonie, Isekai-Stufe (PawnSummary/PawnDetail, für Abzeichen und Ranglisten) ----------
DAYS_IN_COLONY = {"yoku": 212, "mira_spielt": 37, "eddi_tv": 9, "luna_88": 365}
for _p in PAWNS.values():
    _p["daysInColony"] = DAYS_IN_COLONY[_p["user"]]
    _p["isekaiLevel"] = _p["isekai"]["level"] if _p["isekai"] else None
