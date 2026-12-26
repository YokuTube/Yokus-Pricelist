"""Gemeinsamer Zustand: Port, erlaubte Befehle, Münzen, Anmeldungen, Abklingzeiten."""
import os
import re
import sys
import threading
import time

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8790
ORIGINS = {"https://yokutube.github.io", "http://localhost:8765", "http://127.0.0.1:8765"}
FAKE_START = time.time()


def fake_cooldowns_global():
    # Beispielwerte: global gesperrte Ereignisse/Befehle (unit game = Spielstunden, real = Sekunden)
    return {
        "events": {"Ambush": {"left": 31.5, "unit": "game", "used": 1, "max": 1},
                   "ShipChunkDrop": {"left": 6.2, "unit": "game", "used": 2, "max": 2},
                   "Rain": {"left": 12.0, "unit": "game", "used": 1, "max": 1},
                   "Disease_Flu": {"left": 80.0, "unit": "game", "used": 1, "max": 1}},
        "eventTypes": {"good": {"left": 4.3, "unit": "game", "used": 10, "max": 10}} if os.environ.get("FAKE_TYPE_LOCK") else {},
        "eventsAll": {"left": 2.4, "unit": "game", "used": 25, "max": 25} if os.environ.get("FAKE_ALL_LOCK") else None,
        "items": {"left": 9.8, "unit": "game", "used": 50, "max": 50} if os.environ.get("FAKE_ITEM_LOCK") else None,
        "commands": {"duel": {"left": 1.2, "unit": "game"}, "forschung": {"left": 15.0, "unit": "game", "used": 3, "max": 3},
                     "raid": {"left": 20.0, "unit": "game", "used": 3, "max": 3}},
    }


def fake_cooldowns_me():
    # nur fuer den angemeldeten Zuschauer: Echtzeit (Sekunden, laeuft in 300 s herunter, dann wieder von vorn) + Spielzeit
    real = 300 - int(time.time() - FAKE_START) % 300
    return {"slots": {"left": 3.0, "unit": "game"}, "lob": {"left": 7.0, "unit": "game"},
            "chitchat": {"left": real, "unit": "real"}, "flirt": {"left": real, "unit": "real"},
            "buy": {"left": min(real, 20), "unit": "real"},
            "forschung": {"left": 5.0, "unit": "game"}, "benutzen": {"left": 1.5, "unit": "game"},
            "wants": {"left": 12.0, "unit": "game"}, "duel": {"left": 20.0, "unit": "game"}}
RB_WAIT = [0]  # Spielstunden bis !forschung wieder geht (Test)
ALLOWED = ["buy", "use", "equip", "wear", "event", "weather", "bal", "mypawn", "join", "leave", "flirt", "chitchat", "wants", "aspirations", "quirks", "isekai", "duel", "vote", "sethair", "setbeard", "dyehair", "setfavoritecolor", "geschenk", "forschung", "slots", "wette", "lob", "nachhilfe", "pate", "chitchat", "deeptalk", "buildrapport", "reassure", "flirt", "insult", "benutzen", "trait", "addtrait", "removetrait", "replacetrait", "settraits"]
ARGS_RE = re.compile(r"^[\w \-.'#@]{0,80}$", re.UNICODE)
LOCK = threading.Lock()
STATE = {"coins": 1234, "karma": 100}
PENDING = {}   # pendingId -> {code, created, token, user}
TOKENS = {}    # token -> user
ACTIONS = {}   # id -> {created, messages}
