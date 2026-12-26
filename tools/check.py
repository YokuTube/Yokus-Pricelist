"""Schnellprüfung des Projekts - vor jedem Commit ausführen (nur Python-Standardbibliothek).

Start:  python tools/check.py          (prüfen)
        python tools/check.py --fix    (zusätzlich docs/landkarte.md und die modulepreload-Liste in index.html neu schreiben)

Prüft: JS-Importe (Datei und Name vorhanden, unbenutzte Importe/Exporte, Ringe), Dateigrößen, JSON-Dateien,
Verweise in index.html, docs/landkarte.md und dass keine fremden Dateien in data/ liegen.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS_ROOT = os.path.join(ROOT, 'assets', 'js')
MAX_LINES = {'.js': 300, '.css': 400}     # größer: nach Thema aufteilen
MAP = 'docs/landkarte.md'
errors, hints = [], []


def rel(p):
    return os.path.relpath(p, ROOT).replace(os.sep, '/')


def read(p):
    with open(p, encoding='utf-8-sig') as f:
        return f.read()


def walk(folder, ext):
    for d, _, files in os.walk(os.path.join(ROOT, folder)):
        for n in sorted(files):
            if n.endswith(ext):
                yield os.path.join(d, n)


# ---------- JavaScript-Module ----------
IMPORT = re.compile(r"^import\s+(?:(\*\s+as\s+\w+)|\{([^}]*)\})\s+from\s+'([^']+)';", re.M)
REEXPORT = re.compile(r"^export\s+\{([^}]*)\}\s+from\s+'([^']+)';", re.M)
EXPORT = re.compile(r'^export\s+(?:async\s+)?(?:function|const|let|class)\s+(\w+)(.*)$', re.M)


def strip_comments(s):
    return re.sub(r'(?m)^\s*//.*$|(?<=[;,{}()\s])//[^\n\'"`]*$', '', re.sub(r'/\*.*?\*/', '', s, flags=re.S))


def exports_of(src):
    out = set()
    for name, rest in EXPORT.findall(src):
        out.add(name)
        if rest.lstrip().startswith('='):   # export const a = 1, b = 2;
            out.update(re.findall(r',\s*(\w+)\s*=(?!=|>)', re.sub(r'\([^()]*\)|\{[^{}]*\}|\[[^\[\]]*\]', '', rest)))
    for names, _ in REEXPORT.findall(src):
        out.update(x.strip() for x in names.split(',') if x.strip())
    return out


mods = {p: read(p) for p in walk('assets/js', '.js')}
exps = {p: exports_of(s) for p, s in mods.items()}
deps, used = {}, {p: set() for p in mods}
for p, src in mods.items():
    deps[p] = []
    code = strip_comments(src)
    body = IMPORT.sub('', code)
    again = [('', names, target) for names, target in REEXPORT.findall(src)]
    body = REEXPORT.sub('', body)
    for star, names, target in IMPORT.findall(src) + again:
        t = os.path.normpath(os.path.join(os.path.dirname(p), target))
        if t not in mods:
            errors.append(f'{rel(p)}: Import nicht gefunden: {target}')
            continue
        deps[p].append(t)
        if star:
            ns = star.split()[-1]
            members = set(re.findall(r'\b' + ns + r'\.(\w+)', body))
            for m in sorted(members - exps[t]):
                errors.append(f'{rel(p)}: {ns}.{m} gibt es in {rel(t)} nicht')
            used[t] |= members
            if not members:
                errors.append(f'{rel(p)}: Import "{ns}" wird nicht benutzt')
        for part in filter(None, (x.strip() for x in names.split(','))):
            name, _, alias = part.partition(' as ')
            if name not in exps[t]:
                errors.append(f'{rel(p)}: {name} wird von {rel(t)} nicht exportiert')
            used[t].add(name)
            if (star, names, target) not in again and not re.search(r'(?<![\w.])' + re.escape(alias or name) + r'\b', body):
                errors.append(f'{rel(p)}: Import "{alias or name}" wird nicht benutzt')
for p in mods:
    for n in sorted(exps[p] - used[p]):
        hints.append(f'{rel(p)}: Export "{n}" nutzt keine andere Datei')
    code = strip_comments(mods[p])
    for n in re.findall(r'^(?:async\s+)?(?:function|const|let)\s+(\w+)', code, re.M):
        if len(re.findall(r'(?<![\w$])' + re.escape(n) + r'(?![\w$])', code)) < 2:
            errors.append(f'{rel(p)}: "{n}" wird nirgends benutzt')


def find_cycle(p, stack, done):
    if p in stack:
        errors.append('Import-Ring: ' + ' -> '.join(rel(x) for x in stack[stack.index(p):] + [p]))
        return
    if p in done:
        return
    for t in deps[p]:
        find_cycle(t, stack + [p], done)
    done.add(p)


done = set()
for p in mods:
    find_cycle(p, [], done)
main = os.path.join(JS_ROOT, 'main.js')
reach, todo = set(), [main]
while todo:
    p = todo.pop()
    if p not in reach:
        reach.add(p)
        todo += deps[p]
html = read(os.path.join(ROOT, 'index.html'))
errors += [f'{rel(p)}: wird von main.js aus nicht geladen' for p in mods if p not in reach and f'src="{rel(p)}"' not in html]

# ---------- Größe ----------
for folder, ext in (('assets/js', '.js'), ('assets/css', '.css')):
    for p in walk(folder, ext):
        n, limit = read(p).count('\n'), MAX_LINES[ext]
        if n > limit:
            errors.append(f'{rel(p)}: {n} Zeilen (höchstens {limit}) - nach Thema aufteilen')

# ---------- index.html ----------
linked = re.findall(r'(?:href|src)="(assets/[^"]+)"', html)
errors += [f'index.html: {x} fehlt' for x in linked if not os.path.exists(os.path.join(ROOT, x))]
# Alle Module gleich zu Beginn anfordern (sonst findet der Browser sie erst Ebene für Ebene)
BLOCK = re.compile(r'(  <!-- modulepreload[^\n]*-->\n)((?:  <link rel="modulepreload"[^\n]*\n)*)')
want = ''.join(f'  <link rel="modulepreload" href="{x}">\n' for x in sorted(rel(p) for p in reach if p != main))
found = BLOCK.search(html)
if not found:
    errors.append('index.html: Block "modulepreload" fehlt')
elif found.group(2) != want:
    if '--fix' in sys.argv:
        with open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(html[:found.start(2)] + want + html[found.end(2):])
        print('index.html: modulepreload-Liste aktualisiert')
    else:
        errors.append('index.html: modulepreload-Liste ist veraltet - python tools/check.py --fix')
errors += [f'{rel(p)}: in index.html nicht eingebunden' for p in walk('assets/css', '.css') if rel(p) not in linked]

# ---------- Daten ----------
DATA_FILES = {'StoreItems', 'Incidents', 'Traits', 'RaceSettings', 'Weather', 'ActiveMods', 'CommandSettings', 'RICSExtras_Labels',
              'commands', 'event-notes', 'choices', 'picks', 'site-config', 'meta', 'store', 'changes'}
for n in sorted(os.listdir(os.path.join(ROOT, 'data'))):
    p = os.path.join(ROOT, 'data', n)
    if n == 'icons':
        continue
    if os.path.splitext(n) != (os.path.splitext(n)[0], '.json') or n[:-5] not in DATA_FILES:
        errors.append(f'data/{n}: gehört hier nicht hin (nur die bekannten Dateien veröffentlichen, nie Zuschauerdaten)')
        continue
    try:
        json.loads(read(p))
    except ValueError as e:
        errors.append(f'data/{n}: kein gültiges JSON ({e})')

# Kleine Store-Datei muss zu den großen passen (sonst lädt die Seite wieder alles)
data = {}
for n in ('store', 'StoreItems', 'meta', 'RICSExtras_Labels'):
    try:
        data[n] = json.loads(read(os.path.join(ROOT, 'data', n + '.json')))
    except (OSError, ValueError):
        data[n] = None
if all(data.values()):
    big, small = data['StoreItems'].get('items', data['StoreItems']), data['store']['items']
    sold = {k: v for k, v in big.items() if v.get('modactive') is True and v.get('BasePrice', 0) > 0
            and (v.get('Enabled') is not False or v.get('IsUsable') or v.get('IsEquippable') or v.get('IsWearable'))}
    names = data['RICSExtras_Labels'].get('items', {})
    if data['store']['stamp'] != data['meta']['updatedAt'] or sold != small or any(names.get(k) != data['store']['labels']['items'].get(k) for k in sold):
        errors.append('data/store.json passt nicht zu StoreItems.json - tools/build-store.ps1 ausführen (PowerShell)')
else:
    errors.append('data/store.json fehlt - tools/build-store.ps1 ausführen (PowerShell)')

# ---------- Landkarte: eine Zeile je Datei, erzeugt aus der ersten Zeile der Datei ----------
FOLDERS = [
    ('assets/js', 'Start und seitenweite Teile'),
    ('assets/js/core', 'Helfer ohne Fachwissen – kennen weder Preisliste noch Live-Mod'),
    ('assets/js/ui', 'Bausteine, die Preisliste und Live-Teil gemeinsam nutzen'),
    ('assets/js/shop', 'Preisliste: je Reiter eine Datei'),
    ('assets/js/live', 'Live-Teil: Verbindung und alles, was auf jedem Reiter läuft'),
    ('assets/js/live/views', 'Live-Teil: je Reiter eine Datei'),
    ('assets/js/live/game', 'Live-Teil: Abschnitte des Reiters „Spiel“'),
    ('assets/js/live/bingo', 'Live-Teil: Kolonie-Bingo (Felder und Ablauf)'),
    ('assets/js/live/character', 'Live-Teil: Charakter-Ansicht, je Bereich eine Datei (Schnittstelle: Kopf von view.js)'),
    ('assets/js/map', 'Reiter „Karte“'),
    ('assets/js/stream', 'Twitch-Stream und -Chat auf der Seite'),
    ('assets/css', 'Aussehen, Reihenfolge wie in index.html (später gewinnt)'),
    ('tools', 'Werkzeuge für den eigenen Rechner'),
    ('tools/fake', 'Testdaten des Testservers live-fake.py'),
]


def first_line(p):
    for line in read(p).splitlines():
        text = re.sub(r'^\s*(//|/\*|"""|<#|@echo off|rem|#)|\*/\s*$|"""\s*$', '', line, flags=re.I).strip()
        if text:
            return text
    return ''


out = ['# Landkarte: welche Datei wofür?', '',
       '> Erzeugt mit `python tools/check.py --fix` aus der ersten Zeile jeder Datei – nicht von Hand ändern, sondern dort.', '']
for folder, title in FOLDERS:
    out += [f'## `{folder}/` – {title}', '']
    names = [n for n in sorted(os.listdir(os.path.join(ROOT, folder))) if os.path.splitext(n)[1] in ('.js', '.css', '.py', '.mjs', '.ps1', '.bat') and n != '__init__.py']
    if folder == 'assets/css':
        names = [os.path.basename(x) for x in linked if x.endswith('.css')]
    for n in names:
        text = first_line(os.path.join(ROOT, folder, n))
        if len(text) < 15:
            errors.append(f'{folder}/{n}: erste Zeile muss kurz sagen, wofür die Datei da ist')
        out.append(f'- `{n}` – {text}')
    out.append('')
here = {os.path.dirname(rel(p)) for f, e in (('assets/js', '.js'), ('assets/css', '.css')) for p in walk(f, e)}
errors += [f'{x}/: Ordner fehlt in FOLDERS (tools/check.py)' for x in sorted(here - {f for f, _ in FOLDERS})]
text, target = '\n'.join(out).rstrip() + '\n', os.path.join(ROOT, *MAP.split('/'))
if not os.path.exists(target) or read(target) != text:
    if '--fix' in sys.argv:
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, 'w', encoding='utf-8', newline='\n') as f:
            f.write(text)
        print(f'{MAP}: neu geschrieben')
    else:
        errors.append(f'{MAP} ist veraltet - python tools/check.py --fix')

for h in hints:
    print('Hinweis:', h)
for e in errors:
    print('FEHLER: ', e)
print(f'{len(mods)} JS-Module, {len(errors)} Fehler, {len(hints)} Hinweise')
sys.exit(1 if errors else 0)
