"""Schnellprüfung des Projekts - vor jedem Commit ausführen (nur Python-Standardbibliothek).

Start:  python tools/check.py          (prüfen)
        python tools/check.py --fix    (zusätzlich die modulepreload-Liste in index.html neu schreiben)

Prüft: JS-Importe (Datei und Name vorhanden, unbenutzte Importe/Exporte, Ringe), Dateigrößen, JSON-Dateien,
Verweise in index.html, die Datei-Landkarte (docs/landkarte.md) und dass keine fremden Dateien in data/ liegen.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS_ROOT = os.path.join(ROOT, 'assets', 'js')
MAX_LINES = {'.js': 300, '.css': 400}
BIG_OK = {}      # Datei -> erlaubte Zeilen, mit Begründung im Kommentar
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
        n, limit = read(p).count('\n'), BIG_OK.get(rel(p), MAX_LINES[ext])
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
              'commands', 'event-notes', 'choices', 'picks', 'site-config', 'meta'}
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

# ---------- Landkarte ----------
mp = os.path.join(ROOT, *MAP.split('/'))
if os.path.exists(mp):
    text = read(mp)
    listed = set(re.findall(r'`((?:assets|tools)/[\w./-]+\.\w+)`', text))
    here = {rel(p) for f, e in (('assets/js', '.js'), ('assets/css', '.css')) for p in walk(f, e)}
    errors += [f'{MAP}: {x} fehlt in der Liste' for x in sorted(here - listed)]
    errors += [f'{MAP}: {x} gibt es nicht (mehr)' for x in sorted(listed) if not os.path.exists(os.path.join(ROOT, x))]
else:
    errors.append(f'{MAP} fehlt')

for h in hints:
    print('Hinweis:', h)
for e in errors:
    print('FEHLER: ', e)
print(f'{len(mods)} JS-Module, {len(errors)} Fehler, {len(hints)} Hinweise')
sys.exit(1 if errors else 0)
