#!/usr/bin/env python3
# Baut aus dem Online-Paket die neutrale Fassung ohne persönlichen Namen:
# neutrales Startbild, neutrale Fußzeile, Profilname „Standard“, kein Link zum GitHub-Konto (auch nicht im English Club und in Harbour Street).
# Aufruf: python3 -I tools/ohne_namen.py <Ordner mit index.html, sw.js, …> <Zielordner>
# Läuft auf GitHub nach jeder geprüften Änderung (Job „Pakete zum Herunterladen“).
import base64, os, re, shutil, sys

if len(sys.argv) != 3:
    sys.exit("Aufruf: python3 -I tools/ohne_namen.py <Quellordner> <Zielordner>")
SRC, OUT = sys.argv[1], sys.argv[2]
FILES = ["index.html", "sw.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png"]
with open(os.path.join(SRC, "index.html"), encoding="utf-8") as f:
    s = f.read()

def rep(a, b, n=1):
    global s
    if s.count(a) != n:
        sys.exit("Stelle %dx statt %dx gefunden: %r" % (s.count(a), n, a[:80]))
    s = s.replace(a, b)

SVG = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="1536" height="1536">
<defs><radialGradient id="bg" cx="50%" cy="48%" r="70%"><stop offset="0" stop-color="#1b3340"/><stop offset="1" stop-color="#0b1826"/></radialGradient>
<linearGradient id="gold" x1="0" x2="1"><stop offset="0" stop-color="#f6d77a"/><stop offset="1" stop-color="#d9a52b"/></linearGradient>
<linearGradient id="teal" x1="0" x2="1"><stop offset="0" stop-color="#49c0f8"/><stop offset="1" stop-color="#58cc02"/></linearGradient></defs>
<rect width="600" height="600" fill="url(#bg)"/>
<circle cx="300" cy="300" r="250" fill="none" stroke="url(#gold)" stroke-width="3" opacity=".75"/>
<circle cx="300" cy="300" r="233" fill="none" stroke="url(#teal)" stroke-width="2" opacity=".55"/>
<g transform="translate(300 215)">
<path d="M-115 -52 Q-58 -76 0 -48 L0 72 Q-58 43 -115 67 Z" fill="#f4f7f9" stroke="url(#teal)" stroke-width="5" stroke-linejoin="round"/>
<path d="M115 -52 Q58 -76 0 -48 L0 72 Q58 43 115 67 Z" fill="#e6edf1" stroke="url(#teal)" stroke-width="5" stroke-linejoin="round"/>
<text x="-57" y="20" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="44" fill="#1b3340">DE</text>
<text x="57" y="20" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="44" fill="#46a302">EN</text>
</g>
<text x="300" y="350" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="38" letter-spacing="1.5" fill="url(#gold)">VOKABELTRAINER</text>
<text x="300" y="390" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="22" letter-spacing="3" fill="#49c0f8">ENGLISCH · A1–C2</text>
<text x="300" y="424" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="16" letter-spacing="2" fill="#9bb0ba">LERNEN · ÜBEN · UNI-START</text>
</svg>'''
uri = "data:image/svg+xml;base64," + base64.b64encode(SVG.encode("utf-8")).decode()
m = re.search(r'<button type="button" id="splash"><img alt="Murat Demircan – Vokabeltrainer Pro" src="data:image/webp;base64,[^"]+"', s)
if not m or len(re.findall(r'id="splash"><img alt="Murat Demircan', s)) != 1:
    sys.exit("Startbild nicht eindeutig gefunden")
s = s[:m.start()] + '<button type="button" id="splash"><img alt="VokabelTrainer – Englisch A1–C2" src="' + uri + '"' + s[m.end():]
rep("      MD · Murat Demircan\n", "      VokabelTrainer · Englisch A1–C2\n")
rep("let activeProfile='Murat',primaryProfile='Murat';", "let activeProfile='Standard',primaryProfile='Standard';")
rep("primaryProfile=localStorage.getItem('english.primaryProfile')||'Murat';", "primaryProfile=localStorage.getItem('english.primaryProfile')||'Standard';")
rep('const VT_ISSUE_URL = "https://github.com/muri61m/vokabeltrainer/issues/new";', 'const VT_ISSUE_URL = "";')
for bad in ("Demircan", "MD · ", "muri61m"):
    if bad in s:
        sys.exit("Noch vorhanden: " + bad)

os.makedirs(OUT, exist_ok=True)
for f in FILES:
    if f != "index.html":
        shutil.copyfile(os.path.join(SRC, f), os.path.join(OUT, f))
for d in ("gelb", "hafen", "auswahl"):
    shutil.copytree(os.path.join(SRC, d), os.path.join(OUT, d), dirs_exist_ok=True)
with open(os.path.join(OUT, "index.html"), "w", encoding="utf-8") as f:
    f.write(s)
# English Club: Meldungen bleiben auf dem Gerät, kein Link zum GitHub-Konto
CLUB = os.path.join(OUT, "gelb", "index.html")
with open(CLUB, encoding="utf-8") as f:
    s = f.read()
rep("const MELDE_URL='https://github.com/muri61m/vokabeltrainer/issues/new'", "const MELDE_URL=''")
for bad in ("Demircan", "muri61m"):
    if bad in s:
        sys.exit("Noch im English Club vorhanden: " + bad)
with open(CLUB, "w", encoding="utf-8") as f:
    f.write(s)
# Harbour Street: ebenso
HAFEN = os.path.join(OUT, "hafen", "index.html")
with open(HAFEN, encoding="utf-8") as f:
    s = f.read()
rep('MELDE_URL = "https://github.com/muri61m/vokabeltrainer/issues/new"', 'MELDE_URL = ""')
for bad in ("Demircan", "muri61m"):
    if bad in s:
        sys.exit("Noch in Harbour Street vorhanden: " + bad)
with open(HAFEN, "w", encoding="utf-8") as f:
    f.write(s)
print("ohne Namen:", os.path.join(OUT, "index.html"), len(s.encode("utf-8")), "Bytes")
