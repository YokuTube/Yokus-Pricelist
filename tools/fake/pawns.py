"""Die vier Test-Kolonisten (yoku, mira_spielt, eddi_tv, luna_88)."""


def need(label, pct):
    return {"label": label, "pct": pct}


def skill(label, level, passion=0, disabled=False):
    return {"label": label, "level": level, "passion": passion, "disabled": disabled}


def cond(label, part=None, bad=True, bleeding=False):
    return {"label": label, "part": part, "bad": bad, "bleeding": bleeding}


def make_pawn(user, display, name, full, gender, age, race, xeno, state, state_label, job, health, mood, mood_label,
              child, adult, skills, traits, conditions, pain, gear, wants, quirks, asp, kills, portrait=1, needs=None):
    return {
        "user": user, "displayName": display, "name": name, "portrait": portrait, "art": portrait,
        "breaks": {"extreme": 5, "major": 20, "minor": 35},
        "healthPct": health, "moodPct": mood, "state": state, "stateLabel": state_label, "job": job,
        "fullName": full, "gender": gender, "age": age, "race": race, "xenotype": xeno,
        "childhood": child, "adulthood": adult, "location": "Kolonie", "moodLabel": mood_label,
        "childhoodDesc": "Als Kind wuchs sie in den Gassen einer Glitzerwelt-Stadt auf und lernte früh, für sich selbst zu sorgen.",
        "adulthoodDesc": "Später kochte sie in einer Raumhafen-Kantine – schnell, laut und immer mit einem Lied auf den Lippen.",
        "psyche": {"personality": {"Rimpsyche_Sociability": 0.72, "Rimpsyche_Tension": -0.45, "Rimpsyche_Diligence": 0.31, "Rimpsyche_Openness": -0.12, "Rimpsyche_Aggressiveness": 0.05, "Rimpsyche_Compassion": 0.88, "Rimpsyche_Imagination": 0.5, "Rimpsyche_Playfulness": -0.66, "Rimpsyche_Humbleness": 0.2, "Rimpsyche_Bravery": 0.4},
                   "interests": {"Cooking": 88, "Music": 74, "Animals": 61, "Combat": 12, "Art": 55, "Science": 30, "Nature": 47},
                   "sexuality": {"orientation": "Bisexuell", "orientationDesc": "Fühlt sich zu mehreren Geschlechtern hingezogen.", "kinsey": 3, "drive": 0.64, "attraction": 0.41},
                   "body": {"fat": 18.5, "muscle": 31.2, "muscleGoal": 38, "exhaustion": 12, "fatigue": [10, 55, 80, 20, 35, 5, 0, 65, 40]}} if user == "yoku" else None,
        "expertise": {"owned": [{"id": "VSE_Chef", "level": 4}], "available": ["Precision"]} if user == "yoku" else {"owned": [], "available": []},
        "psycasts": {"level": 3, "xp": 120, "xpNext": 300, "points": 1, "paths": ["VPE_Conflagrator"], "learned": ["VPE_Fireball"], "learnable": ["VPE_FireBeam"], "learnablePaths": ["VPE_Empath"]} if user == "yoku" else None,
        "ideo": {"id": 1, "name": "Sonnenpfad", "certainty": 82, "role": "Moralführer" if user == "yoku" else None},
        "thoughts": [
            {"label": "Hat eine feine Mahlzeit gegessen", "value": 5, "count": 1, "desc": "Das war richtig gutes Essen."},
            {"label": "Schöne Umgebung", "value": 3, "count": 1, "desc": "Hier ist es hübsch."},
            {"label": "Hat im Regen geschlafen", "value": -4, "count": 2, "desc": "Nass und kalt."},
            {"label": "Schmerz", "value": -6.5, "count": 1, "desc": "Es tut weh."},
            {"label": "Gutes Gespräch mit Kira", "value": 4, "count": 1, "desc": "Das Gespräch mit Kira und Luna Mertens tat gut."},
        ],
        "needs": needs or [need("Nahrung", 72), need("Erholung", 55), need("Schlaf", 81), need("Komfort", 64), need("Schönheit", 40), need("Freude", 33)],
        "capacities": [need("Bewusstsein", 100 if state != "downed" else 28), need("Bewegung", 100 if state != "downed" else 0),
                       need("Sehen", 100), need("Hören", 100), need("Manipulation", 92), need("Sprechen", 100)],
        "skills": skills, "traits": traits, "conditions": conditions, "pain": pain,
        "bleeding": any(c["bleeding"] for c in conditions), "gear": gear,
        "wants": wants, "quirks": quirks, "aspirations": asp, "kills": kills,
    }
ALL_SKILLS = ["Kämpfen im Nahkampf", "Schießen", "Bauen", "Bergbau", "Pflanzenanbau", "Kochen", "Handwerken", "Medizin",
              "Soziales", "Tierhaltung", "Forschung", "Künstlerisch"]


def skills_for(seed):
    out = []
    for i, n in enumerate(ALL_SKILLS):
        lvl = (seed * 7 + i * 5) % 17 + 1
        passion = 2 if lvl > 13 else (1 if lvl > 8 and i % 2 == 0 else 0)
        out.append(skill(n, lvl, passion, disabled=(n == "Künstlerisch" and seed == 3)))
    return out
PAWNS = {
    "yoku": make_pawn(
        "yoku", "Yoku", "Kira", "Kira \"Funke\" Aldemar", "Weiblich", 27, "Mensch", "Basismensch",
        "ok", "Gesund", "Kocht eine einfache Mahlzeit", 96, 71, "Zufrieden",
        "Straßenkind", "Feldköchin", skills_for(1),
        [{"label": "Fleißig", "def": "Industriousness", "degree": 2, "desc": "Arbeitet schneller als andere, braucht aber mehr Erholung."},
         {"label": "Optimist", "def": "NaturalMood", "degree": 1, "desc": "Gute Laune: +12 Stimmung. Lässt sich nicht so leicht entmutigen."},
         {"label": "Nachteule", "def": "NightOwl", "degree": 0, "desc": "Fühlt sich nachts am wohlsten und arbeitet dann besser."},
         {"label": "Schusstraining", "def": "PE_FirearmProficiency", "degree": 0, "desc": "Grundausstattung der Mod (wird ausgeblendet)."}],
        [cond("Narbe", "Linker Arm", bad=False), cond("Bionisches Bein", "Rechtes Bein", bad=False)],
        2, {"weapon": "Revolver (gut)", "apparel": ["Kochschürze (normal)", "Cowboyhut", "Lederstiefel (meisterhaft)"],
            "inventory": ["Bier x3", "Verband x2", "Silber x120"],
            "inventoryItems": [{"id": "#t9001", "label": "Einfache Mahlzeit", "count": 2, "kind": "food", "icon": None}, {"id": "#t9002", "label": "Bier", "count": 3, "kind": "drug", "icon": None}, {"id": "#t9003", "label": "Parka (gut)", "count": 1, "kind": "apparel", "icon": None}, {"id": "#t9004", "label": "Kurzschwert (normal)", "count": 1, "kind": "weapon", "icon": None}, {"id": "#t9005", "label": "Verband", "count": 2, "kind": "other", "icon": None}]},
        {"points": 40, "needed": 100, "list": [
            {"label": "Kochen bis Stufe 12", "desc": "Erreiche Stufe 12 in Kochen.", "reward": 20},
            {"label": "Ein Fest feiern", "desc": "Lade die Kolonie zu einem Fest ein.", "reward": 30}]},
        [{"label": "Schnarcher", "desc": "Weckt andere Kolonisten im selben Raum."}],
        {"pct": 50, "list": [{"label": "Meisterköchin werden", "done": True}, {"label": "Ein Haus mit Garten", "done": False}]},
        12, 1),
    "mira_spielt": make_pawn(
        "mira_spielt", "Mira_spielt", "Mira", "Mira Voss", "Weiblich", 34, "Mensch", "Basismensch",
        "downed", "Niedergestreckt", "Liegt am Boden", 31, 38, "Am Rande",
        "Söldnerkind", "Kopfgeldjägerin", skills_for(2),
        [{"label": "Brutal", "desc": "Mag Gewalt: +Stimmung durch Kämpfe, aber verstört andere."},
         {"label": "Schnelle Läuferin", "desc": "Bewegt sich merklich schneller."}],
        [cond("Schusswunde", "Brust", bad=True, bleeding=True), cond("Schnitt", "Linker Arm", bad=True, bleeding=True),
         cond("Prellung", "Kopf", bad=True), cond("Grippe", None, bad=True)],
        64, {"weapon": "Sturmgewehr (normal)", "apparel": ["Kampfweste", "Helm (schlecht)"], "inventory": ["Verband x1"]},
        {"points": 85, "needed": 100, "list": [{"label": "Überleben!", "desc": "Überstehe den Angriff.", "reward": 15}]},
        [], {"pct": 20, "list": [{"label": "Ein Feind weniger", "done": False}]}, 47, 2,
        needs=[need("Nahrung", 45), need("Erholung", 18), need("Schlaf", 30), need("Komfort", 50)]),
    "eddi_tv": make_pawn(
        "eddi_tv", "Eddi_TV", "Eddi", "Eddi Brandt", "Männlich", 19, "Mensch", "Sanguophage-Erbe",
        "sleeping", "Schläft", "Schläft im Bett", 100, 88, "Glücklich",
        None, "Student", skills_for(3),
        [{"label": "Langschläfer", "desc": "Braucht mehr Schlaf, ist dafür ausgeruht sehr produktiv."}],
        [], 0, {"weapon": None, "apparel": ["Schlafanzug"], "inventory": []},
        None, None, None, 0, portrait=0),
    "luna_88": make_pawn(
        "luna_88", "luna_88", "Luna", "Luna Mertens", "Weiblich", 41, "Mensch", "Basismensch",
        "ok", "Gesund", "Pflegt Pflanzen im Garten", 82, 54, "Okay",
        "Gelehrtenkind", "Gärtnerin", skills_for(4),
        [{"label": "Grüner Daumen", "desc": "Pflanzen wachsen bei ihr schneller."},
         {"label": "Pazifistin", "desc": "Kann keine Gewalt ausüben."},
         {"label": "Kerngesund", "desc": "Krankheiten haben kaum Chancen."},
         {"label": "Schöngeist", "desc": "Liebt schöne Räume, hasst hässliche."}],
        [cond("Alterswehwehchen", "Rücken", bad=True), cond("Hörgerät", "Linkes Ohr", bad=False)],
        18, {"weapon": None, "apparel": ["Gartenkittel", "Strohhut"], "inventory": ["Rübensamen x20"]},
        {"points": 10, "needed": 100, "list": [{"label": "Rosen züchten", "desc": "Baue 10 Rosen an.", "reward": 25}]},
        [{"label": "Redselig", "desc": "Plaudert bei jeder Gelegenheit."}, {"label": "Kitzlig", "desc": "Zuckt bei Berührung."}],
        {"pct": 75, "list": [{"label": "Ein Gewächshaus bauen", "done": True}, {"label": "Alle Pflanzen kennen", "done": True},
                             {"label": "Rosenkönigin", "done": False}]}, 3),
}
for _p in PAWNS.values():
    _p["id"] = _p["user"]          # echte Schnittstelle liefert eine Pawn-ID; hier gleich dem Namen
ALLOWED_USERS = {"yoku": "Yoku"}
