"""Fake-Server fuer die RICS-Live-Schnittstelle (siehe RICS-Live/docs/API.md) - nur zum Testen der Webseite.

Start:   python tools/live-fake.py            (Port 8790)
Seite:   python tools/dev-server.py           (Port 8765), dann
         http://localhost:8765/?live=http://127.0.0.1:8790

Die Testdaten liegen nach Thema in tools/fake/, hier stehen nur die Adressen (Routen).

Verhalten:
- /api/link/start liefert einen Code; nach ~4 s gilt er als bestaetigt (Benutzer "yoku").
- Muenzen steigen alle 10 s um 50.
- Aktionen liefern nach 1 s eine Beispiel-Antwort. Zum Testen der Fehlerfaelle:
  Argument "zuschnell" -> 429, "nospiel" -> 409, Befehl ausserhalb von "allowed" -> 400.
- Neu: /api/research (3 Reiter), /api/isekai (2 Baeume), GameInfo.animalList/quirkOffers/isekaiSkilling, bonds,
  wants.rewardPoints, Isekai-Daten bei "yoku" (Klingenmeister) und "luna_88" (noch ohne Klasse). Aktionen wants/aspirations/
  quirks/isekai antworten mit Beispieltext; bei "yoku" aendern "isekai lernen/stat" und "quirks nehmen" die Daten wirklich.
  Mehr Tiere (Gruppierung testen): Umgebungsvariable FAKE_MANY=1.
- Pawn "mira_spielt" ist niedergestreckt und blutet, "eddi_tv" schlaeft und hat keine Wuensche/Quirks (null).
- Neu: /api/vote (Abstimmung 90 s offen, 20 s Pause, Stimmen per Aktion "vote"), /api/events (Chronik mit Texten),
  relations in /api/log, work/workEditable (nur yoku darf setzen: Aktion mypawn "work <id> <prio>"),
  duelIncoming (alle 120 s Herausforderung von Mira fuer 45 s; "duel ja/nein" beantworten, "duel <Name>" fordert),
  goals und stock in /api/game.
- Neu (Zuschauer-Interaktionen): GameInfo.duel (Mira gegen Luna, 40 s Wetten offen / 20 s zu), praise, tutor, sponsorPrice;
  animalList mit id/img/sponsor/conditions/pain (Bild "404" und leeres img testen den Platzhalter); /api/animalimg/<key>;
  Befehle wette/lob/nachhilfe/pate antworten mit Beispieltext, "pate #p103 Name" setzt den Paten wirklich.
- Neu: memorials (2 Gedenk-Eintraege), wealthHistory (30 Tage), factions (4), visitors (1 Haendlergruppe + 1 Schiff)
  in /api/game; story (Lebensgeschichte) in /api/log (yoku 6, mira 3 Eintraege, sonst leer); kills, daysInColony und
  isekaiLevel in /api/colony und /api/pawn. Alles nur aus Konstanten, keine Sperre noetig.
"""
import hashlib
import json
import os
import secrets
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

from fake.colony import isekai_info, png, research_info, summary
from fake.effects import fake_effect
from fake.game import game_info, ticker
from fake.map import map_live, map_terrain, thing_info
from fake.map_images import ws_image
from fake.news import EVENTS, duel_state, vote_state
from fake.pawns import ALLOWED_USERS, PAWNS
from fake.social import RELATIONS, STORY
from fake.state import ACTIONS, ALLOWED, ARGS_RE, LOCK, ORIGINS, PENDING, PORT, RB_WAIT, STATE, TOKENS, fake_cooldowns_me


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    # --- Helfer ---
    def cors(self):
        o = self.headers.get("Origin")
        if o in ORIGINS or (o and o.startswith("http://127.0.0.1:")) or (o and o.startswith("http://localhost:")):
            self.send_header("Access-Control-Allow-Origin", o)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type, If-None-Match")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Expose-Headers", "ETag")

    def send(self, status, body=b"", ctype="application/json; charset=utf-8", etag=None, extra=None):
        self.send_response(status)
        self.cors()
        if status != 304:
            self.send_header("Content-Type", ctype)
        if etag:
            self.send_header("ETag", etag)
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def js(self, status, obj, cache=True):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        etag = '"%s"' % hashlib.md5(body).hexdigest() if cache else None
        if etag and self.headers.get("If-None-Match") == etag:
            return self.send(304, b"", etag=etag)
        self.send(status, body, etag=etag)

    def user(self):
        a = self.headers.get("Authorization", "")
        if a.startswith("Bearer "):
            return TOKENS.get(a[7:])
        return None

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        try:
            return json.loads(self.rfile.read(n) or b"{}")
        except ValueError:
            return {}

    # --- Methoden ---
    def do_OPTIONS(self):
        self.send(204)

    def do_GET(self):
        u = urlparse(self.path)
        p = u.path
        q = parse_qs(u.query)
        if p == "/api/map":
            return self.js(200, map_live(), cache=False)
        if p.startswith("/api/map/thing/"):
            st, body = thing_info(unquote(p[15:]))
            return self.js(st, body, cache=False)
        if p.startswith("/api/map/terrain/"):
            return self.js(200, map_terrain())
        if p == "/api/status":
            return self.js(200, {"live": True, "colony": "Neu-Yoku", "prefix": "!", "allowed": ALLOWED})
        if p == "/api/game":
            return self.js(200, game_info())
        if p == "/api/research":
            return self.js(200, research_info())
        if p == "/api/isekai":
            return self.js(200, isekai_info())
        if p == "/api/vote":
            return self.js(200, vote_state())
        if p.startswith("/api/stats/"):
            cats = [{"label": "Allgemein", "stats": [{"label": "Bewegungstempo", "value": "4,6 Felder/s", "desc": "Wie schnell man läuft."}, {"label": "Fruchtbarkeit", "value": "85 %", "desc": "Wie fruchtbar jemand ist."}]},
                    {"label": "Nahkampf", "stats": [{"label": "Nahkampf-Trefferchance", "value": "78 %", "desc": ""}, {"label": "Nahkampfschaden", "value": "112 %", "desc": ""}]},
                    {"label": "Soziales", "stats": [{"label": "Verhandlungsgeschick", "value": "64 %", "desc": ""}]}]
            return self.js(200, {"name": "Test", "categories": cats})
        if p == "/api/psyche":
            pers = [("Rimpsyche_Sociability", "Geselligkeit", "verschlossen", "gesellig"), ("Rimpsyche_Tension", "Anspannung", "gelassen", "angespannt"),
                    ("Rimpsyche_Diligence", "Fleiß", "nachlässig", "fleißig"), ("Rimpsyche_Openness", "Offenheit", "traditionell", "offen"),
                    ("Rimpsyche_Aggressiveness", "Aggressivität", "friedlich", "aggressiv"), ("Rimpsyche_Compassion", "Mitgefühl", "kaltherzig", "mitfühlend"),
                    ("Rimpsyche_Imagination", "Fantasie", "nüchtern", "fantasievoll"), ("Rimpsyche_Playfulness", "Verspieltheit", "ernst", "verspielt"),
                    ("Rimpsyche_Humbleness", "Bescheidenheit", "eitel", "bescheiden"), ("Rimpsyche_Bravery", "Mut", "ängstlich", "mutig")]
            ints = [("Cooking", "Kochen"), ("Music", "Musik"), ("Animals", "Tiere"), ("Combat", "Kampf"), ("Art", "Kunst"), ("Science", "Wissenschaft"), ("Nature", "Natur")]
            parts = ["Schultern", "Brust", "Bizeps", "Trizeps", "Rücken", "Rumpf", "Gesäß", "Oberschenkel vorn", "Oberschenkel hinten"]
            ids = ["shoulder", "chest", "biceps", "triceps", "back", "core", "glutes", "quads", "hams"]
            return self.js(200, {"personalities": [{"id": i, "label": l, "low": lo, "high": hi, "lowDesc": "Ist eher %s." % lo, "highDesc": "Ist eher %s." % hi} for i, l, lo, hi in pers],
                                 "interests": [{"id": i, "label": l, "desc": "Redet gern über %s." % l} for i, l in ints],
                                 "body": {"max": 50, "fatThin": 15, "fatFat": 35, "muscleThin": 15, "muscleHulk": 35,
                                          "parts": [{"id": i, "label": l} for i, l in zip(ids, parts)]}})
        if p == "/api/expertise":
            e = lambda i, l, d, eff: {"id": i, "label": l, "desc": d, "effects": eff}
            return self.js(200, {"skills": [
                {"skill": "Schießen", "skillId": "Shooting", "list": [e("Precision", "Scharfschießen", "Treffsicherheit mit Fernwaffen.", ["Schusspräzision +1 je Stufe"]), e("VSE_Sniping", "Präzisionsschütze", "Größere Reichweite.", ["Reichweite +1 % je Stufe"])]},
                {"skill": "Kochen", "skillId": "Cooking", "list": [e("VSE_Chef", "Küchenchef", "Kocht schneller und sauberer.", ["Kochgeschwindigkeit +2 % je Stufe"])]}]})
        if p == "/api/psycasts":
            ab = lambda i, l, lv, o, pre=(): {"id": i, "label": l, "desc": "Beschreibung von " + l + ".", "level": lv, "order": o, "prereqs": list(pre)}
            return self.js(200, {"paths": [
                {"id": "VPE_Conflagrator", "label": "Feuerteufel", "desc": "Meister des Feuers.", "locked": None,
                 "abilities": [ab("VPE_Fireball", "Feuerball", 1, 1), ab("VPE_FireBeam", "Feuerstrahl", 2, 1, ["VPE_Fireball"]), ab("VPE_HeatPearls", "Hitzeperlen", 3, 1, ["VPE_FireBeam"])]},
                {"id": "VPE_Empath", "label": "Empath", "desc": "Fühlt und heilt die Seele.", "locked": None,
                 "abilities": [ab("VPE_Calm", "Beruhigen", 1, 1), ab("VPE_Joyburst", "Freudenstoß", 2, 1, ["VPE_Calm"])]},
                {"id": "VPE_Necropath", "label": "Nekropath", "desc": "Spricht mit den Toten.", "locked": "Braucht die Meme „Tod“.",
                 "abilities": [ab("VPE_RaiseDead", "Tote erwecken", 4, 1)]}]})
        if p == "/api/ideos":
            return self.js(200, {"ideos": [{"id": 1, "name": "Sonnenpfad", "culture": "Astrisch", "primary": True, "followers": 4,
                "desc": "Die Sonne gibt, die Sonne nimmt. Wer hart arbeitet, wird von ihr gesegnet.",
                "memes": [{"label": "Arbeitsam", "desc": "Fleiß ist heilig.", "structure": False}, {"label": "Animistisch", "desc": "Alles hat eine Seele.", "structure": True}],
                "precepts": [{"issue": "Kannibalismus", "label": "Verabscheut", "desc": "Menschenfleisch zu essen ist ein schweres Vergehen.", "impact": "high"},
                             {"issue": "Drogen", "label": "Nur medizinisch", "desc": "Drogen nur zur Heilung.", "impact": "medium"},
                             {"issue": "Bäume fällen", "label": "Missbilligt", "desc": "Bäume sind lebendig.", "impact": "low"}],
                "roles": [{"label": "Moralführer", "desc": "Leitet Rituale und Gespräche über den Glauben.", "holders": ["Kira", "Fremder"], "holderIds": ["yoku", None]},
                          {"label": "Erntemeister", "desc": "Spezialist für die Ernte.", "holders": []}],
                "rituals": [{"label": "Sonnenfest", "desc": "Ein Fest zur Sommersonnenwende."}]}]})
        if p == "/api/events":
            return self.js(200, {"events": EVENTS, "social": [{"text": "Kira hat mit Mira über Kochrezepte geplaudert.", "ago": "1 Stunde", "pawns": [{"id": "yoku", "name": "Kira"}, {"id": "mira_spielt", "name": "Mira"}], "kind": "Chitchat", "good": True, "icon": "i_Chitchat"}, {"text": "Luna hat Eddi ein Geschenk gemacht.", "ago": "3 Stunden", "pawns": [{"id": "luna_88", "name": "Luna"}, {"id": "eddi", "name": "Eddi"}], "kind": "Gift", "good": True, "icon": None}, {"text": "Eddi hat Kira beleidigt.", "ago": "2 Tage", "pawns": [{"id": "eddi", "name": "Eddi"}, {"id": "yoku", "name": "Kira"}], "kind": "Insult", "good": False, "icon": "i_Insult"}, {"text": "Mira hat versucht, ein Tier zu zähmen.", "ago": "3 Tage", "pawns": [{"id": "mira_spielt", "name": "Mira"}], "kind": "TameAttempt", "good": None, "icon": None}]})
        if p == "/api/colony":
            return self.js(200, {"pawns": [summary(x) for x in PAWNS.values()]})
        if p.startswith("/api/log/"):
            if unquote(p[9:]).lower() not in PAWNS:
                return self.js(404, {"error": "Noch keine Einträge"}, cache=False)
            key = unquote(p[9:]).lower()
            return self.js(200, {
                "relations": RELATIONS.get(key, []),
                "story": STORY.get(key, []),
                "style": {"hair": "Bob", "hairLabel": "Bob", "hairColor": "#8a5a2b", "favColor": "#3a7bd5",
                          "hairOptions": [["Bob", "Bob"], ["Braids", "Zöpfe"], ["Mohawk", "Irokese"], ["Pigtails", "Rattenschwänze"], ["Shaved", "Rasiert"]],
                          "beard": None, "beardLabel": None, "beardOptions": None},
                "social": [
                    {"text": "Kira hat mit Mira über Kochrezepte geplaudert.", "ago": "2 Stunden", "pawns": [{"id": "yoku", "name": "Kira"}, {"id": "mira_spielt", "name": "Mira"}], "kind": "Chitchat", "good": True, "icon": "i_Chitchat"},
                    {"text": "Kira hat Eddi beleidigt.", "ago": "5 Stunden", "pawns": [{"id": "yoku", "name": "Kira"}, {"id": "eddi", "name": "Eddi"}], "kind": "Insult", "good": False, "icon": "i_Insult"},
                    {"text": "Luna hat Kira ein tiefes Gespräch über das Leben angeboten.", "ago": "1 Tag", "pawns": [{"id": "luna_88", "name": "Luna"}, {"id": "yoku", "name": "Kira"}], "kind": "DeepTalk", "good": True, "icon": None},
                ],
                "combat": [
                    {"text": "Kira hat einen Plünderer mit dem Revolver in den Kopf getroffen.", "ago": "3 Stunden"},
                    {"text": "Ein Plünderer hat Kira verfehlt.", "ago": "3 Stunden"},
                ],
            })
        if p.startswith("/api/pawn/"):
            pw = PAWNS.get(unquote(p[10:]).lower())
            return self.js(200, pw) if pw else self.js(404, {"error": "Kein Kolonist mit diesem Namen."}, cache=False)
        if p == "/api/me":
            user = self.user()
            if not user:
                return self.js(401, {"error": "Nicht angemeldet."}, cache=False)
            with LOCK:
                coins, karma = STATE["coins"], STATE["karma"]
            pawn = dict(PAWNS[user]) if user in PAWNS else None
            if pawn is not None:
                pawn["duelIncoming"] = duel_state()
            return self.js(200, {"user": user, "displayName": ALLOWED_USERS.get(user, user), "coins": coins,
                                 "karma": karma, "coinsPerMinute": 7.5, "earning": True, "activeMinutesLeft": 24, "researchWaitHours": RB_WAIT[0], "useWaitHours": float(os.environ.get("FAKE_USE_WAIT", "0")), "cooldowns": fake_cooldowns_me(), "pawn": pawn})
        if p.startswith("/api/art/"):
            user = unquote(p[9:]).lower()
            key = user if user in PAWNS else next((k for k, v in PAWNS.items() if v.get("id") == user), None)
            if key is None or not PAWNS[key].get("art"):
                return self.js(404, {"error": "Kein gemaltes Porträt."}, cache=False)
            return self.send(200, png(key), "image/png", extra={"Cache-Control": "public, max-age=3600"})
        if p.startswith("/api/img/"):
            key = unquote(p[9:])
            if key.startswith(("tr_", "t_")) and os.environ.get("FAKE_NOGFX") != "1":
                body = ws_image(key)
                if body is None:
                    return self.js(404, {"error": "Noch nicht gerendert."}, cache=False)
                return self.send(200, body, "image/png", extra={"Cache-Control": "no-cache"})
            if key == "404":
                return self.js(404, {"error": "Noch nicht gerendert."}, cache=False)
            return self.send(200, png("img-" + key), "image/png", extra={"Cache-Control": "public, max-age=3600"})
        if p.startswith("/api/animalimg/"):
            key = unquote(p[15:])
            if key == "404":
                return self.js(404, {"error": "Noch nicht gerendert."}, cache=False)
            return self.send(200, png("tier-" + key), "image/png", extra={"Cache-Control": "public, max-age=3600"})
        if p.startswith("/api/portrait/"):
            user = unquote(p[14:]).lower()
            if user not in PAWNS or PAWNS[user]["portrait"] == 0:
                return self.js(404, {"error": "Kein Porträt."}, cache=False)
            return self.send(200, png(user), "image/png", extra={"Cache-Control": "public, max-age=3600"})
        if p == "/api/link/poll":
            pid = (q.get("id") or [""])[0]
            e = PENDING.get(pid)
            if not e:
                return self.js(200, {"state": "expired"}, cache=False)
            age = time.time() - e["created"]
            if age > 300:
                PENDING.pop(pid, None)
                return self.js(200, {"state": "expired"}, cache=False)
            if age >= 4:
                PENDING.pop(pid, None)       # Token kommt genau einmal
                tok = secrets.token_hex(16)
                TOKENS[tok] = "yoku"
                return self.js(200, {"state": "done", "token": tok, "user": "yoku", "displayName": "Yoku"}, cache=False)
            return self.js(200, {"state": "pending"}, cache=False)
        if p.startswith("/api/action/"):
            if not self.user():
                return self.js(401, {"error": "Nicht angemeldet."}, cache=False)
            a = ACTIONS.get(p[12:])
            if not a:
                return self.js(404, {"error": "Unbekannte Aktion."}, cache=False)
            if time.time() - a["created"] < 1:
                return self.js(200, {"state": "queued", "messages": []}, cache=False)
            return self.js(200, {"state": "done", "messages": a["messages"]}, cache=False)
        self.js(404, {"error": "Nicht gefunden."}, cache=False)

    def do_POST(self):
        p = urlparse(self.path).path
        payload = self.body()   # Body immer lesen, sonst stoert er die naechste Anfrage auf derselben Verbindung
        if p == "/api/link/start":
            pid = secrets.token_hex(8)
            code = "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(6))
            PENDING[pid] = {"code": code, "created": time.time()}
            return self.js(200, {"pendingId": pid, "code": code, "expiresInSec": 300}, cache=False)
        if p == "/api/logout":
            a = self.headers.get("Authorization", "")
            TOKENS.pop(a[7:], None)
            return self.js(200, {"ok": True}, cache=False)
        if p == "/api/feedback":
            # Fake: schreibt NICHT ins Repo, sondern in den Temp-Ordner (oder Umgebung FAKE_FEEDBACK_FILE)
            b = payload
            text = str(b.get("text", "")).strip()
            if b.get("cat") not in ("bug", "idea", "other") or not 3 <= len(text) <= 1000:
                return self.js(400, {"error": "Text zu kurz oder zu lang (3 bis 1000 Zeichen)."}, cache=False)
            if "zuschnell" in text:
                return self.js(429, {"error": "Nicht so schnell – bitte in ein paar Minuten nochmal"}, cache=False)
            import tempfile
            fn = os.environ.get("FAKE_FEEDBACK_FILE") or os.path.join(tempfile.gettempdir(), "live-fake-feedback.jsonl")
            with open(fn, "a", encoding="utf-8") as f:
                f.write(json.dumps({"cat": b.get("cat"), "page": str(b.get("page", ""))[:200], "text": text}, ensure_ascii=False) + "\n")
            return self.js(200, {"ok": True}, cache=False)
        if p == "/api/action":
            user = self.user()
            if not user:
                return self.js(401, {"error": "Nicht angemeldet."}, cache=False)
            b = payload
            cmd, args = str(b.get("command", "")).lower(), str(b.get("args", ""))
            if cmd not in ALLOWED or not ARGS_RE.match(args):
                return self.js(400, {"error": "Dieser Befehl ist per Knopf nicht erlaubt."}, cache=False)
            if "zuschnell" in args:
                return self.js(429, {"error": "Nicht so schnell – warte einen Moment."}, cache=False)
            if "nospiel" in args:
                return self.js(409, {"error": "Gerade ist kein Spiel geladen."}, cache=False)
            aid = secrets.token_hex(6)
            with LOCK:
                STATE["coins"] -= 15
                msg = "@%s Erledigt: !%s %s (−15 Coins)" % (user, cmd, args)
                msg = fake_effect(user, cmd, args) or msg
            ACTIONS[aid] = {"created": time.time(), "messages": [msg.replace("  ", " ")] if cmd != "event" else []}
            return self.js(202, {"id": aid}, cache=False)
        self.js(404, {"error": "Nicht gefunden."}, cache=False)
if __name__ == "__main__":
    threading.Thread(target=ticker, daemon=True).start()
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), H)
    print("RICS-Live-Fake: http://127.0.0.1:%d  (Strg+C beendet)" % PORT)
    srv.serve_forever()
