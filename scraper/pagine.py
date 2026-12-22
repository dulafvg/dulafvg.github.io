"""Dulà: prepara le pagine che si condividono e che trova Google.

Gira da solo dopo la ricerca delle serate (.github/workflows/serate.yml). Legge dal database solo cose pubbliche,
con la chiave già scritta in docs/config.js, e scrive in docs/:
  serate.js            le serate di adesso, così il sito si apre subito
  s/<id>/index.html    una pagina per ogni serata, con la sua anteprima su WhatsApp e Instagram
  capodanno/ ...       una pagina per le notti grandi, quando si avvicinano
  404.html, sitemap.xml
A mano: python scraper/pagine.py
"""
import datetime as dt
import html
import json
import os
import re
import shutil
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from trova_serate import now_local, parse_iso, to_local  # noqa: E402

DOCS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs")
SITE = "https://dulafvg.github.io/"
GIORNI = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"]
MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"]
TIPO = {"clu": "Club", "liv": "Live", "ape": "Aperitivo", "pia": "Festa in piazza"}
# Le stesse notti di D.SPECIAL in docs/js/core.js: giorno, nome, come si dice, indirizzo.
FESTE = [("12-24", "Vigilia di Natale", "la Vigilia", "vigilia"), ("12-25", "Natale", "a Natale", "natale"), ("12-26", "Santo Stefano", "a Santo Stefano", "santo-stefano"),
         ("12-31", "Capodanno", "a Capodanno", "capodanno"), ("01-05", "Befana", "la notte della Befana", "befana"), ("02-14", "San Valentino", "a San Valentino", "san-valentino"),
         ("08-15", "Ferragosto", "a Ferragosto", "ferragosto"), ("10-31", "Halloween", "ad Halloween", "halloween")]
esc = lambda s: html.escape(str(s or ""), quote=True)


def leggi(p):
    with open(os.path.join(DOCS, p), encoding="utf-8") as f:
        return f.read()


def scrivi(p, testo):
    """Scrive solo se cambia qualcosa: meno salvataggi inutili su GitHub."""
    f = os.path.join(DOCS, p)
    if os.path.exists(f) and leggi(p) == testo:
        return 0
    os.makedirs(os.path.dirname(f), exist_ok=True)
    with open(f, "w", encoding="utf-8", newline="\n") as o:
        o.write(testo)
    return 1


def chiedi(path):
    cfg = leggi("config.js")
    url = re.search(r"supabaseUrl:\s*'([^']+)'", cfg).group(1)
    key = re.search(r"supabaseKey:\s*'([^']+)'", cfg).group(1)
    out, off = [], 0
    while True:
        req = urllib.request.Request(f"{url}/rest/v1/{path}&limit=1000&offset={off}", headers={"apikey": key})
        with urllib.request.urlopen(req, timeout=60) as r:
            part = json.loads(r.read().decode("utf-8"))
        out += part
        if len(part) < 1000:
            return out
        off += 1000


def giorno(night, anno=False):
    d = dt.date.fromisoformat(night)
    return f"{GIORNI[d.weekday()]} {d.day} {MESI[d.month - 1]}" + (f" {d.year}" if anno else "")


def ora(e):
    return to_local(parse_iso(e["starts_at"])).strftime("%H:%M") if e["time_confirmed"] else ""


def testa(titolo, desc, url, img, extra="", og=None):
    return (f'<base href="/">\n<title>{esc(titolo)}</title>\n<meta name="description" content="{esc(desc)}">\n<link rel="canonical" href="{esc(url)}">\n'
            f'<meta property="og:type" content="website">\n<meta property="og:url" content="{esc(url)}">\n<meta property="og:title" content="{esc(og or titolo)}">\n'
            f'<meta property="og:description" content="{esc(desc)}">\n<meta property="og:image" content="{SITE}img/{img}">\n{extra}')


def pagina(base, head, corpo):
    base = re.sub(r"<!--testa-->.*?<!--/testa-->", lambda m: head.rstrip("\n"), base, flags=re.S)
    return re.sub(r"<!--corpo-->.*?<!--/corpo-->", lambda m: corpo.rstrip("\n"), base, flags=re.S)


def riga(e, v):
    quando = ora(e) or "Da conf."
    return (f'<a class="ev" href="/s/{e["id"]}/" style="text-decoration:none"><span class="h{"" if ora(e) else " tbd"}">{quando}</span>'
            f'<span><span class="t">{esc(e["title"])}</span><span class="w">{esc(v["name"])}, {esc(v["town"])}</span></span><span class="r"></span></a>')


def pagina_serata(base, e, v, altre):
    h, g, url = ora(e), giorno(e["night"]), f"{SITE}s/{e['id']}/"
    quando = g + (f" alle {h}" if h else "")
    desc = f"{quando.capitalize()}, {v['name']}, {v['town']}." + (f" {e['price']}." if e["price"] else "") + " Guarda i dettagli e chi ci va su Dulà."
    ld = {"@context": "https://schema.org", "@type": "Event", "name": e["title"], "startDate": to_local(parse_iso(e["starts_at"])).isoformat() if h else e["night"],
          "eventStatus": "https://schema.org/" + ("EventCancelled" if e["cancelled"] else "EventScheduled"), "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
          "image": f"{SITE}img/og-{e['kind']}.jpg", "description": desc, "url": url,
          "location": {"@type": "Place", "name": v["name"], "address": {"@type": "PostalAddress", "streetAddress": v["address"] or "", "addressLocality": v["town"], "addressRegion": "Friuli Venezia Giulia" if v["prov"] in ("UD", "PN", "GO", "TS") else "Veneto", "addressCountry": "IT"},
                       "geo": {"@type": "GeoCoordinates", "latitude": v["lat"], "longitude": v["lon"]}}}
    script = '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace("<", "\\u003c") + "</script>\n"
    head = testa(f"{e['title']}, {v['town']}, {g} | Dulà", desc, url, f"og-{e['kind']}.jpg", script, og=f"{e['title']}, {g}")
    corpo = (f'<div class="page"><p class="mu" style="margin:0 0 6px">{esc(quando.capitalize())}</p><h1 class="x" style="font-size:clamp(30px,8vw,46px)">{esc(e["title"])}</h1>'
             f'<p class="mu" style="margin:10px 0 14px">{esc(v["name"])}, {esc(", ".join(x for x in (v["address"], v["town"]) if x))}</p>'
             f'<div class="tags"><span class="tag">{TIPO.get(e["kind"], "Club")}</span>' + (f'<span class="tag">{esc(e["price"])}</span>' if e["price"] else "") + (f'<span class="tag">{e["min_age"]}+</span>' if e["min_age"] else "") + "</div>"
             f'<p style="margin-top:20px"><a class="btn" href="/#/e/{e["id"]}">Ci vado</a></p>'
             + (f'<section class="sec"><h2 class="x" style="font-size:24px">Altre serate {esc(g)}</h2><div class="list">{"".join(altre)}</div></section>' if altre else "") + "</div>")
    return pagina(base, head, corpo)


def pagina_festa(base, nome, frase, slug, night, evs, V):
    anno = str(int(night[:4]) + (night[5:] == "12-31"))  # la notte del 31 dicembre 2026 per tutti è il Capodanno 2027
    n, url = len(evs), f"{SITE}{slug}/"
    paesi = []
    for e in evs:
        t = V[e["venue_id"]]["town"]
        if t not in paesi:
            paesi.append(t)
    grandi = [t for t in ("Udine", "Trieste", "Pordenone", "Gorizia", "Lignano Sabbiadoro", "Grado") if t in paesi][:4] or paesi[:4]
    desc = f"{n} serate per {nome} {anno} in Friuli Venezia Giulia: discoteche, cene, live e feste in piazza a {', '.join(grandi)} e dintorni."
    head = testa(f"{nome} {anno} in Friuli Venezia Giulia: {n} serate | Dulà", desc, url, "og.jpg", og=f"Dove si va {frase}? {n} serate in FVG")
    corpo = (f'<div class="page"><h1 class="x" style="font-size:clamp(34px,8.5vw,50px)">Dove si va {esc(frase)}?</h1><p class="mu lead-g">{esc(desc)}</p>'
             f'<div class="list">{"".join(riga(e, V[e["venue_id"]]) for e in evs)}</div></div>')
    return pagina(base, head, corpo)


def main():
    oggi = now_local().date()
    da = (oggi - dt.timedelta(days=2)).isoformat()
    V = {v["id"]: v for v in chiedi("venues?select=id,name,town,prov,lat,lon,kind,to_verify,address&order=id")}
    E = [e for e in chiedi(f"events?select=id,venue_id,title,night,starts_at,ends_at,time_confirmed,genres,kind,min_age,price,note,cancelled&night=gte.{da}&order=starts_at,id") if e["venue_id"] in V]
    if len(E) < 5:
        sys.exit(f"Solo {len(E)} serate dal database: non tocco le pagine")

    usati = sorted({e["venue_id"] for e in E} | {k for k in V})
    snap = {"venues": {k: [V[k]["name"], V[k]["town"], V[k]["prov"], V[k]["lat"], V[k]["lon"], V[k]["kind"], int(bool(V[k]["to_verify"])), V[k]["address"] or ""] for k in usati},
            "events": [[e["id"], e["venue_id"], e["title"], e["night"], e["starts_at"], e["ends_at"], int(bool(e["time_confirmed"])), " ".join(e["genres"] or []), e["kind"], e["min_age"] or 0, e["price"] or "", e["note"] or "", int(bool(e["cancelled"]))] for e in E]}
    cambi = scrivi("serate.js", "/* Scritto da scraper/pagine.py: non modificarlo a mano. */\nwindow.DULA_SERATE = " + json.dumps(snap, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c") + ";\n")

    base = leggi("index.html")
    if "<!--testa-->" not in base or "<!--corpo-->" not in base:
        sys.exit("In docs/index.html mancano i segni <!--testa--> e <!--corpo-->")
    per_notte, urls = {}, [SITE]
    for e in E:
        if not e["cancelled"]:
            per_notte.setdefault(e["night"], []).append(e)
    vive = set()
    for e in E:
        if not re.fullmatch(r"[\w-]+", e["id"]):
            continue
        v = V[e["venue_id"]]
        altre = sorted((x for x in per_notte.get(e["night"], []) if x["id"] != e["id"]), key=lambda x: (V[x["venue_id"]]["prov"] != v["prov"], x["starts_at"], x["id"]))[:6]
        cambi += scrivi(f"s/{e['id']}/index.html", pagina_serata(base, e, v, [riga(x, V[x["venue_id"]]) for x in altre]))
        vive.add(e["id"])
        if not e["cancelled"] and e["night"] >= oggi.isoformat():
            urls.append(f"{SITE}s/{e['id']}/")
    # Le pagine delle serate passate se ne vanno: chi le apre trova 404.html, cioè il sito con le prossime.
    cart = os.path.join(DOCS, "s")
    for d in os.listdir(cart):
        if d not in vive and re.fullmatch(r"[\w-]+", d):
            shutil.rmtree(os.path.join(cart, d))
            cambi += 1

    for md, nome, frase, slug in FESTE:
        y = oggi.year if f"{oggi.year}-{md}" >= oggi.isoformat() else oggi.year + 1
        night = f"{y}-{md}"
        evs = per_notte.get(night, [])
        if len(evs) >= 5 and (dt.date.fromisoformat(night) - oggi).days <= 60:
            cambi += scrivi(f"{slug}/index.html", pagina_festa(base, nome, frase, slug, night, evs, V))
            urls.append(f"{SITE}{slug}/")
        elif os.path.exists(os.path.join(DOCS, slug, "index.html")):
            # Il link resta buono anche quando la festa è passata.
            corpo = re.search(r"<!--corpo-->(.*?)<!--/corpo-->", base, re.S).group(1)
            cambi += scrivi(f"{slug}/index.html", pagina(base, testa(f"{nome} in Friuli Venezia Giulia | Dulà", f"Le serate per {nome} in Friuli Venezia Giulia arrivano qui.", f"{SITE}{slug}/", "og.jpg"), corpo))

    corpo = re.search(r"<!--corpo-->(.*?)<!--/corpo-->", base, re.S).group(1)
    cambi += scrivi("404.html", pagina(base, testa("Dulà, le serate del Friuli Venezia Giulia", "Tutte le serate del Friuli Venezia Giulia in un posto.", SITE, "og.jpg", '<meta name="robots" content="noindex">\n'), corpo))
    cambi += scrivi("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"<url><loc>{esc(u)}</loc></url>\n" for u in urls) + "</urlset>\n")
    cambi += scrivi(".nojekyll", "")
    print(f"Pagine pronte: {len(vive)} serate, {len(urls)} indirizzi nella mappa del sito, {cambi} file cambiati")


if __name__ == "__main__":
    main()
