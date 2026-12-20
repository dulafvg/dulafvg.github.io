#!/usr/bin/env python3
"""Dulà: cerca le serate del Friuli Venezia Giulia e le mette nel database.

Gira da solo su GitHub Actions due volte al giorno, gratis. Usa solo Python standard.
Fonti:
  1. zonafvg.it/eventi (pagine pubbliche, permesse dal robots.txt del sito)
  2. i siti elencati in scraper/fonti.txt che pubblicano le serate in formato schema.org (JSON-LD)
Prova senza database:  python scraper/trova_serate.py --prova
"""
import concurrent.futures as cf
import datetime as dt
import hashlib
import json
import math
import os
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
import urllib.robotparser

UA = "Mozilla/5.0 (compatible; DulaBot/1.0; serate in Friuli Venezia Giulia)"
SB = os.environ.get("SUPABASE_URL", "").rstrip("/")
KEY = os.environ.get("SUPABASE_SERVICE_KEY", "")
DRY = "--prova" in sys.argv or not (SB and KEY)
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ZONA = "https://zonafvg.it"
ERR = []


def log(*a):
    print(*a, flush=True)


# ---------------------------------------------------------------- rete
_robots = {}


def allowed(url):
    p = urllib.parse.urlparse(url)
    base = f"{p.scheme}://{p.netloc}"
    if base not in _robots:
        rp = urllib.robotparser.RobotFileParser()
        try:
            req = urllib.request.Request(base + "/robots.txt", headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=20) as r:
                rp.parse(r.read().decode("utf-8", "replace").splitlines())
        except Exception:
            rp = None
        _robots[base] = rp
    rp = _robots[base]
    return True if rp is None else rp.can_fetch(UA, url)


def get(url, tries=3):
    if not allowed(url):
        raise RuntimeError("robots.txt non permette " + url)
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "it-IT,it;q=0.9"})
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:
            last = e
            time.sleep(1.5 * (i + 1))
    raise last


def rest(method, path, body=None, prefer=None):
    h = {"apikey": KEY, "Authorization": "Bearer " + KEY, "Content-Type": "application/json"}
    if prefer:
        h["Prefer"] = prefer
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(SB + "/rest/v1/" + path, data=data, method=method, headers=h)
    with urllib.request.urlopen(req, timeout=60) as r:
        t = r.read().decode("utf-8")
        return json.loads(t) if t.strip() else None


def get_all(path):
    out, off = [], 0
    while True:
        part = rest("GET", f"{path}&limit=1000&offset={off}") or []
        out += part
        if len(part) < 1000:
            return out
        off += 1000


# ---------------------------------------------------------------- ore italiane (senza librerie esterne)
def _last_sunday(y, m):
    d = (dt.date(y, m + 1, 1) if m < 12 else dt.date(y + 1, 1, 1)) - dt.timedelta(days=1)
    while d.weekday() != 6:
        d -= dt.timedelta(days=1)
    return d


def rome_offset(local):
    a = dt.datetime.combine(_last_sunday(local.year, 3), dt.time(2))
    b = dt.datetime.combine(_last_sunday(local.year, 10), dt.time(3))
    return 2 if a <= local < b else 1


def iso(local):
    return local.strftime("%Y-%m-%dT%H:%M:00") + "+0%d:00" % rome_offset(local)


def to_local(aware):
    u = aware.astimezone(dt.timezone.utc).replace(tzinfo=None)
    return u + dt.timedelta(hours=rome_offset(u + dt.timedelta(hours=1)))


def parse_iso(s):
    if not s:
        return None
    try:
        d = dt.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except ValueError:
        return None
    return d if d.tzinfo else d.replace(tzinfo=dt.timezone(dt.timedelta(hours=rome_offset(d))))


def now_local():
    return to_local(dt.datetime.now(dt.timezone.utc))


# ---------------------------------------------------------------- testo e luoghi
def norm(s):
    s = unicodedata.normalize("NFD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]", "", s)


def km(a, b, c, d):
    r = math.pi / 180
    x = math.sin((c - a) * r / 2) ** 2 + math.cos(a * r) * math.cos(c * r) * math.sin((d - b) * r / 2) ** 2
    return 12742 * math.asin(math.sqrt(x))


EMOJI = re.compile(r"[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u200D]")


def clean_title(t):
    t = EMOJI.sub("", str(t or "")).replace("\ufffd", "").strip()
    t = re.sub(r"^\W*(annullat[oa]|cancellat[oa])\W*", "", t, flags=re.I)
    t = re.sub(r"\s*\(?\b(annullat[oa]|cancellat[oa])\b\)?\s*[:\-–]?\s*", " ", t, flags=re.I).strip(" -–:|")
    t = t.replace(" | ", ", ").replace(" – ", ", ").replace(" - ", ", ")
    return re.sub(r"\s{2,}", " ", t)[:140]


CAPOLUOGHI = {"Udine": (46.0637, 13.2358), "Pordenone": (45.9564, 12.6615), "Gorizia": (45.9419, 13.6216), "Trieste": (45.6495, 13.7768)}
STREET = re.compile(r"^(via|viale|v\.le|piazza|piazzale|p\.zza|largo|borgo|borgata|strada|localit|frazione|corso|vicolo|riva|molo|foro|contrada|salita|lungomare|passeggiata)\b", re.I)
NOT_PLACE = re.compile(r"\b(dj|set|live|edition|party|christmas|xmas|natale|capodanno|special|guest|tour|vol|night|festival|feat|season|vigilia)\b|\d{4}", re.I)


def town_from(addr, lat, lon):
    """Il comune, da un indirizzo scritto in modi diversi."""
    a = addr or ""
    m = re.search(r"\b3\d{4}\s+([^,]+?)(?:\s+(?:provincia|citt|\()|,|$)", a)
    if m and not re.match(r"^(italia|italy)$", m.group(1).strip(), re.I):
        t = m.group(1).strip()
        return re.sub(r"\s+(udine|pordenone|gorizia|trieste|ud|pn|go|ts)$", "", t, flags=re.I) or t
    parts = [p.strip() for p in a.split(",") if p.strip()]
    for i, p in enumerate(parts):
        if re.match(r"friuli", p, re.I):
            c = [x.split("/")[0].strip() for x in parts[:i]]
            if c:
                prov = c[-1]
                if prov in CAPOLUOGHI and lat is not None and km(lat, lon, *CAPOLUOGHI[prov]) < 7:
                    return prov
                for x in reversed(c[:-1]):
                    if not STREET.match(x) and not re.search(r"\d", x) and "-" not in x:
                        return x
                return prov
    for p in parts:
        q = re.split(r"\s+provincia\b", p, flags=re.I)[0].strip()
        if q and not STREET.match(q) and not re.search(r"\d", q) and not re.match(r"^(italia|italy)$", q, re.I):
            return q
    if lat is not None:
        name, pos = min(CAPOLUOGHI.items(), key=lambda kv: km(lat, lon, *kv[1]))
        if km(lat, lon, *pos) < 12:
            return name
    return ""


def place_from_title(title):
    """'Capodanno al Puerto Escondido con DJ X' -> 'Puerto Escondido'; 'Aperitivo, Dai Fioi' -> 'Dai Fioi'."""
    parts = [re.sub(r"\s+(con|w/|feat\.?|ft\.?)\s+.*$", "", p.strip(), flags=re.I) for p in title.split(",") if p.strip()]
    for p in reversed(parts):
        m = re.search(r"(?:\b(?i:al|alla|allo|ai|agli|dal|dalla|dallo|da|presso)\s+|\b(?i:all|dall)['’])((?:[a-z]+\s)?[A-Z0-9].{0,40})$", p)
        if m and not NOT_PLACE.search(m.group(1)):
            n = m.group(1).strip()
            return n[0].upper() + n[1:]
    if len(parts) == 2:
        p = parts[1]
        if re.match(r"^[A-Z0-9]", p) and len(p.split()) <= 4 and not NOT_PLACE.search(p):
            return p
    return ""


def place_from_address(addr):
    for p in (addr or "").split(","):
        p = p.strip()
        if STREET.match(p):
            return re.sub(r"\s+\d+\w?$", "", p)
    return ""


ALLOW = ("palmariva",)  # locali appena fuori regione dove va chi vive in FVG
PROVS = {"udine": "UD", "pordenone": "PN", "gorizia": "GO", "trieste": "TS"}


def prov_of(zone, text, cap):
    if zone in PROVS:
        return PROVS[zone]
    m = re.search(r"\b(udine|pordenone|gorizia|trieste)\b", text or "", re.I)
    if m:
        return PROVS[m.group(1).lower()]
    if cap:
        n = int(cap)
        if 33070 <= n <= 33099 or n == 33170:
            return "PN"
        if 33000 <= n <= 33199:
            return "UD"
        if 34070 <= n <= 34079 or n == 34170:
            return "GO"
        if 34000 <= n <= 34199:
            return "TS"
    return "VE"


def in_fvg(name, zone, text):
    if any(a in norm(name) for a in ALLOW):
        return True
    m = re.search(r"\b(\d{5})\b", text or "")
    if m:
        return m.group(1)[:2] in ("33", "34")
    if zone in PROVS:
        return True
    return bool(re.search(r"\b(provincia di )?(udine|pordenone|gorizia|trieste)\b", text or "", re.I))


# ---------------------------------------------------------------- generi e prezzi (stessi codici del sito)
GMAP = {"reggaeton": "reg", "latin": "lat", "latino": "lat", "hip-hop": "hip", "trap": "hip", "techno": "tek", "hard-techno": "tek",
        "commercial": "com", "commerciale": "com", "dance": "com", "pop": "com", "house": "hou", "tech-house": "hou", "afro": "afr",
        "disco": "rev", "revival": "rev", "drum-and-bass": "und", "underground": "und"}
MUSIC = ("reg", "lat", "hip", "tek", "com", "hou", "afr", "rev", "und")


def genres(atm, gs):
    atm = atm or []
    out = []
    live = "live" in atm
    for g in gs or []:
        c = GMAP.get(str(g).lower())
        if c and not (live and c == "com") and c not in out:
            out.append(c)
    if "underground" in atm and "und" not in out:
        out.append("und")
    if live:
        out.append("liv")
    if "aperitivo" in atm:
        out.append("ape")
    if ("aperto" in atm or "sagra" in atm) and "pia" not in out:
        if "liv" in out or "ape" in out:
            out.insert(0, "pia")
        else:
            out.append("pia")
    if "club" in atm and not any(x in out for x in MUSIC + ("liv", "ape", "pia")):
        out.append("clu")
    return out or ["com"]


def kind_of(g):
    return "liv" if "liv" in g else "ape" if "ape" in g else "pia" if "pia" in g else "clu"


def money(v):
    v = float(v)
    return "gratis" if v == 0 else (f"{int(v)} €" if v == int(v) else f"{v:.2f} €".replace(".", ","))


def price_of(e):
    tiers = e.get("price_tiers") or []
    if tiers:
        s = ", ".join(f"{str(t.get('label') or '').strip()} {money(t['price'])}".strip() for t in tiers if t.get("price") is not None)
        return (s[0].upper() + s[1:]) if s else ""
    if e.get("price") is not None:
        return "Gratis" if float(e["price"]) == 0 else money(e["price"])
    return ""


DEFAULT_START = {"clu": "23:00", "liv": "21:00", "ape": "18:30", "pia": "19:00"}


def times(date_s, start_s, tbd, ends_s, kind):
    d0 = dt.date.fromisoformat(date_s[:10])
    t = (start_s or "")[:5]
    tbd = bool(tbd) or not re.match(r"^\d\d:\d\d$", t)
    if tbd:
        t = DEFAULT_START[kind]
    hh, mm = int(t[:2]), int(t[3:5])
    end_aw = parse_iso(ends_s)
    end_l = to_local(end_aw) if end_aw else None
    sd = d0
    if hh < 6 and end_l and (end_l.date() - d0).days >= 1:
        sd = d0 + dt.timedelta(days=1)
    start = dt.datetime.combine(sd, dt.time(hh, mm))
    end = end_l
    if not end or end <= start:
        end = start + dt.timedelta(hours=5 if kind == "clu" else 3)
    if end - start > dt.timedelta(hours=14):
        end = start + dt.timedelta(hours=6)
    night = (start - dt.timedelta(hours=6)).date()
    return night, start, end, not tbd


# ---------------------------------------------------------------- fonte 1: zonafvg.it
def rsc(h):
    out = []
    for m in re.finditer(r'self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)', h):
        try:
            out.append(json.loads('"' + m.group(1) + '"'))
        except Exception:
            pass
    return "".join(out)


def grab(s, slug):
    i = s.find('"slug":"' + slug + '","title"')
    if i < 0:
        return None
    st = s.rfind('{"id":"', 0, i)
    dep, ins, esc = 0, False, False
    for j in range(st, len(s)):
        c = s[j]
        if ins:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                ins = False
            continue
        if c == '"':
            ins = True
        elif c == "{":
            dep += 1
        elif c == "}":
            dep -= 1
            if dep == 0:
                return json.loads(s[st:j + 1])
    return None


def zona_one(slug):
    time.sleep(0.4)
    try:
        o = grab(rsc(get(f"{ZONA}/eventi/{slug}")), slug)
        return o or {"slug": slug, "_miss": 1}
    except Exception as e:
        return {"slug": slug, "_err": str(e)[:120]}


def zona_events():
    h = get(f"{ZONA}/eventi")
    slugs = []
    for m in re.finditer(r'href="/eventi/([a-z0-9\-]+)"', h):
        if m.group(1) not in slugs:
            slugs.append(m.group(1))
    log("zonafvg: pagine serata", len(slugs))
    with cf.ThreadPoolExecutor(3) as ex:
        raw = list(ex.map(zona_one, slugs))
    out, skipped = [], 0
    for e in raw:
        if e.get("_err"):
            ERR.append("zona " + e["slug"] + ": " + e["_err"])
            continue
        if e.get("_miss") or not e.get("date"):
            continue
        v = e.get("venue") or {}
        text = " ".join(filter(None, [v.get("address"), e.get("address"), v.get("city")]))
        if not in_fvg(v.get("name"), v.get("zone"), text):
            skipped += 1
            continue
        g = genres(e.get("atmospheres"), e.get("genres"))
        k = kind_of(g)
        night, start, end, timed = times(e["date"], e.get("start_time"), e.get("time_tbd"), e.get("ends_at"), k)
        lat = e.get("lat") or v.get("lat")
        lon = e.get("lng") or v.get("lng")
        if lat is None or lon is None:
            skipped += 1
            continue
        generic = v.get("venue_type") in ("organizzatore", "altro") and (e.get("lat") or re.search(r"sagr|altro", v.get("name") or "", re.I))
        lat, lon = float(lat), float(lon)
        addr = (e.get("address") if generic else v.get("address")) or e.get("address") or v.get("address") or ""
        town = v.get("city") if (v.get("city") and not generic) else town_from(addr, lat, lon)
        cap = (re.search(r"\b(3\d{4})\b", text) or [None, None])[1]
        title = clean_title(e.get("title"))
        if not title:
            continue
        if generic:
            vname = place_from_title(title) or place_from_address(addr) or (("Centro di " + town) if town else "")
            vref = "zona:pos-%.3f-%.3f" % (lat, lon)
        else:
            vname = v.get("name") or town
            vref = "zona:" + (v.get("slug") or norm(v.get("name")))
        street = ""
        for p in addr.split(","):
            if STREET.match(p.strip()):
                street = p.strip()
                break
        cancelled = bool(re.search(r"annullat|cancellat", str(e.get("title")), re.I)) or any(bool(e.get(x)) for x in e if "cancel" in x)
        out.append({
            "src": f"{ZONA}/eventi/{e['slug']}",
            "venue": {
                "ref": vref, "name": (vname or "Luogo da confermare")[:80], "town": (town or "")[:40],
                "prov": prov_of(v.get("zone"), text, cap), "lat": lat, "lon": lon,
                "kind": {"discoteca": "d", "beach-club": "b", "sagra": "p"}.get(v.get("venue_type"), "p" if generic and k == "pia" else "c"),
                "address": (street or re.split(r",\s*\d{5}", addr)[0])[:120],
            },
            "title": title, "night": night.isoformat(), "starts_at": iso(start), "ends_at": iso(end), "time_confirmed": timed,
            "genres": g, "kind": k, "min_age": int(e.get("min_age") or 0), "price": price_of(e)[:200],
            "note": ("Dress code: " + str(e["dress_code"]))[:200] if e.get("dress_code") else "", "cancelled": cancelled,
        })
    log("zonafvg: serate in FVG", len(out), "fuori regione o senza luogo", skipped)
    return out, len(slugs), skipped


# ---------------------------------------------------------------- fonte 2: siti con schema.org Event (scraper/fonti.txt)
def ld_objects(h):
    for m in re.finditer(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', h, re.S | re.I):
        try:
            data = json.loads(m.group(1).strip())
        except Exception:
            continue
        stack = [data]
        while stack:
            x = stack.pop()
            if isinstance(x, list):
                stack.extend(x)
            elif isinstance(x, dict):
                t = x.get("@type")
                t = t if isinstance(t, list) else [t]
                if any(str(y).endswith("Event") for y in t):
                    yield x
                for k in ("@graph", "itemListElement", "item", "subEvent"):
                    if k in x:
                        stack.append(x[k])


def ld_events():
    path = os.path.join(HERE, "fonti.txt")
    if not os.path.exists(path):
        return [], 0
    urls = [l.strip() for l in open(path, encoding="utf-8") if l.strip() and not l.strip().startswith("#")]
    out, pages = [], 0
    for u in urls:
        try:
            h = get(u)
            pages += 1
        except Exception as e:
            ERR.append("fonte " + u + ": " + str(e)[:100])
            continue
        for o in ld_objects(h):
            loc = o.get("location") or {}
            loc = loc[0] if isinstance(loc, list) and loc else loc
            if not isinstance(loc, dict):
                continue
            ad = loc.get("address") or {}
            ad = {"streetAddress": ad} if isinstance(ad, str) else ad
            text = " ".join(str(ad.get(k) or "") for k in ("streetAddress", "postalCode", "addressLocality", "addressRegion"))
            name = loc.get("name") or ""
            if not in_fvg(name, None, text):
                continue
            geo = loc.get("geo") or {}
            try:
                lat, lon = float(geo.get("latitude")), float(geo.get("longitude"))
            except (TypeError, ValueError):
                lat = lon = None
            s = parse_iso(o.get("startDate"))
            if not s:
                continue
            sl = to_local(s)
            e_end = parse_iso(o.get("endDate"))
            title = clean_title(o.get("name"))
            if not title:
                continue
            g = ["com"]
            k = "clu"
            night, start, end, timed = times(sl.date().isoformat(), sl.strftime("%H:%M"), "T" not in str(o.get("startDate")), e_end.isoformat() if e_end else None, k)
            offers = o.get("offers") or {}
            offers = offers[0] if isinstance(offers, list) and offers else offers
            pr = ""
            if isinstance(offers, dict) and offers.get("price") not in (None, ""):
                try:
                    pr = money(offers["price"])
                    pr = "Gratis" if pr == "gratis" else pr
                except (TypeError, ValueError):
                    pr = ""
            cap = str(ad.get("postalCode") or "")
            out.append({
                "src": str(o.get("url") or u)[:300],
                "venue": {"ref": "web:" + norm(name)[:40], "name": name[:80], "town": str(ad.get("addressLocality") or "")[:40],
                          "prov": prov_of(None, text, cap if cap.isdigit() else None), "lat": lat, "lon": lon, "kind": "c",
                          "address": str(ad.get("streetAddress") or "")[:120]},
                "title": title, "night": night.isoformat(), "starts_at": iso(start), "ends_at": iso(end), "time_confirmed": timed,
                "genres": g, "kind": k, "min_age": 0, "price": pr, "note": "",
                "cancelled": "Cancelled" in str(o.get("eventStatus") or ""),
            })
    log("altri siti: pagine", pages, "serate in FVG", len(out))
    return out, pages


# ---------------------------------------------------------------- salvataggio
def match_venue(v, venues, by_ref):
    if v["ref"] in by_ref:
        return by_ref[v["ref"]]
    n = norm(v["name"])
    best = None
    for x in venues:
        if v["lat"] is None:
            same = n and norm(x["name"]) == n
            if same:
                return x["id"]
            continue
        d = km(v["lat"], v["lon"], x["lat"], x["lon"])
        nx = norm(x["name"])
        same = len(n) > 2 and len(nx) > 2 and (n in nx or nx in n)
        if (same and d < 0.8) or d < 0.05:
            if not best or d < best[0]:
                best = (d, x["id"])
    return best[1] if best else None


def main():
    if DRY and os.environ.get("GITHUB_ACTIONS") and "--prova" not in sys.argv:
        log("Mancano i secrets SUPABASE_URL e SUPABASE_SERVICE_KEY: aggiungili in Settings > Secrets and variables > Actions.")
        sys.exit(1)
    t0 = now_local()
    found = []
    pages = skipped = 0
    try:
        z, p, s = zona_events()
        found += z
        pages += p
        skipped += s
    except Exception as e:
        ERR.append("zonafvg: " + str(e)[:150])
    try:
        l, p = ld_events()
        found += l
        pages += p
    except Exception as e:
        ERR.append("fonti: " + str(e)[:150])
    today = (t0 - dt.timedelta(hours=6)).date().isoformat()
    found = [f for f in found if f["night"] >= today]
    log("serate future trovate", len(found))

    if DRY:
        out = os.path.join(HERE, "prova.json")
        json.dump(found, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        log("prova senza database: salvate in", out, "| errori:", len(ERR))
        for x in ERR[:10]:
            log("  ", x)
        return

    venues = get_all("venues?select=id,name,town,lat,lon,ext_ref&order=id")
    by_ref = {x["ext_ref"]: x["id"] for x in venues if x.get("ext_ref")}
    ids = {x["id"] for x in venues}
    since = ((t0 - dt.timedelta(days=3)).date()).isoformat()
    old = get_all(f"events?select=id,venue_id,source_url&source_url=neq.&night=gte.{since}&order=id")
    by_src = {x["source_url"]: x for x in old if x.get("source_url")}

    new_venues, learn, rows, added, updated = [], {}, [], 0, 0
    for f in found:
        v = f["venue"]
        ex = by_src.get(f["src"])
        if ex:
            vid = ex["venue_id"]
            if v["ref"] not in by_ref and vid not in by_ref.values():
                learn[vid] = v["ref"]
                by_ref[v["ref"]] = vid
            eid = ex["id"]
            updated += 1
        else:
            vid = match_venue(v, venues, by_ref)
            if not vid:
                if v["lat"] is None:
                    continue
                if not v["town"]:
                    near = min(venues, key=lambda x: km(v["lat"], v["lon"], x["lat"], x["lon"]), default=None)
                    if not near or km(v["lat"], v["lon"], near["lat"], near["lon"]) > 6:
                        continue
                    v["town"] = near.get("town") or ""
                vid = ("z" + norm(v["ref"].split(":", 1)[1]))[:24] or "z" + hashlib.md5(v["ref"].encode()).hexdigest()[:10]
                while vid in ids:
                    vid = vid[:20] + hashlib.md5((vid + v["ref"]).encode()).hexdigest()[:4]
                ids.add(vid)
                nv = {"id": vid, "name": v["name"], "town": v["town"], "prov": v["prov"], "lat": v["lat"], "lon": v["lon"], "kind": v["kind"],
                      "to_verify": False, "address": v["address"], "source_url": f["src"], "ext_ref": v["ref"]}
                new_venues.append(nv)
                venues.append(nv)
                by_ref[v["ref"]] = vid
            eid = ("z-" if "zonafvg" in f["src"] else "w-") + hashlib.md5(f["src"].encode()).hexdigest()[:12]
            if f["src"].startswith(ZONA + "/eventi/"):
                eid = ("z-" + f["src"].rsplit("/", 1)[1])[:60]
            added += 1
        rows.append({"id": eid, "venue_id": vid, "title": f["title"], "night": f["night"], "starts_at": f["starts_at"], "ends_at": f["ends_at"],
                     "time_confirmed": f["time_confirmed"], "genres": f["genres"], "kind": f["kind"], "min_age": f["min_age"], "price": f["price"],
                     "note": f["note"], "cancelled": f["cancelled"], "source_url": f["src"], "origin": "automatica",
                     "updated_at": dt.datetime.now(dt.timezone.utc).isoformat()})

    if new_venues:
        rest("POST", "venues?on_conflict=id", new_venues, "resolution=merge-duplicates,return=minimal")
    for vid, ref in learn.items():
        try:
            rest("PATCH", "venues?id=eq." + urllib.parse.quote(vid) + "&ext_ref=is.null", {"ext_ref": ref}, "return=minimal")
        except Exception as e:
            ERR.append("ext_ref " + vid + ": " + str(e)[:80])
    seen = {}
    for r in rows:
        seen[r["id"]] = r
    rows = list(seen.values())
    for i in range(0, len(rows), 200):
        rest("POST", "events?on_conflict=id", rows[i:i + 200], "resolution=merge-duplicates,return=minimal")

    run = {"source": "zonafvg + fonti.txt", "pages": pages, "found": len(found), "added": added, "updated": updated,
           "skipped": skipped, "errors": " | ".join(ERR)[:1000]}
    try:
        rest("POST", "scrape_runs", run, "return=minimal")
    except Exception as e:
        log("registro non salvato:", e)
    stato = {"aggiornato": now_local().strftime("%Y-%m-%d %H:%M"), "serate_trovate": len(found), "nuove": added, "aggiornate": updated,
             "locali_nuovi": len(new_venues), "errori": len(ERR)}
    os.makedirs(os.path.join(ROOT, "docs"), exist_ok=True)
    json.dump(stato, open(os.path.join(ROOT, "docs", "stato.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    log("fatto:", json.dumps(stato, ensure_ascii=False))


if __name__ == "__main__":
    main()
