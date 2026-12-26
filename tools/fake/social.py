"""Beziehungen und Lebensgeschichte (/api/log)."""


# ---------- Beziehungen (Log: relations) ----------
def rel(name, user, rels, op, theirs, dead=False, animal=False):
    return {"name": name, "id": user or name, "portrait": 1 if user else 0, "user": user, "relations": rels, "opinion": op, "theirs": theirs,
            "colonist": user is not None, "dead": dead, "animal": animal}
RELATIONS = {
    "yoku": [rel("Luna Mertens", "luna_88", ["Mutter"], 60, 55),
             rel("Eddi Brandt", "eddi_tv", ["Bruder"], 20, 15),
             rel("Jonas Krag", None, ["Ex-Partner"], -40, -55),
             rel("Olaf Aldemar", None, ["Vater"], 0, 0, dead=True),
             rel("Mira Voss", "mira_spielt", [], 35, -10),
             rel("Sven Reiter", None, [], -25, -30),
             rel("Pia Lund", None, [], 12, 4),
             rel("Tom Berg", None, [], 48, 40),
             rel("Hanna Wolf", None, [], -60, -35),
             rel("Jan Westmann", None, [], 5, 0),
             rel("Rex", None, [], 0, 0, animal=True)],
    "mira_spielt": [rel("Kira Aldemar", "yoku", [], 30, 35),
                    rel("Luna Mertens", "luna_88", [], -15, 5)],
    "luna_88": [rel("Kira Aldemar", "yoku", ["Tochter"], 70, 60),
                rel("Eddi Brandt", "eddi_tv", [], 10, 8)],
    "eddi_tv": [rel("Kira Aldemar", "yoku", ["Schwester"], 25, 15)],
}
# ---------- Lebensgeschichte (Log: story) ----------
STORY = {
    "yoku": [
        {"day": 3, "text": "Kira kam als Wanderin in die Kolonie und fing gleich an zu kochen.", "ago": "34 Tage"},
        {"day": 9, "text": "Ihr erstes Festmahl: 40 Portionen für die ganze Kolonie.", "ago": "28 Tage"},
        {"day": 17, "text": "Im Kampf gegen Plünderer hat sie zum ersten Mal den Revolver benutzt.", "ago": "20 Tage"},
        {"day": 24, "text": "Die Narbe am linken Arm ist verheilt. Sie sagt, es sehe gefährlich aus.", "ago": "13 Tage"},
        {"day": 31, "text": "Hat Eddi bei einem Streit beigestanden und ihn nach Hause gebracht.", "ago": "6 Tage"},
        {"day": 36, "text": "Hat Rex gefunden, der seitdem ihr treuer Begleiter ist.", "ago": "1 Tag"},
    ],
    "mira_spielt": [
        {"day": 20, "text": "Nach einem Überfall niedergestreckt, aber von den anderen gerettet.", "ago": "17 Tage"},
        {"day": 30, "text": "Hat zum ersten Mal einen Plünderer alleine besiegt.", "ago": "7 Tage"},
    ],
}
