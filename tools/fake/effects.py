"""Was ausgeführte Befehle bewirken (POST /api/action)."""
import json
import os
import re
import time

from .colony import ANIMALS, QUIRK_OFFERS
from .game import BETS
from .news import DUEL, VOTE, VOTE_OPTS, duel_state, vote_phase
from .pawns import PAWNS
from .pawns_extra import TREES, recompute_learnable
from .state import RB_WAIT, STATE

_TR_CAT = None


def fake_traits(pw, user, cmd, a):
    """addtrait/removetrait/replacetrait aendern die Eigenschaften des Pawns wirklich (Katalog = data/Traits.json)."""
    global _TR_CAT
    if _TR_CAT is None:
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "data", "Traits.json"), encoding="utf-8") as f:
            _TR_CAT = json.load(f)

    def slug(x):
        return re.sub(r"[^a-z0-9äöüß]+", "", x.lower())

    def find(n):
        return next((d for d in _TR_CAT.values() if slug(d["Name"]) == slug(n) or slug(d["DefName"]) == slug(n)), None)

    def has(d):
        return any(t.get("def") == d["DefName"] and t.get("degree", 0) == d["Degree"] for t in pw["traits"])

    def drop(d):
        pw["traits"] = [t for t in pw["traits"] if not (t.get("def") == d["DefName"] and t.get("degree", 0) == d["Degree"])]

    def put(d):
        pw["traits"].append({"label": d["Name"], "def": d["DefName"], "degree": d["Degree"], "desc": d["Description"][:200]})

    old = find(a[0]) if cmd in ("removetrait", "replacetrait") and a else None
    new = find(a[-1]) if cmd in ("addtrait", "replacetrait") and a else None
    if cmd == "removetrait":
        if not old or not has(old):
            return "@%s Diese Eigenschaft hast du nicht." % user
        drop(old); STATE["coins"] -= old["RemovePrice"]
        return "@%s %s entfernt (−%d Münzen)." % (user, old["Name"], old["RemovePrice"])
    if cmd == "addtrait":
        if not new or has(new):
            return "@%s Das geht nicht (unbekannt oder schon vorhanden)." % user
        put(new); STATE["coins"] -= new["AddPrice"]
        return "@%s %s hinzugefügt (−%d Münzen)." % (user, new["Name"], new["AddPrice"])
    if not old or not new or not has(old) or has(new):
        return "@%s Tauschen geht nicht." % user
    drop(old); put(new); STATE["coins"] -= old["RemovePrice"] + new["AddPrice"]
    return "@%s %s gegen %s getauscht (−%d Münzen)." % (user, old["Name"], new["Name"], old["RemovePrice"] + new["AddPrice"])


def fake_effect(user, cmd, args):
    """Beispielantworten der neuen Knoepfe; fuer "yoku" aendern Lernen/Stat/Quirk die Daten wirklich."""
    pw = PAWNS.get(user)
    a = args.split()
    if cmd in ("addtrait", "removetrait", "replacetrait") and pw:
        return fake_traits(pw, user, cmd, a)
    if cmd == "wette" and len(a) >= 2 and a[-1].isdigit():
        who, amt = " ".join(a[:-1]).lower(), int(a[-1])
        if who not in ("mira", "luna"):
            return "@%s Dieses Duell kenne ich nicht." % user
        BETS["a" if who == "mira" else "b"] += amt
        return "@%s Wette gesetzt: %d Münzen auf %s." % (user, amt, who.capitalize())
    if cmd == "lob" and a:
        return "@%s Du hast %s gelobt – ein bisschen Stolz fürs Team!" % (user, " ".join(a))
    if cmd == "nachhilfe" and len(a) >= 2:
        return "@%s Nachhilfe gegeben: %s lernt in %s dazu (−100 Münzen)." % (user, a[0], " ".join(a[1:]))
    if cmd == "pate" and a and a[0].startswith("#"):
        an_ = next((x for x in ANIMALS if "#" + x["id"] == a[0]), None)
        if not an_ or an_["sponsor"]:
            return "@%s Dieses Tier hat schon einen Paten oder gibt es nicht." % user
        an_["sponsor"] = user
        if len(a) > 1:
            an_["name"] = " ".join(a[1:])
        return "@%s Du bist jetzt Pate von %s (−300 Münzen)." % (user, an_["name"] or an_["kind"])
    if cmd == "slots":
        return "@%s 🎰 🍒 🍒 🍋 – Leider nichts." % user
    if cmd == "forschung":
        RB_WAIT[0] = 24
        return "@%s Danke! „Mikroelektronik“ ist jetzt bei 68 %% (+25 %%)." % user
    if cmd == "vote" and a[:1] and a[0].isdigit():
        cyc, ph = vote_phase()
        n = int(a[0])
        if ph >= 90 or not (1 <= n <= len(VOTE["counts"])):
            return "@%s Gerade ist keine Abstimmung mit dieser Nummer offen." % user
        VOTE["counts"][n - 1] += 1      # fake_effect laeuft schon unter LOCK (nicht erneut sperren)
        return "@%s Stimme für „%s“ gezählt." % (user, VOTE_OPTS[n - 1])
    if cmd == "mypawn" and pw and a[:1] == ["work"] and len(a) == 3 and a[2].isdigit():
        if not pw.get("workEditable"):
            return "@%s Der Streamer erlaubt das Setzen gerade nicht." % user
        for w in pw["work"]:
            if w["id"] == a[1] and not w["disabled"]:
                w["prio"] = int(a[2])
                return "@%s %s: Priorität %s." % (user, w["label"], "aus" if a[2] == "0" else a[2])
        return "@%s Die Arbeit gibt es nicht oder sie ist gesperrt." % user
    if cmd == "duel":
        if a[:1] in (["ja"], ["nein"]):
            if duel_state() is None:
                return "@%s Gerade liegt keine Herausforderung vor." % user
            DUEL["answered"] = int(time.time()) // 120
            return "@%s Herausforderung %s." % (user, "angenommen – möge der Bessere gewinnen!" if a[0] == "ja" else "abgelehnt")
        if a:
            return "@%s Herausforderung an %s gesendet." % (user, " ".join(a))
    if cmd == "wants" and a[:1] == ["reroll"]:
        return "@%s Wunsch %s getauscht: Neuer Wunsch – Bau ein Beet (+20)." % (user, a[1] if len(a) > 1 else "?")
    if cmd == "aspirations" and a[:1] == ["reroll"]:
        return "@%s Lebensziel %s getauscht (−250 Coins)." % (user, a[1] if len(a) > 1 else "?")
    if cmd == "quirks" and a[:1] == ["nehmen"] and len(a) > 1 and a[1].isdigit() and pw and pw["wants"]:
        i = int(a[1]) - 1
        if 0 <= i < len(QUIRK_OFFERS) and pw["wants"]["rewardPoints"] > 0:
            q = QUIRK_OFFERS.pop(i)
            pw["wants"]["rewardPoints"] -= 1
            if pw["quirks"] is not None:
                pw["quirks"].append({"label": q["label"], "desc": q["desc"]})
            return "@%s Eigenheit genommen: %s." % (user, q["label"])
        return "@%s Das Angebot gibt es nicht (mehr) oder keine Punkte." % user
    if cmd == "isekai" and pw and pw["isekai"]:
        d = pw["isekai"]
        if a[:1] == ["lernen"] and len(a) > 1:
            node = next((n for t in TREES.values() for n in t["nodes"] if n["id"] == a[1]), None)
            if node and a[1] in d["learnable"] and d["points"] >= node["cost"]:
                d["unlocked"].append(a[1])
                d["points"] -= node["cost"]
                recompute_learnable(d)
                return "@%s Gelernt: %s (−%d Skillpunkte)." % (user, node["label"], node["cost"])
            return "@%s %s lässt sich gerade nicht lernen." % (user, a[1])
        if a[:1] == ["stat"] and len(a) > 1 and a[1] in d["stats"] and d["statPoints"] > 0:
            d["stats"][a[1]] += 1
            d["statPoints"] -= 1
            return "@%s %s steigt auf %d." % (user, a[1].upper(), d["stats"][a[1]])
    return None
