"""Builds the Serwat Ahmed real estate website into ../docs (served by GitHub Pages).

Run:  python3 build/build.py
Edit SITE below to change contact details, brokerage and domain everywhere at once.
"""
import json, os, random, html, re
from datetime import date
from communities import COMMUNITIES, REGIONS

SITE = {
    "url": "https://soldbyserwat.com",
    "name": "Serwat Ahmed",
    "role": "REALTOR®",
    "title": "Sales Representative",
    "languages": ["English", "Urdu", "Hindi"],
    "years": "over 15",
    "phone": "647-567-5786",
    "email": os.environ.get("SITE_EMAIL", ""),  # set SITE_EMAIL before building to show an email address
    "brokerage": "The Agency",
    "brokerage_type": "Brokerage",
    "brokerage_address": "31 Scarsdale Rd, Unit 6, North York, ON M3B 1J8",
    "instagram": "https://www.instagram.com/soldbyserwat/",
    "facebook": "",
    "linkedin": "",
}

def tel():
    return "tel:+1" + "".join(ch for ch in SITE["phone"] if ch.isdigit())[-10:]

def mail(prefix="<br>", cls=""):
    if not SITE["email"]:
        return ""
    c = f' class="{cls}"' if cls else ""
    return f'{prefix}<a{c} href="mailto:{SITE["email"]}">{SITE["email"]}</a>'

U = "https://images.unsplash.com/photo-"
IMG = {
    "sky_dusk": "1486325212027-8081e485255e", "sky_night": "1543962226-818f4301073f", "sky_lake": "1507992781348-310259076fe0",
    "sky_aerial": "1517935706615-2717063c2225", "sky_pano": "1559869824-929df9dab35e", "sky_moon": "1610509659326-b35b9b15bf51",
    "house_night": "1505843513577-22bb7d21e455", "house_modern": "1580587771525-78b9dba3b914", "house_pool": "1512917774080-9991f1c4c750",
    "villa": "1613977257592-4871e5fcd7c4", "house_stone": "1756435292384-1bf32eff7baf", "house_trees": "1628744448839-a475cc0e90c3",
    "house_green": "1685514823717-7e1ff6ee0563", "living": "1600210491892-03d54c0aaf87", "chaise": "1564078516393-cf04bd966897",
    "lounge": "1613545325278-f24b0cae1224", "lobby": "1621293954908-907159247fc8", "hall": "1630587148265-761cbd139043",
    "pendants": "1581784878214-8d5596b98a01", "window": "1599696848652-f0ff23bc911f",
}
def img(key, w=1600):
    return f"{U}{IMG[key]}?auto=format&fit=crop&w={w}&q=80"
def pic(key, alt="", w=1600, cls="", eager=False):
    c = f' class="{cls}"' if cls else ""
    return f'<img{c} src="{img(key, w)}" srcset="{img(key, w//2)} {w//2}w, {img(key, w)} {w}w, {img(key, min(w*2, 2800))} {min(w*2, 2800)}w" sizes="100vw" alt="{esc(alt)}" {"fetchpriority=\"high\"" if eager else "loading=\"lazy\""} decoding="async">'
PHERO_IMG = {"towers": "sky_dusk", "house": "house_modern", "map": "sky_aerial"}
REGION_IMG = {"toronto": ["sky_dusk", "sky_night", "sky_lake", "sky_pano", "sky_moon", "sky_aerial", "hall"],
              "peel": ["house_modern", "house_trees", "living"], "york": ["house_stone", "villa", "house_pool", "house_green", "lounge", "house_night", "chaise", "window", "pendants"],
              "durham": ["house_trees", "house_green", "living", "house_modern", "lounge", "window", "chaise", "pendants"], "halton": ["villa", "house_pool", "house_stone", "house_night"]}

ICONS = {
    "Instagram": '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor"/></svg>',
    "Facebook": '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4V10.5H7.8v3h2.6V21h3.1z"/></svg>',
}
def socials(cls="social"):
    items = [(n, SITE[n.lower()]) for n in ("Instagram", "Facebook") if SITE.get(n.lower())]
    if not items:
        return ""
    return f'<div class="{cls}">' + "".join(f'<a href="{u}" target="_blank" rel="me noopener" aria-label="Serwat Ahmed on {n}" title="{n}">{ICONS[n]}</a>' for n, u in items) + "</div>"

OUT = os.path.join(os.path.dirname(__file__), "..", "docs")
esc = html.escape
TODAY = date.today().isoformat()
import time
VER = str(int(time.time()))
BY_SLUG = {c["slug"]: c for c in COMMUNITIES}

# ------------------------------------------------------------------ art
def skyline_svg():
    rnd = random.Random(18)
    H = 360
    paths, wins = [], []
    def bld(x, w, h, kind):
        top = H - h
        if kind == "flat":
            d = f"M{x},{H} V{top} H{x+w} V{H}"
        elif kind == "step":
            s = max(6, w * 0.22)
            d = f"M{x},{H} V{top+22} H{x+s} V{top} H{x+w-s} V{top+22} H{x+w} V{H}"
        elif kind == "spire":
            d = f"M{x},{H} V{top} H{x+w} V{H} M{x+w/2},{top} V{top-34}"
        elif kind == "slant":
            d = f"M{x},{H} V{top+16} L{x+w},{top} V{H}"
        else:
            d = f"M{x},{H} V{top} H{x+w} V{H} M{x+4},{top+10} H{x+w-4}"
        paths.append(d)
        for _ in range(int(h / 34)):
            wx = x + 4 + rnd.random() * max(1, w - 10)
            wy = top + 12 + rnd.random() * (h - 20)
            wins.append((round(wx, 1), round(wy, 1)))

    x = 0
    while x < 1110:
        w = rnd.randint(26, 58)
        if x < 640: h = rnd.randint(28, 96)
        else: h = rnd.randint(80, 215)
        if 1060 < x < 1110: h = rnd.randint(60, 120)
        bld(x, w, h, rnd.choice(["flat", "flat", "step", "spire", "slant", "band"]))
        x += w + rnd.randint(0, 6)
    x = 1370
    while x < 1600:
        w = rnd.randint(28, 52)
        bld(x, w, rnd.randint(70, 175), rnd.choice(["flat", "step", "spire", "band", "slant"]))
        x += w + rnd.randint(0, 5)
    for bx, bw, bh in [(1112, 40, 150), (1204, 22, 96)]:
        bld(bx, bw, bh, "band")

    cx = 1180
    cn = [
        f"M{cx-14},{H} L{cx-5},128 M{cx+14},{H} L{cx+5},128",
        f"M{cx-24},116 Q{cx},104 {cx+24},116 L{cx+21},128 Q{cx},134 {cx-21},128 Z",
        f"M{cx-3},106 L{cx-2},64 M{cx+3},106 L{cx+2},64",
        f"M{cx-7},62 Q{cx},55 {cx+7},62 Q{cx},67 {cx-7},62",
        f"M{cx},56 V6",
    ]
    dome = ["M1232,360 Q1295,296 1358,360", "M1252,344 Q1295,318 1338,344", "M1295,312 V360"]

    out = []
    n = len(paths)
    for i, d in enumerate(paths):
        dl = round(0.15 + (i / n) * 1.3, 2)
        out.append(f'<path class="draw" style="--dl:{dl}s" d="{d}"/>')
    for i, d in enumerate(cn):
        out.append(f'<path class="draw" style="--dl:{0.4 + i*0.25:.2f}s" d="{d}"/>')
    for d in dome:
        out.append(f'<path class="draw" style="--dl:1.1s" d="{d}"/>')
    win = "".join(f'<rect x="{wx}" y="{wy}" width="3" height="5" style="--dl:{2.2 + (i % 14) * 0.12:.2f}s"/>' for i, (wx, wy) in enumerate(wins))

    return f'''<div class="skyline" aria-hidden="true"><svg viewBox="0 0 1600 520" preserveAspectRatio="xMidYMax meet">
<defs>
  <linearGradient id="lakeFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f2529" stop-opacity="0"/><stop offset=".85" stop-color="#0b1d20" stop-opacity="1"/></linearGradient>
  <filter id="ripple" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.002 0.09" numOctaves="2" seed="4" result="n"><animate attributeName="baseFrequency" dur="14s" values="0.002 0.09;0.003 0.07;0.002 0.09" repeatCount="indefinite"/></feTurbulence><feDisplacementMap in="SourceGraphic" in2="n" scale="14" xChannelSelector="R" yChannelSelector="G"/></filter>
  <clipPath id="lakeClip"><rect x="0" y="361" width="1600" height="160"/></clipPath>
</defs>
<g class="city" id="city">{"".join(out)}<g class="windows">{win}</g></g>
<g clip-path="url(#lakeClip)"><g class="reflection city" filter="url(#ripple)"><use href="#city" transform="translate(0,720) scale(1,-1)"/></g></g>
<rect class="lake" x="0" y="360" width="1600" height="160"/>
<line class="horizon" x1="0" y1="360.5" x2="1600" y2="360.5"/>
</svg></div>'''

PHERO_ART = {
    "towers": '<svg class="phero__art" viewBox="0 0 800 360" aria-hidden="true"><path d="M60 360V210H130V360M150 360V120H230V360M170 120V90H210V120M250 360V170H300V360M320 360V60H400V360M360 60V20M420 360V150H480V360M500 360V230H560V360M580 360V110H660V360M600 110L620 80L640 110M680 360V190H740V360"/><line x1="0" y1="359.5" x2="800" y2="359.5"/></svg>',
    "house": '<svg class="phero__art" viewBox="0 0 800 360" aria-hidden="true"><path d="M120 360V200L260 100L400 200V360M90 210L260 88L430 210M230 360V280H290V360M160 220H210V260H160ZM310 220H360V260H310ZM330 140V100H360V162M460 360V240L560 170L660 240V360M440 250L560 162L680 250M540 360V300H580V360"/><line x1="0" y1="359.5" x2="800" y2="359.5"/></svg>',
    "map": '<svg class="phero__art" viewBox="0 0 800 360" aria-hidden="true"><path d="M0 300C120 280 220 270 320 262S540 240 800 220M0 320C140 300 260 292 360 284S560 262 800 244M0 340C160 322 300 312 400 306S600 286 800 270"/><circle cx="330" cy="240" r="5"/><circle cx="470" cy="226" r="5"/><circle cx="200" cy="252" r="5"/><circle cx="620" cy="214" r="5"/><path d="M330 240L330 120M470 226L470 160M200 252L200 190M620 214L620 140"/></svg>',
}

def region_map_svg():
    regs = {
        "halton": ("20,330 150,300 190,292 200,120 90,110 40,180 10,250", (110, 220)),
        "peel": ("190,292 255,278 265,200 270,60 200,40 200,120", (228, 170)),
        "toronto": ("255,278 300,275 380,262 390,190 265,200", (322, 238)),
        "york": ("265,200 390,190 420,180 430,20 270,10 270,60", (345, 110)),
        "durham": ("380,262 600,240 590,20 430,20 420,180 390,190", (505, 150)),
    }
    shapes = []
    for k, (pts, (lx, ly)) in regs.items():
        nm = REGIONS[k]["name"]
        shapes.append(f'<polygon class="reg" data-region="{k}" points="{pts}" tabindex="0" role="button" aria-label="Show communities in {esc(nm)}"/>')
    labels = "".join(f'<text x="{lx}" y="{ly}" text-anchor="middle">{REGIONS[k]["name"].replace(" Region","").replace("City of ","")}</text>' for k, (_, (lx, ly)) in regs.items())
    lake = '<defs><linearGradient id="lkg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fb3a3" stop-opacity=".14"/><stop offset="1" stop-color="#7fb3a3" stop-opacity="0"/></linearGradient></defs><path class="lakefill" fill="url(#lkg)" d="M0,336 L20,330 150,300 190,292 255,278 300,275 380,262 600,240 600,440 0,440Z"/>'
    lines = "".join(f'<line x1="{20+i*6}" y1="{350+i*18}" x2="600" y2="{262+i*18}"/>' for i in range(5))
    return f'<svg class="gtamap" viewBox="0 0 600 440" role="group" aria-label="Map of GTA regions">{lake}<g class="lakelines">{lines}</g>{"".join(shapes)}{labels}<text class="lk" x="430" y="330">Lake Ontario</text></svg>'

MONO = '<svg class="brand__mark" viewBox="0 0 40 40" aria-hidden="true"><rect x=".5" y=".5" width="39" height="39" rx="2" fill="none" stroke="currentColor" opacity=".5"/><text x="20" y="27" text-anchor="middle" font-family="Bodoni Moda, Didot, serif" font-size="17" fill="currentColor">SA</text></svg>'

BUY_ART = '<svg class="path__art" viewBox="0 0 300 260" aria-hidden="true"><path d="M40 250V120L150 40L260 120V250"/><path d="M20 132L150 30L280 132"/><rect x="125" y="170" width="50" height="80"/><rect x="65" y="140" width="40" height="40"/><rect x="195" y="140" width="40" height="40"/><circle cx="165" cy="212" r="3"/><line x1="0" y1="250" x2="300" y2="250"/></svg>'
SELL_ART = '<svg class="path__art" viewBox="0 0 300 260" aria-hidden="true"><line x1="60" y1="250" x2="60" y2="30"/><line x1="60" y1="50" x2="250" y2="50"/><rect x="120" y="70" width="120" height="70"/><line x1="140" y1="50" x2="140" y2="70"/><line x1="220" y1="50" x2="220" y2="70"/><path d="M135 120L165 92L190 112L225 84"/><line x1="0" y1="250" x2="300" y2="250"/></svg>'

# ------------------------------------------------------------------ layout
def agent_ld():
    same = [u for u in (SITE["instagram"], SITE["facebook"], SITE["linkedin"]) if u]
    return {
        "@context": "https://schema.org", "@type": "RealEstateAgent",
        "@id": SITE["url"] + "/#agent", "name": SITE["name"], "url": SITE["url"] + "/",
        "image": SITE["url"] + "/assets/img/serwat-ahmed.jpg", "telephone": "+1-" + SITE["phone"], **({"email": SITE["email"]} if SITE["email"] else {}), "knowsLanguage": SITE["languages"],
        "description": f"{SITE['name']} is a GTA residential REALTOR with {SITE['years']} years of experience helping clients buy and sell homes across Toronto, Peel, York, Durham and Halton.",
        "areaServed": [{"@type": "City", "name": c["name"]} for c in COMMUNITIES if not c["slug"].startswith("toronto-")] + [{"@type": "City", "name": "Toronto"}],
        "address": {"@type": "PostalAddress", "streetAddress": SITE["brokerage_address"], "addressRegion": "ON", "addressCountry": "CA"},
        "parentOrganization": {"@type": "Organization", "name": SITE["brokerage"]},
        **({"sameAs": same} if same else {}),
    }

def crumbs_ld(items):
    return {"@context": "https://schema.org", "@type": "BreadcrumbList",
            "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": SITE["url"] + u} for i, (n, u) in enumerate(items)]}

def faq_ld(faqs):
    return {"@context": "https://schema.org", "@type": "FAQPage",
            "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]}

NAV = [("Buy", "buy.html"), ("Sell", "sell.html"), ("Services", "services.html"), ("Listings", "listings.html"), ("Communities", "communities.html"), ("About", "about.html")]

def page(path, title, desc, body, root="", lds=(), active="", noindex=False, extra_js="", is_home=False):
    url = SITE["url"] + "/" + ("" if path == "index.html" else path)
    ld = "".join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>' for x in [agent_ld(), *lds])
    links = "".join(f'<li><a class="link{" link--on" if active == h else ""}" href="{root}{h}"{" aria-current=\"page\"" if active == h else ""}>{n}</a></li>' for n, h in NAV)
    drawer = "".join(f'<li style="--n:{i}"><a href="{root}{h}">{n}</a></li>' for i, (n, h) in enumerate( [("Home", "index.html"), *NAV, ("Contact", "contact.html"), ("My account", "account.html")]))
    pre = f'<div class="preloader" aria-hidden="true"><div><div class="preloader__name">{"".join(f"<span style=\"animation-delay:{i*0.05:.2f}s\">{c if c != " " else "&nbsp;"}</span>" for i, c in enumerate(SITE["name"]))}</div><div class="preloader__line"></div></div></div>' if is_home else ""
    doc = f'''<!doctype html>
<html lang="en-CA" class="no-js" data-root="{root}">
<head>
<meta charset="utf-8">
<script async src="https://www.googletagmanager.com/gtag/js?id=G-1RZN0P2BSK"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments);}}gtag('js',new Date());gtag('config','G-1RZN0P2BSK');</script>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
{'<meta name="claude:search" content="A luxury real estate website for a GTA REALTOR, presented as a scrolling chapter deck with a self drawing Toronto skyline. Visitors browse listings, explore neighbourhood guides for Toronto, Peel, York, Durham and Halton, and request a home valuation. Deep lake teal with verdigris line art and a high contrast serif."> ' if is_home else ''}<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">
{'<meta name="robots" content="noindex, follow">' if noindex else '<meta name="robots" content="index, follow, max-image-preview:large">'}
<meta name="geo.region" content="CA-ON"><meta name="geo.placename" content="Greater Toronto Area">
<meta property="og:type" content="website"><meta property="og:locale" content="en_CA"><meta property="og:site_name" content="{SITE['name']} Real Estate">
<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE['url']}/assets/img/og-image.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{esc(title)}"><meta name="twitter:description" content="{esc(desc)}"><meta name="twitter:image" content="{SITE['url']}/assets/img/og-image.png">
<meta name="theme-color" content="#1c1c1c">
<meta name="msvalidate.01" content="B7E7F9EF1E65EF26908020F208C7C1C0">
<link rel="icon" href="{root}assets/img/favicon.svg" type="image/svg+xml"><link rel="manifest" href="{root}site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400;1,500&family=Montserrat:wght@200;300;400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{root}assets/css/main.css?v={VER}">
{ld}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
{pre}
<div class="curtain" aria-hidden="true"></div>
<div class="cursor" aria-hidden="true"><span>View</span></div>
<header class="nav" id="top">
  <div class="wrap nav__in">
    <a class="brand" href="{root}index.html" aria-label="{SITE['name']}, home"><span class="brand__txt"><span class="brand__name">{SITE['name']}</span><span class="brand__sub">{SITE['brokerage']}, {SITE['brokerage_type']}</span></span></a>
    <nav aria-label="Main"><ul class="nav__links">{links}<li><a class="link" data-account-link href="{root}account.html">Sign in</a></li><li><a class="btn" data-magnetic href="{root}contact.html">Book a consultation</a></li></ul></nav>
    <button class="menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="drawer"><span></span><span></span></button>
  </div>
</header>
<div class="drawer" id="drawer" aria-hidden="true"><nav aria-label="Mobile"><ol>{drawer}</ol></nav><div class="drawer__foot"><a href="{tel()}">{SITE['phone']}</a>{mail()}{socials()}</div></div>
<main id="main">
{body}
</main>
{footer(root)}
<script src="{root}assets/js/config.js"></script>
<script src="{root}assets/js/main.js?v={VER}" defer></script>
<script src="{root}assets/js/mls.js?v={VER}" defer></script>
<script src="{root}assets/js/auth.js?v={VER}" defer></script>
{extra_js}
</body>
</html>'''
    out = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w") as f:
        f.write(doc)
    return url

def footer(root):
    social = "".join(f'<li><a href="{u}" rel="me noopener" target="_blank">{n}</a></li>' for n, u in (("Instagram", SITE["instagram"]), ("Facebook", SITE["facebook"]), ("LinkedIn", SITE["linkedin"])) if u)
    return f"""<footer class="footer" data-theme="dark">
  <div class="wrap">
    <a class="footer__brand" href="{root}index.html"><b>SERWAT AHMED</b><span>{SITE['brokerage']}, {SITE['brokerage_type']}</span></a>
    <div class="footer__cols">
      <div><h2>Serwat Ahmed</h2><p class="muted">{SITE['title']}<br>Over 15 years serving the GTA<br>English, Urdu and Hindi</p></div>
      <div><h2>Location</h2><p class="muted">{SITE['brokerage']}, {SITE['brokerage_type']}<br>{SITE['brokerage_address']}</p></div>
      <div><h2>Contact</h2><ul><li><a href="{tel()}">{SITE['phone']}</a></li>{mail("<li>", "") + "</li>" if SITE["email"] else ""}<li><a href="{root}contact.html">Book a consultation</a></li></ul>{socials()}</div>
      <div><h2>Explore</h2><ul><li><a href="{root}listings.html">Properties</a></li><li><a href="{root}communities.html">Communities</a></li><li><a href="{root}services.html">Services</a></li><li><a href="{root}sell.html#valuation">Home valuation</a></li><li><a href="{root}about.html">About Serwat</a></li></ul></div>
    </div>
    <div class="footer__legal">
      <p>&copy; <span data-year>{date.today().year}</span> {SITE['name']}, {SITE['title']}, {SITE['brokerage']}, {SITE['brokerage_type']}. Not intended to solicit buyers or sellers currently under contract.</p>
      <p>The trademarks REALTOR®, REALTORS® and the REALTOR® logo are controlled by The Canadian Real Estate Association (CREA) and identify real estate professionals who are members of CREA. The trademarks MLS®, Multiple Listing Service® and the associated logos are owned by CREA and identify the quality of services provided by real estate professionals who are members of CREA. Photography is illustrative.</p>
      <p><a href="{root}privacy.html">Privacy policy</a></p>
    </div>
  </div>
</footer>"""

def contact_form(kind="Contact", dark=False, valuation=False):
    extra = ""
    if valuation:
        extra = '''<div class="field"><input id="v-addr" name="address" placeholder=" " required autocomplete="street-address"><label for="v-addr">Property address</label></div>
      <div class="row"><div class="field"><select id="v-type" name="property_type"><option>Detached</option><option>Semi detached</option><option>Townhouse</option><option>Condominium</option><option>Other</option></select><label for="v-type">Property type</label></div>
      <div class="field"><select id="v-when" name="timeline"><option>Within 3 months</option><option>3 to 6 months</option><option>6 to 12 months</option><option>Just curious</option></select><label for="v-when">When are you thinking of selling?</label></div></div>'''
    pid = kind.lower().replace(" ", "")
    return f'''<form class="form" data-form="{kind}" novalidate>
      <div class="row"><div class="field"><input id="{pid}-name" name="name" placeholder=" " required autocomplete="name"><label for="{pid}-name">Your name</label></div>
      <div class="field"><input id="{pid}-email" name="email" type="email" placeholder=" " required autocomplete="email"><label for="{pid}-email">Email</label></div></div>
      <div class="field"><input id="{pid}-phone" name="phone" type="tel" placeholder=" " autocomplete="tel"><label for="{pid}-phone">Phone (optional)</label></div>
      {extra}
      <div class="field"><textarea id="{pid}-msg" name="message" placeholder=" "></textarea><label for="{pid}-msg">{"Anything Serwat should know about the home?" if valuation else "How can Serwat help?"}</label></div>
      <input type="text" name="_gotcha" tabindex="-1" autocomplete="off" style="display:none">
      <div><button class="btn btn--solid" type="submit" data-magnetic>{"Request my valuation" if valuation else "Send message"}</button></div>
      <p class="form__status" role="status" aria-live="polite"></p>
      <p class="form__fine">Your details are used only to reply to you. See the privacy policy.</p>
    </form>'''

def phero(title, lede, crumbs, art="towers", root=""):
    key = PHERO_IMG.get(art, art)
    cr = "".join(f'<li><a href="{root}{u}">{n}</a></li>' if u else f'<li aria-current="page">{n}</li>' for n, u in crumbs)
    return f'''<section class="phero" data-theme="dark">
  <div class="phero__bg">{pic(key, "", 2000, eager=True)}</div>
  <div class="wrap">
    <nav aria-label="Breadcrumb"><ol class="crumbs">{cr}</ol></nav>
    <h1 class="t-1" data-split>{title}</h1>
    <p class="lede" data-fade style="--d:.4s">{lede}</p>
  </div>
</section>'''

def faq_html(faqs):
    return '<div class="faq">' + "".join(f"<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>" for q, a in faqs) + "</div>"

# ------------------------------------------------------------------ pages
SHORTCUTS = [("Toronto condos", "/homes-for-sale/toronto/condos/"), ("Toronto houses", "/homes-for-sale/toronto/houses/"), ("Whitby homes", "/homes-for-sale/whitby/"), ("Pickering houses", "/homes-for-sale/pickering/houses/"), ("Ajax homes", "/homes-for-sale/ajax/"), ("Oakville homes", "/homes-for-sale/oakville/"), ("Toronto rentals", "/homes-for-rent/toronto/"), ("Luxury $2M+", "/homes-for-sale/toronto/luxury/")]

def search_panel(root=""):
    price = lambda label: f'<option value="">{label}</option>' + "".join(f'<option value="{v}">${v:,}</option>' for v in (300000, 500000, 750000, 1000000, 1250000, 1500000, 2000000, 3000000, 5000000, 10000000))
    chips = "".join(f'<a class="chip" href="{u}">{n}</a>' for n, u in SHORTCUTS)
    return f'''<form class="search-panel" action="{root}listings.html" method="get">
  <div class="search-panel__tabs" role="radiogroup" aria-label="Buy or rent">
    <label><input type="radio" name="transaction" value="sale" checked><span>Buy</span></label>
    <label><input type="radio" name="transaction" value="lease"><span>Rent</span></label>
    <a class="search-panel__sold" href="{root}account.html" data-join data-why="Create a free account to see sold prices when they are available.">Sold</a>
  </div>
  <div class="search-panel__fields">
    <div class="field"><select id="sp-city" name="city"><option value="">All GTA</option>{city_options()}</select><label for="sp-city">Where</label></div>
    <div class="field"><select id="sp-type" name="type"><option value="">Any type</option><option value="house">House</option><option value="condo">Condo</option><option value="townhouse">Townhouse</option><option value="multi-family">Multi-family</option></select><label for="sp-type">Type</label></div>
    <div class="field"><select id="sp-min" name="minPrice">{price("No min")}</select><label for="sp-min">Min price</label></div>
    <div class="field"><select id="sp-max" name="maxPrice">{price("No max")}</select><label for="sp-max">Max price</label></div>
    <div class="field"><select id="sp-beds" name="minBeds"><option value="">Any</option><option value="1">1+</option><option value="2">2+</option><option value="3">3+</option><option value="4">4+</option><option value="5">5+</option></select><label for="sp-beds">Beds</label></div>
    <div class="field"><select id="sp-baths" name="minBaths"><option value="">Any</option><option value="1">1+</option><option value="2">2+</option><option value="3">3+</option><option value="4">4+</option></select><label for="sp-baths">Baths</label></div>
    <button class="btn btn--solid" type="submit">Search homes</button>
  </div>
  <div class="search-panel__popular"><span class="small muted">Popular</span>{chips}</div>
</form>
<script>document.currentScript.previousElementSibling.addEventListener("submit",function(e){{[...this.elements].forEach(function(el){{if(el.name&&!el.value)el.disabled=true;}});}});</script>'''

def build_home():
    slides = [("house_night", "Contemporary luxury home lit at night"), ("house_stone", "Stone luxury home at dusk"), ("villa", "Modern luxury home with pool"), ("house_pool", "Luxury home with infinity pool")]
    slide_html = "".join(f'<div class="hero__slide{" active" if i == 0 else ""}">{pic(k, a, 2400, eager=(i == 0))}</div>' for i, (k, a) in enumerate(slides))
    dots = "".join(f'<button type="button" aria-label="Show photo {i+1}"{" class=\"active\"" if i == 0 else ""}></button>' for i in range(len(slides)))
    figures = [("15+", "years in GTA real estate"), ("4×", "top producer in Durham Region, 2020 to 2023"), ("3", "languages: English, Urdu and Hindi"), ("5", "regions: Toronto, Peel, York, Durham, Halton")]
    fig_html = "".join(f'<div class="figure" data-fade style="--d:{i*0.12:.2f}s"><div class="figure__n">{n}</div><p class="figure__l">{l}</p></div>' for i, (n, l) in enumerate(figures))
    feats = [("villa", "Detached home near Old Oakville", "Oakville", "$2,895,000"), ("house_stone", "Family home in Unionville", "Markham", "$1,789,000"), ("house_pool", "Estate property near King City", "King", "$3,450,000"), ("living", "Two bedroom suite at Yonge and Eglinton", "Toronto", "$869,000")]
    feat_html = "".join(f'<div class="feature__slide{" active" if i == 0 else ""}">{pic(k, n, 2400)}</div>' for i, (k, n, c, p) in enumerate(feats))
    feat_data = json.dumps([{"n": n, "c": c, "p": p, "id": f"sample-{[1,4,6,3][i]}"} for i, (k, n, c, p) in enumerate(feats)])
    tiles = [("toronto-midtown", "Midtown Toronto", "house_stone"), ("toronto-north-york", "North York", "villa"), ("oakville", "Oakville", "house_pool"), ("vaughan", "Vaughan", "house_modern"), ("markham", "Markham", "house_trees"), ("richmond-hill", "Richmond Hill", "house_night"), ("pickering", "Pickering", "living"), ("whitby", "Whitby", "house_green")]
    tile_html = "".join(f'<a class="tile" href="communities/{s}.html">{pic(k, n, 900)}<span>{n}</span></a>' for s, n, k in tiles)
    svc_mini = "".join(f'<li><a href="{h}"><span>{n}</span><span aria-hidden="true">+</span></a></li>' for n, h, d in SERVICES)

    body = f"""<section class="chapter hero on-img" id="ch1" data-chapter data-theme="dark" aria-label="Welcome">
  <div class="hero__slides" data-slides>{slide_html}</div>
  <div class="wrap hero__inner">
    <p class="eyebrow" data-fade>Luxury GTA real estate</p>
    <h1 class="t-mega" data-split>Serwat Ahmed</h1>
    <p class="hero__sub" data-fade style="--d:.5s">Buying, selling, leasing, pre-construction and commercial real estate across the Greater Toronto Area.</p>
    <div class="btn-row" data-fade style="--d:.7s"><a class="btn" href="listings.html">View properties</a><a class="btn" href="sell.html#valuation">Home valuation</a></div>
    <div class="hero__dots" data-dots data-fade style="--d:.9s">{dots}</div>
  </div>
  <div class="deck-hint" aria-hidden="true">Scroll</div>
</section>

<section class="intro" id="ch2" data-theme="light" aria-label="About Serwat">
  <div class="intro__txt">
    <h2 class="t-1" data-split>Serwat Ahmed: over fifteen years serving the GTA</h2>
    <p class="lede" data-fade>With over 15 years of experience in resale, pre-construction, leasing and commercial real estate, Serwat has helped families, investors and business owners in every corner of the Greater Toronto Area. A four time top producer in Durham Region, Serwat brings honest advice, sharp negotiation and a trusted team to every move.</p>
    <div class="btn-row" data-fade><a class="btn" href="about.html">Learn more</a></div>
  </div>
  <div class="img-reveal intro__img"><img src="assets/img/serwat-ahmed.jpg?v={VER}" alt="Serwat Ahmed, GTA REALTOR with The Agency, Brokerage" loading="lazy" style="object-position:50% 20%"></div>
</section>

<section class="section ivory home-search" data-theme="light" aria-label="Search homes">
  <div class="wrap"><h2 class="t-2 center">Find your next home</h2><p class="lede center" style="margin:1rem auto 2.4rem;max-width:620px">Live listings across Toronto, Peel, York, Durham and Halton, updated through the day.</p>{search_panel()}</div>
</section>

<section class="section dark" id="ch3" data-theme="dark" aria-label="By the numbers">
  <div class="wrap"><div class="figures">{fig_html}</div></div>
</section>

<section class="feature" id="ch4" data-theme="dark" aria-label="Featured homes for sale" data-feature='{feat_data}' data-feature-live>
  {feat_html}
  <button class="feature__nav feature__nav--prev" type="button" aria-label="Previous property"></button>
  <button class="feature__nav feature__nav--next" type="button" aria-label="Next property"></button>
  <div class="feature__cap">
    <div><p class="eyebrow" style="margin:0">Luxury homes for sale in the GTA</p><h3 data-feat-name>Explore luxury homes</h3><p class="ital" data-feat-meta>Detached homes from $2,000,000</p><p class="feature__disc" data-feat-disclaimer></p></div>
    <a class="btn" href="listings.html?type=house&minPrice=2000000" data-feat-link>View luxury homes</a>
  </div>
</section>

<section class="panels" id="ch5" aria-label="Valuation and buying" data-theme="dark">
  <a class="panel" href="sell.html#valuation">{pic("house_modern", "Modern GTA home", 1400)}<h2 class="t-2">Complimentary home evaluation</h2><p class="ital">Find out what your home is really worth.</p><span class="btn">Get my home value</span></a>
  <a class="panel" href="buy.html">{pic("house_trees", "Family home among trees", 1400)}<h2 class="t-2">Buying a home?</h2><p class="ital">Early access to the right homes, and an expert at your side.</p><span class="btn">Start my search</span></a>
</section>

<section class="section dark" id="ch6" data-theme="dark" aria-label="Services">
  <div class="wrap framed">
    <div class="img-reveal framed__img">{pic("lounge", "Luxury living room", 1400)}</div>
    <div class="framed__box">
      <h2 class="t-2" data-split>Every kind of move</h2>
      <p class="lede" data-fade style="color:rgba(255,255,255,.82)">From a first condominium to an investment property or a storefront for your business, Serwat handles each one with the same care.</p>
      <ul class="svc-mini" data-fade>{svc_mini}</ul>
    </div>
  </div>
</section>

<section aria-label="Communities" data-theme="light" id="ch7">
  <div class="comm-grid">
    <div class="tile tile--bronze"><div><h2 class="t-2">Communities</h2><div class="btn-row"><a class="btn" href="communities.html">View all</a></div></div></div>
    {tile_html}
  </div>
</section>

<section class="section ivory" id="ch8" data-theme="light" aria-label="Team">
  <div class="wrap center">
    <h2 class="t-1" data-split>A trusted team, offer to keys</h2>
    <p class="lede" data-fade style="margin-top:1.6rem">Serwat's close team of professionals helps every buyer and seller complete their transaction smoothly.</p>
    <ul class="roles" data-fade>
      <li>Mortgage advisor<span>Pre-approval and financing</span></li>
      <li>Real estate lawyer<span>Agreements and closing</span></li>
      <li>Home inspectors<span>Condition and peace of mind</span></li>
      <li>Professional stager<span>Presentation that sells</span></li>
    </ul>
  </div>
</section>

<section class="section" id="ch9" data-theme="light" aria-label="Properties">
  <div class="wrap">
    <div class="center" style="margin-bottom:3.4rem"><h2 class="t-1" data-split>New on the market</h2><p class="lede" data-fade style="margin-top:1.2rem">The latest homes for sale across the GTA. Tap the heart to save any home to your free account.</p></div>
    <div class="cards" data-listings='{{"limit":3}}'></div>
    <div class="center" style="margin-top:2.4rem"><a class="btn" href="listings.html">Search all GTA homes</a></div>
  </div>
</section>

<section class="work on-img" id="ch10" data-theme="dark" aria-label="Work with Serwat">
  <div class="work__bg">{pic("sky_night", "Toronto skyline at night", 2400)}</div>
  <div class="work__grid">
    <div class="work__bronze" data-fade>
      <h2 class="t-2">Work with Serwat</h2>
      <p class="ital">Honest advice, sharp negotiation and personal service, in English, Urdu or Hindi.</p>
      <p class="ital">Call or text <a class="link" href="{tel()}">{SITE['phone']}</a></p>
      {socials()}
    </div>
    <div class="work__box" data-fade style="--d:.2s">
      <h2 class="t-3" style="margin-bottom:1.6rem">Book a private consultation</h2>
      {contact_form("Home page")}
    </div>
  </div>
</section>"""
    website_ld = {"@context": "https://schema.org", "@type": "WebSite", "name": f"{SITE['name']} Real Estate", "url": SITE["url"] + "/"}
    return page("index.html", f"{SITE['name']} | Toronto and GTA Luxury Real Estate | {SITE['brokerage']}, Brokerage",
                f"{SITE['name']} is a GTA REALTOR with {SITE['brokerage']}, Brokerage and {SITE['years']} years of experience in resale, pre-construction, leasing and commercial real estate across Toronto, Peel, York, Durham and Halton. Top producer in Durham Region 2020 to 2023.",
                body, lds=[website_ld], is_home=True, extra_js='')

def build_about():
    body = phero(f"Over fifteen years of helping the GTA move.", f"Meet {SITE['name']}, a {SITE['title']} with {SITE['brokerage']}, {SITE['brokerage_type']}, serving buyers, sellers, landlords, tenants and investors across the Greater Toronto Area.", [("Home", "index.html"), ("About", None)], "sky_night") + f'''
<section class="section" data-theme="light">
  <div class="wrap split">
    <div class="portrait" data-fade>
      <span class="portrait__mono" aria-hidden="true">SA</span>
      <img src="assets/img/serwat-ahmed.jpg?v={VER}" alt="Portrait of {SITE['name']}, GTA REALTOR" loading="lazy" onerror="this.remove()">
    </div>
    <div class="prose">
      <h2 data-split>Hello, I'm Serwat.</h2>
      <p>I have been in real estate for {SITE['years']} years, licensed with RECO and working as a {SITE['title']} with {SITE['brokerage']}, {SITE['brokerage_type']} in North York. In that time I have helped clients from every community across the GTA buy, sell and lease property, through very different markets. The lesson has always been the same: good decisions come from honest advice, careful preparation and knowing the neighbourhood street by street.</p>
      <p>My experience covers resale homes, pre-construction, residential and commercial leasing, and commercial property. Whether it is a first condominium downtown, a family home in Mississauga, Vaughan or Markham, a new build in Durham, or a storefront for your business, I bring the same attention to every deal.</p>
      <div class="award"><div class="award__mark"><span>4</span></div><p>Top producer in Durham Region in 2020, 2021, 2022 and 2023.</p></div>
      <p>I bring that same drive to clients in every part of the GTA.</p>
      <p>I serve clients in English, Urdu and Hindi, so you and your family can ask every question in the language you are most comfortable with.</p>
      <h3>A team that makes closing smooth</h3>
      <p>Behind every transaction is a team I trust: an experienced mortgage advisor, a real estate lawyer, home inspectors and a professional stager. They work with my buyers and sellers from start to finish, so nothing falls through the cracks.</p>
      <h3>What clients can expect</h3>
      <ul>
        <li>Straight answers about price, timing and the market, even when they are not what you hoped to hear.</li>
        <li>A clear plan for every purchase, sale or lease, written down so you always know the next step.</li>
        <li>Patient guidance for first time buyers, and a steady hand for families and investors making a big move.</li>
        <li>Personal service from first conversation to closing day.</li>
      </ul>
      <div class="btn-row"><a class="btn" data-magnetic href="contact.html">Book a call with Serwat</a></div>
    </div>
  </div>
</section>
<section class="section dark" data-theme="dark">
  <div class="wrap">
    <h2 class="t-2" data-split style="max-width:20ch">Serving every part of the Greater Toronto Area.</h2>
    <dl class="facts" style="margin-top:3rem;border-color:rgba(230,234,230,.18)">
      {"".join(f'<div style="border-color:rgba(230,234,230,.18)"><dt class="muted">{REGIONS[k]["name"]}</dt><dd>{", ".join(c["name"].replace("Toronto ", "") for c in COMMUNITIES if c["region"] == k)}</dd></div>' for k in REGIONS)}
    </dl>
    <div class="btn-row"><a class="btn" href="communities.html">Explore communities</a></div>
  </div>
</section>'''
    person = {"@context": "https://schema.org", "@type": "Person", "name": SITE["name"], "jobTitle": "Real Estate Sales Representative",
              "worksFor": {"@type": "Organization", "name": f"{SITE['brokerage']}, {SITE['brokerage_type']}", "address": SITE["brokerage_address"]}, "knowsLanguage": SITE["languages"], "url": SITE["url"] + "/about.html"}
    return page("about.html", f"About {SITE['name']} | GTA REALTOR with Over 15 Years of Experience",
                f"Meet {SITE['name']}, a GTA residential REALTOR with {SITE['years']} years of experience buying and selling homes across Toronto, Peel, York, Durham and Halton.",
                body, lds=[person, crumbs_ld([("Home", "/"), ("About", "/about.html")])], active="about.html")

BUY_FAQ = [
    ("How much do I need for a down payment in Ontario?", "Minimum down payments in Canada are set by federal mortgage rules and depend on the purchase price. Serwat will connect you with a mortgage specialist who can confirm the current requirements and get you pre-approved before you start viewing homes."),
    ("Do first time buyers get a land transfer tax rebate?", "Eligible first time buyers in Ontario may qualify for a rebate on provincial land transfer tax, and buyers in the City of Toronto may also qualify for a municipal rebate. Your real estate lawyer will confirm eligibility and current amounts when you close."),
    ("What does a buyer pay their agent in Ontario?", "In many purchases the buyer agent's commission is offered by the seller through the listing. Under Ontario's TRESA rules, Serwat will explain in writing how the brokerage is paid in a buyer representation agreement before you start, so there are no surprises."),
    ("How long does it take to buy a home in the GTA?", "Many buyers find the right home within one to three months of active searching, though it depends on the market, the neighbourhood and how specific your must haves are. Closing dates are usually 30 to 90 days after an accepted offer."),
    ("Should I buy first or sell first?", "It depends on your finances and the market. Selling first gives certainty about your budget, while buying first secures the next home. Serwat will walk through both options with you, including bridge financing and flexible closing dates."),
]
SELL_FAQ = [
    ("How do you price a home in the GTA?", "Serwat studies recent comparable sales, current competition, days on market and buyer activity in your specific neighbourhood, then adjusts for your home's condition, layout, lot and updates. You receive the reasoning in writing, not just a number."),
    ("Should I hold back offers or list at market value?", "Both strategies can work, and the right choice depends on your home, your neighbourhood and current conditions. Serwat will explain the trade offs and recommend one based on the evidence at the time you list."),
    ("What improvements are worth making before I sell?", "Usually the small things: paint, lighting, repairs, decluttering and staging. Large renovations rarely pay for themselves right before a sale. Serwat will give you a prioritized list after walking through the home."),
    ("How long does it take to sell a house?", "Well priced, well presented homes often sell within a few weeks, but timing depends on the season, the property type and the market. Serwat will share current days on market data for your area."),
    ("What costs should I expect when selling?", "Typical costs include real estate commission, legal fees, any mortgage discharge or prepayment penalty, and preparation costs such as staging or minor repairs. Serwat will prepare an estimate of your net proceeds before you list."),
]

def build_buy():
    steps = [
        ("Talk it through", "A relaxed conversation about what you want, what you need, where you want to live and the timeline that suits you."),
        ("Get pre-approved", "Serwat introduces trusted mortgage specialists so you know your budget and can act quickly when the right home appears."),
        ("Search with focus", "Tailored MLS® alerts, early notice of new listings, and honest opinions at every showing, including the things a listing will not tell you."),
        ("Make a strong offer", "A pricing review based on comparable sales, a strategy for competing offers, and conditions that protect you."),
        ("Close and move in", "Coordination with your lawyer, lender and inspector through closing day, with help on movers, utilities and trades."),
    ]
    body = phero("Buy your next home with confidence.", "From your first condominium to a forever family home, Serwat helps you find the right place across the GTA and negotiates to get it at the right price.", [("Home", "index.html"), ("Buy", None)], "house") + f'''
<section class="section" data-theme="light">
  <div class="wrap split">
    <div><h2 class="t-2" data-split>The buying process, step by step.</h2><p class="muted" style="margin-top:1rem">Clear steps, no pressure, and someone who knows the neighbourhood beside you the whole way.</p><div class="btn-row"><a class="btn" data-magnetic href="contact.html">Start with a call</a><a class="btn btn--ghost" href="listings.html">Browse listings</a></div></div>
    <ol class="steps">{"".join(f"<li><div><h3>{t}</h3><p>{d}</p></div></li>" for t, d in steps)}</ol>
  </div>
</section>
<section class="section" style="background:var(--fog)" data-theme="light">
  <div class="wrap grid-2">
    <div class="prose"><h2>First time buyers</h2><p>Buying your first home in the GTA can feel overwhelming. Serwat explains every document, every cost and every decision in plain language, and introduces you to the mortgage, legal and inspection professionals you will need.</p><p>Ask about first time buyer land transfer tax rebates, the First Home Savings Account and how much you need to save for closing costs.</p></div>
    <div class="prose"><h2>Moving up or relocating</h2><p>Coordinating a purchase and a sale at the same time takes careful timing. Serwat plans closing dates, bridge financing conversations and offer conditions so you are never caught between two homes.</p><p>Relocating to the GTA from elsewhere? Serwat can tour neighbourhoods with you virtually or in person and compare schools, commutes and lifestyle.</p></div>
  </div>
</section>
<section class="section" data-theme="light">
  <div class="wrap split"><h2 class="t-2" data-split>Buyer questions, answered.</h2>{faq_html(BUY_FAQ)}</div>
</section>'''
    return page("buy.html", "Buying a Home in the GTA | Toronto Buyer Agent | Serwat Ahmed",
                "Buy a home in Toronto or anywhere in the GTA with Serwat Ahmed, a REALTOR with over 15 years of experience. First time buyers, move up buyers and relocation clients welcome.",
                body, lds=[faq_ld(BUY_FAQ), crumbs_ld([("Home", "/"), ("Buy", "/buy.html")])], active="buy.html")

def build_sell():
    body = phero("Sell for the strongest possible result.", "A pricing strategy grounded in evidence, a home presented beautifully, and negotiation shaped by over fifteen years of experience.", [("Home", "index.html"), ("Sell", None)], "villa") + f'''
<section class="section" data-theme="light">
  <div class="wrap split">
    <div><h2 class="t-2" data-split>What Serwat does for sellers.</h2></div>
    <ol class="steps">
      <li><div><h3>Pricing study</h3><p>A written analysis of comparable sales, active competition and buyer demand in your neighbourhood, so your list price is set with evidence, not guesswork.</p></div></li>
      <li><div><h3>Preparation plan</h3><p>A walkthrough with a prioritized list of repairs, touch ups and staging that will make the biggest difference to your sale price.</p></div></li>
      <li><div><h3>Premium marketing</h3><p>Professional photography, video, floor plans, a full MLS® System launch, social promotion and direct outreach to active buyer agents.</p></div></li>
      <li><div><h3>Showings and feedback</h3><p>Organized showings, open houses where they make sense, and honest feedback after every visit.</p></div></li>
      <li><div><h3>Offer negotiation</h3><p>Clear comparison of every offer's price and terms, and firm negotiation to protect your interests through to closing.</p></div></li>
    </ol>
  </div>
</section>
<section class="section dark" id="valuation" data-theme="dark">
  <div class="wrap split">
    <div><h2 class="t-1" data-split>What is your home worth?</h2><p class="lede muted" style="margin-top:1.4rem">Request a free, no obligation home valuation. Serwat prepares every estimate personally, using recent sales on your street and in your neighbourhood, not an automated algorithm.</p></div>
    <div>{contact_form("Home valuation", valuation=True)}</div>
  </div>
</section>
<section class="section" data-theme="light">
  <div class="wrap split"><h2 class="t-2" data-split>Seller questions, answered.</h2>{faq_html(SELL_FAQ)}</div>
</section>'''
    return page("sell.html", "Sell Your Home in the GTA | Free Home Valuation | Serwat Ahmed",
                "Sell your Toronto or GTA home with Serwat Ahmed. Request a free home valuation and get a pricing, staging and marketing plan from a REALTOR with over 15 years of experience.",
                body, lds=[faq_ld(SELL_FAQ), crumbs_ld([("Home", "/"), ("Sell", "/sell.html")])], active="sell.html")

def slugify_city(c):
    return re.sub(r"[^a-z0-9]+", "-", c.lower()).strip("-")

def city_links():
    names = sorted({"Toronto" if c["slug"].startswith("toronto-") else c["name"].replace(" Township", "") for c in COMMUNITIES})
    return "".join(f'<a class="chip" href="/homes-for-sale/{slugify_city(n)}/">{n}</a>' for n in names)

def city_options():
    names = sorted({"Toronto" if c["slug"].startswith("toronto-") else c["name"].replace(" Township", "") for c in COMMUNITIES})
    return "".join(f'<option value="{n}">{n}</option>' for n in names)

def build_listings():
    price_opts = lambda label: f'<option value="">{label}</option>' + "".join(f'<option value="{v}">${v:,}</option>' for v in (300000, 500000, 750000, 1000000, 1250000, 1500000, 2000000, 3000000, 5000000))
    body = phero("Homes for sale across the GTA.", "Live listings across Toronto, Peel, York, Durham and Halton, updated through the day. Create a free account to save homes and get new listings by email.", [("Home", "index.html"), ("Listings", None)], "house_pool") + f'''
<section class="section" data-theme="light" style="padding-top:3rem">
  <div class="wrap">
    <form class="filters" id="filters">
      <div class="field"><select id="f-city" name="city"><option value="">All GTA</option>{city_options()}</select><label for="f-city">City</label></div>
      <div class="field"><select id="f-tx" name="transaction"><option value="sale">For sale</option><option value="lease">For lease</option></select><label for="f-tx">Buy or lease</label></div>
      <div class="field"><select id="f-type" name="type"><option value="">Any type</option><option value="house">House</option><option value="condo">Condo</option><option value="townhouse">Townhouse</option><option value="multi-family">Multi-family</option></select><label for="f-type">Property type</label></div>
      <div class="field"><select id="f-min" name="minPrice">{price_opts("No minimum")}</select><label for="f-min">Min price</label></div>
      <div class="field"><select id="f-max" name="maxPrice">{price_opts("No maximum")}</select><label for="f-max">Max price</label></div>
      <div class="field"><select id="f-beds" name="minBeds"><option value="">Any</option><option value="1">1+</option><option value="2">2+</option><option value="3">3+</option><option value="4">4+</option><option value="5">5+</option></select><label for="f-beds">Bedrooms</label></div>
      <div class="field"><select id="f-baths" name="minBaths"><option value="">Any</option><option value="1">1+</option><option value="2">2+</option><option value="3">3+</option><option value="4">4+</option></select><label for="f-baths">Bathrooms</label></div>
    </form>
    <div class="chips-row" style="margin:1.4rem 0 0"><span class="small muted" style="align-self:center;margin-right:.4rem">Popular</span>{"".join(f'<a class="chip" href="{u}">{n}</a>' for n, u in SHORTCUTS)}</div>
    <div class="results-bar"><p class="caps" id="count"></p></div>
    <div class="save-search" data-save-search='{{}}'></div>
    <div class="cards" id="results"></div>
    <nav class="pager" id="pager" aria-label="Pages"></nav>
  </div>
</section>
<section class="section ivory" data-theme="light"><div class="wrap center"><h2 class="t-2">Browse by city</h2><div class="chips-row" style="justify-content:center;margin-top:2rem">{city_links()}</div></div></section>'''
    js = """<script>
addEventListener("DOMContentLoaded", () => {
  const f = document.getElementById("filters"), out = document.getElementById("results"), pager = document.getElementById("pager"), count = document.getElementById("count");
  const qs = new URLSearchParams(location.search);
  for (const [k, v] of qs) { const el = f.elements[k]; if (el) el.value = v; }
  let page = parseInt(qs.get("page") || "1", 10) || 1;
  const params = () => Object.fromEntries([...new FormData(f)].filter(([, v]) => v));
  window.__currentSearch = params;
  const run = async () => {
    const p = { ...params(), page, pageSize: 24 };
    history.replaceState(null, "", "?" + new URLSearchParams(Object.entries(p).filter(([k, v]) => v && !(k === "page" && v === 1) && k !== "pageSize")));
    const data = await MLS.render(out, p);
    if (!data) return;
    count.textContent = data.total ? `${data.total.toLocaleString("en-CA")} homes found` : "";
    const pages = Math.min(40, Math.ceil((data.total || 0) / 24));
    pager.innerHTML = pages > 1 ? `${page > 1 ? '<button class="btn" data-p="-1" type="button">Previous</button>' : ""}<span class="caps">Page ${page} of ${pages}</span>${page < pages ? '<button class="btn" data-p="1" type="button">Next</button>' : ""}` : "";
  };
  pager.addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (!b) return; page += +b.dataset.p; run(); scrollTo({ top: f.offsetTop - 120, behavior: "smooth" }); });
  f.addEventListener("change", () => { page = 1; run(); });
  run();
});
</script>"""
    return page("listings.html", "GTA Homes for Sale | Toronto MLS Listings | Serwat Ahmed",
                "Search live homes for sale and for lease in Toronto, Mississauga, Vaughan, Markham, Oakville, Pickering, Whitby and across the GTA. Save homes and get new listing alerts free.",
                body, lds=[crumbs_ld([("Home", "/"), ("Listings", "/listings.html")])], active="listings.html", extra_js=js)

def build_account():
    body = f'''<section class="phero phero--short" data-theme="dark"><div class="phero__bg">{pic("lounge", "", 2000, eager=True)}</div><div class="wrap"><h1 class="t-1">My account</h1><p class="lede">Your saved homes, saved searches and recently viewed homes in one place.</p></div></section>
<section class="section" data-theme="light" data-account style="padding-top:3rem"><div class="wrap">
  <div data-signed-out>
    <div class="center" style="max-width:640px;margin:0 auto"><h2 class="t-2">Create your free account</h2>
    <p class="lede" style="margin-top:1.2rem">Members can save homes, save searches with new-listing email alerts, see every home they have viewed and keep private notes.</p>
    <div class="btn-row"><button class="btn btn--solid" type="button" data-open-auth>Sign in or create account</button></div></div>
  </div>
  <div data-signed-in hidden>
    <h2 class="t-3" data-hello></h2>
    <div class="tabs" role="tablist"><button type="button" role="tab" data-tab="favourites">Saved homes</button><button type="button" role="tab" data-tab="searches">Saved searches</button><button type="button" role="tab" data-tab="history">Recently viewed</button><button type="button" role="tab" data-tab="settings">Settings</button></div>
    <div data-panel></div>
  </div>
</div></section>'''
    return page("account.html", "My account | Serwat Ahmed Real Estate", "Your saved homes, saved searches and listing alerts on soldbyserwat.com.", body, noindex=True, extra_js='<script src="assets/js/account.js?v=' + VER + '" defer></script>')

def build_shell():
    page("_shell.html", "__TITLE__", "__DESC__", "<!--BODY-->", root="/")

def build_listing_detail():
    body = f'''<section class="phero" data-theme="dark" style="padding-bottom:3rem">
  <div class="wrap"><nav aria-label="Breadcrumb"><ol class="crumbs"><li><a href="index.html">Home</a></li><li><a href="listings.html">Listings</a></li><li aria-current="page" id="crumb">Listing</li></ol></nav>
  <h1 class="t-2" id="l-title">Loading listing...</h1><p class="lede" id="l-sub"></p></div>
</section>
<section class="section" data-theme="light" style="padding-top:3rem">
  <div class="wrap listing-hero">
    <div class="gallery"><div class="gallery__main" id="l-main"></div><div class="gallery__thumbs" id="l-thumbs"></div></div>
    <div>
      <div class="card__price" id="l-price" style="margin-top:0;font-size:2.6rem"></div>
      <dl class="facts" id="l-facts" style="margin:1.6rem 0"></dl>
      <div class="prose"><p id="l-remarks"></p></div>
      <div class="btn-row"><a class="btn" data-magnetic id="l-book" href="contact.html">Book a showing</a><a class="btn btn--ghost" href="listings.html">Back to listings</a></div>
      <p class="mls-note" id="l-brokerage"></p>
    </div>
  </div>
</section>'''
    js = '''<script defer>
addEventListener("DOMContentLoaded", async () => {
  const id = new URLSearchParams(location.search).get("id");
  const $ = (i) => document.getElementById(i);
  const l = id ? await MLS.get(id).catch(() => null) : null;
  if (!l) { $("l-title").textContent = "This listing is no longer available."; $("l-sub").textContent = "It may have sold or been removed. Browse current homes for sale instead."; return; }
  document.title = `${l.address}, ${l.city} | Serwat Ahmed`;
  $("crumb").textContent = l.address; $("l-title").textContent = l.address; $("l-sub").textContent = `${l.city}${l.community ? ", " + l.community : ""}`;
  $("l-price").textContent = MLS.money(l.price);
  const facts = [["Bedrooms", l.beds], ["Bathrooms", l.baths], ["Type", l.type], ["Size (sq ft)", l.sqft], ["MLS® number", l.sample ? "Sample preview" : l.id]].filter(([, v]) => v);
  $("l-facts").innerHTML = facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${MLS.esc(v)}</dd></div>`).join("");
  $("l-remarks").textContent = l.remarks || "";
  $("l-book").href = `contact.html?listing=${encodeURIComponent(l.address)}`;
  if (l.listOffice) $("l-brokerage").textContent = `Listing courtesy of ${l.listOffice}.`;
  const main = $("l-main"), thumbs = $("l-thumbs");
  if (l.photos && l.photos.length) {
    const show = (i) => { main.innerHTML = `<img src="${MLS.esc(l.photos[i])}" alt="Photo ${i + 1} of ${MLS.esc(l.address)}">`; [...thumbs.children].forEach((b, j) => b.setAttribute("aria-current", i === j)); };
    thumbs.innerHTML = l.photos.slice(0, 10).map((p, i) => `<button type="button" aria-label="Show photo ${i + 1}"><img src="${MLS.esc(p)}" alt="" loading="lazy"></button>`).join("");
    [...thumbs.children].forEach((b, i) => b.addEventListener("click", () => show(i)));
    show(0);
  } else { main.innerHTML = MLS.artSVG(l.art); }
});
</script>'''
    return page("listing.html", "Listing Details | Serwat Ahmed, GTA REALTOR",
                "Details, photos and showing requests for GTA homes for sale with Serwat Ahmed.", body, noindex=True, extra_js=js)

def community_faqs(c):
    n = c["name"]
    return [
        (f"What are the best neighbourhoods in {n}?", f"Popular areas in {n} include {', '.join(c['hoods'][:5])} and {c['hoods'][5] if len(c['hoods'])>5 else c['hoods'][-1]}. The best fit depends on your budget, schools, commute and the style of home you want, and Serwat can help you compare them."),
        (f"What kinds of homes are for sale in {n}?", c["homes"]),
        (f"How do people commute from {n}?", c["move"]),
        (f"Can Serwat Ahmed help me buy or sell in {n}?", f"Yes. Serwat is a GTA REALTOR with {SITE['years']} years of experience and works with buyers and sellers in {n} and across Toronto, Peel, York, Durham and Halton."),
    ]

def build_communities():
    blocks = []
    for k, r in REGIONS.items():
        towns = [c for c in COMMUNITIES if c["region"] == k]
        rows = "".join(f'<li><a href="communities/{c["slug"]}.html"><span class="tn">{c["name"]}</span><span class="td">{c["short"]}</span></a></li>' for c in towns)
        blocks.append(f'<div class="region-block" id="{k}"><div><h2 data-split>{r["name"]}</h2><p class="muted" style="margin-top:1rem;max-width:34ch">{r["blurb"]}</p></div><ul class="towns">{rows}</ul></div>')
    body = phero("GTA communities.", "Neighbourhood guides for every part of the Greater Toronto Area Serwat serves, from downtown Toronto to the shores of Lake Simcoe.", [("Home", "index.html"), ("Communities", None)], "sky_lake") + f'<section class="section" data-theme="light"><div class="wrap">{"".join(blocks)}</div></section>'
    page("communities.html", "GTA Neighbourhood Guides | Toronto, Peel, York, Durham, Halton | Serwat Ahmed",
         "Explore neighbourhood guides for Toronto, Mississauga, Brampton, Vaughan, Markham, Oakville, Burlington, Pickering, Whitby and every community across the Greater Toronto Area.",
         body, lds=[crumbs_ld([("Home", "/"), ("Communities", "/communities.html")])], active="communities.html")

    for c in COMMUNITIES:
        n = c["name"]
        city = "Toronto" if c["slug"].startswith("toronto-") else n.replace(" Township", "")
        faqs = community_faqs(c)
        siblings = [s for s in COMMUNITIES if s["region"] == c["region"] and s["slug"] != c["slug"]][:6]
        sib = "".join(f'<li><a href="{s["slug"]}.html"><span class="tn">{s["name"]}</span><span class="td">{s["short"]}</span></a></li>' for s in siblings)
        chips = "".join(f"<li>{esc(h)}</li>" for h in c["hoods"])
        body = phero(f"Homes for sale in {n}.", c["intro"], [("Home", "index.html"), ("Communities", "communities.html"), (n, None)], REGION_IMG[c["region"]][[x["slug"] for x in COMMUNITIES if x["region"] == c["region"]].index(c["slug"]) % len(REGION_IMG[c["region"]])], root="../") + f'''
<section class="section" data-theme="light">
  <div class="wrap split">
    <div><h2 class="t-2" data-split>Living in {n}.</h2></div>
    <div class="prose">
      <p>{c['life']}</p>
      <h3>Neighbourhoods</h3>
      <ul class="chips">{chips}</ul>
      <h3>Homes you will find</h3>
      <p>{c['homes']}</p>
      <h3>Getting around</h3>
      <p>{c['move']}</p>
      <div class="btn-row"><a class="btn" data-magnetic href="../contact.html">Talk to Serwat about {n}</a><a class="btn btn--ghost" href="../sell.html#valuation">Value my {n} home</a></div>
    </div>
  </div>
</section>
<section class="section dark" data-theme="dark">
  <div class="wrap">
    <div style="display:flex;justify-content:space-between;align-items:end;gap:2rem;flex-wrap:wrap;margin-bottom:2.6rem"><h2 class="t-2" data-split>Listings in {n}.</h2><a class="btn" href="/homes-for-sale/{slugify_city(city)}/">All homes for sale in {city}</a></div>
    <div class="cards" data-listings='{json.dumps({"city": city, "limit": 6})}'></div>
    <p class="mls-note" data-mls-note></p>
    <div class="save-search" data-save-search='{json.dumps({"city": city, "transaction": "sale"})}'></div>
  </div>
</section>
<section class="section" data-theme="light">
  <div class="wrap split"><h2 class="t-2" data-split>{n} real estate questions.</h2>{faq_html(faqs)}</div>
</section>
<section class="section" style="background:var(--fog);padding-top:4rem" data-theme="light">
  <div class="wrap"><h2 class="t-3" style="margin-bottom:1rem">Nearby in {REGIONS[c['region']]['name']}</h2><ul class="towns">{sib}</ul></div>
</section>'''
        place = {"@context": "https://schema.org", "@type": "Place", "name": f"{n}, Ontario", "containedInPlace": {"@type": "AdministrativeArea", "name": REGIONS[c["region"]]["name"]}}
        page(f"communities/{c['slug']}.html", f"{n} Homes for Sale and Real Estate Guide | Serwat Ahmed, REALTOR",
             f"Buying or selling in {n}? Neighbourhoods, home types, commuting and listings in {n}, with GTA REALTOR Serwat Ahmed. {c['short']} and more.",
             body, root="../", lds=[faq_ld(faqs), place, crumbs_ld([("Home", "/"), ("Communities", "/communities.html"), (n, f"/communities/{c['slug']}.html")])],
             active="communities.html", extra_js='')

def build_contact():
    body = phero("Let's talk.", "Call, email or send a message. Serwat personally replies to every enquiry, usually within one business day.", [("Home", "index.html"), ("Contact", None)], "house_night") + f'''
<section class="section" data-theme="light">
  <div class="wrap split">
    <div class="prose">
      <h2>Reach Serwat directly</h2>
      <p><a class="link t-3" href="{tel()}">{SITE['phone']}</a></p>
      {"<p>" + mail("", "link") + "</p>" if SITE["email"] else ""}
      <h3>Follow Serwat</h3>
      {socials("social social--dark")}
      <h3>Brokerage</h3>
      <p>{SITE['brokerage']}, {SITE['brokerage_type']}<br>{SITE['brokerage_address']}</p>
      <h3>Areas served</h3>
      <p>Toronto, Mississauga, Brampton, Caledon, Vaughan, Markham, Richmond Hill, Aurora, Newmarket, King, Whitchurch-Stouffville, East Gwillimbury, Georgina, Pickering, Ajax, Whitby, Oshawa, Clarington, Uxbridge, Scugog, Brock, Oakville, Burlington, Milton and Halton Hills.</p>
    </div>
    <div>{contact_form("Contact")}</div>
  </div>
</section>
<script>addEventListener("DOMContentLoaded",()=>{{const l=new URLSearchParams(location.search).get("listing");if(l){{const m=document.querySelector("textarea[name=message]");m.value="I would like to book a showing for "+l+".";}}}});</script>'''
    return page("contact.html", "Contact Serwat Ahmed | GTA REALTOR | Book a Call",
                "Contact Serwat Ahmed, GTA REALTOR, to buy or sell a home in Toronto, Peel, York, Durham or Halton. Call, email or send a message.",
                body, lds=[crumbs_ld([("Home", "/"), ("Contact", "/contact.html")])], active="contact.html")

def build_privacy():
    body = phero("Privacy policy.", "How personal information shared through this website is collected, used and protected.", [("Home", "index.html"), ("Privacy", None)], "towers") + f'''
<section class="section" data-theme="light"><div class="wrap prose" style="max-width:780px">
<p>Last updated {date.today().strftime("%B %d, %Y").replace(" 0", " ")}.</p>
<h3>What is collected</h3><p>When you submit a form on this website, we collect the information you choose to provide, such as your name, email address, phone number, property address and message.</p>
<h3>How it is used</h3><p>Your information is used only to respond to your enquiry and to provide the real estate services you request. It is never sold. It may be shared with {SITE['brokerage']} as required for record keeping under Ontario real estate regulations.</p>
<h3>Consent and your choices</h3><p>By submitting a form you consent to being contacted about your enquiry. You may withdraw consent or ask to see, correct or delete your information at any time by contacting {SITE['name']} at {SITE['phone']}{mail(" or ", "link")}.</p>
<h3>Cookies and analytics</h3><p>This website uses Google Analytics to understand how visitors find and use the site, such as which pages are viewed and how long visits last. Google Analytics uses cookies and collects information such as your approximate location, device and browser. It does not give us your name or contact details. You can opt out at any time with the <a class="link" href="https://tools.google.com/dlpage/gaoptout" rel="noopener" target="_blank">Google Analytics opt out browser add on</a> or by blocking cookies in your browser.</p>
<h3>Member accounts</h3><p>If you create a free account, we keep your email address, your name, any phone number you add, and the homes, searches and notes you save, so these features work for you. If you turn on listing alerts, we email you new homes that match your saved searches. Every alert has an unsubscribe link, and you can delete your account and everything saved with it at any time from your account settings.</p>
<h3>Listing data and your IP address</h3><p>Listings on this website come from the listing brokerages through our listings provider, HouseMe. When you view a page that shows listings, your IP address is shared with HouseMe for security, so that it can block spam and automated copying without affecting real visitors. HouseMe does not receive your name, email address or any other details you give us. Listing information is deemed reliable but not guaranteed, is intended for consumers' personal, non commercial use, and may not be used for any purpose other than identifying properties consumers may be interested in buying or leasing.</p>
<h3>Email delivery</h3><p>Messages you send through this website, sign in codes and listing alerts are delivered through our email provider, Resend, which processes your email address only to deliver these messages.</p>
<h3>Questions</h3><p>Contact {SITE['name']} at {SITE['phone']}{mail(" or ", "link")}.</p>
</div></section>'''
    return page("privacy.html", "Privacy Policy | Serwat Ahmed Real Estate", "How Serwat Ahmed Real Estate collects, uses and protects personal information shared through this website.", body)

def build_404():
    body = phero("This page has moved.", "The page you were looking for is not here. Try the home page, browse listings or explore GTA communities.", [("Home", "index.html"), ("Not found", None)], "map") + '<section class="section" data-theme="light"><div class="wrap btn-row"><a class="btn" href="index.html">Go to the home page</a><a class="btn btn--ghost" href="listings.html">Browse listings</a><a class="btn btn--ghost" href="communities.html">GTA communities</a></div></section>'
    # 404 pages are served at any depth on GitHub Pages, so use absolute paths
    page("404.html", "Page not found | Serwat Ahmed", "The page you requested could not be found.", body.replace('href="', 'href="/').replace('href="/http', 'href="http'), root="/", noindex=True)

def build_meta(urls):
    sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    for u in urls:
        pr = "1.0" if u.endswith("/") else ("0.8" if "/communities/" in u else "0.9")
        sm += f"  <url><loc>{u}</loc><lastmod>{TODAY}</lastmod><priority>{pr}</priority></url>\n"
    sm += "</urlset>\n"
    open(os.path.join(OUT, "sitemap.xml"), "w").write(sm)
    open(os.path.join(OUT, "robots.txt"), "w").write(f"User-agent: *\nAllow: /\nDisallow: /listing.html\nDisallow: /api/\nDisallow: /account.html\n\nSitemap: {SITE['url']}/sitemap.xml\nSitemap: {SITE['url']}/sitemap-listings.xml\n")
    open(os.path.join(OUT, "site.webmanifest"), "w").write(json.dumps({"name": f"{SITE['name']} Real Estate", "short_name": SITE["name"], "start_url": "/", "display": "standalone", "background_color": "#0f2529", "theme_color": "#0f2529", "icons": [{"src": "/assets/img/favicon.svg", "sizes": "any", "type": "image/svg+xml"}]}, indent=2))
    open(os.path.join(OUT, ".nojekyll"), "w").write("")
    host = SITE["url"].replace("https://", "").replace("http://", "")
    if "YOUR-DOMAIN" not in host:
        open(os.path.join(OUT, "CNAME"), "w").write(host + "\n")
    open(os.path.join(OUT, "assets/img/favicon.svg"), "w").write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="6" fill="#0f2529"/><text x="32" y="43" text-anchor="middle" font-family="Didot, Bodoni Moda, serif" font-size="30" fill="#7fb3a3">SA</text></svg>')

LEASE_FAQ = [
    ("Which lease form is used for residential rentals in Ontario?", "Most residential tenancies in Ontario must use the province's Standard Form of Lease. Serwat prepares it with you and explains each section, including any additional terms, before anyone signs."),
    ("What do landlords usually ask tenants for?", "Most landlords ask for a rental application, a credit report, an employment letter or proof of income, recent pay stubs and references. Having these ready helps tenants compete for the best units."),
    ("Can you help me lease out my condo or house?", "Yes. Serwat prices the rental, markets it, screens applicants, arranges showings and prepares the lease, so landlords can choose a qualified tenant with confidence."),
    ("Do you handle commercial leases too?", "Yes. Serwat helps business owners find and negotiate retail, office and industrial space, and helps property owners lease their commercial units."),
]
PRECON_FAQ = [
    ("Is there a cooling off period when buying a new condo in Ontario?", "Buyers of new condominium units from a builder in Ontario generally have a 10 day period to cancel the agreement after receiving the disclosure statement and the signed agreement. Your lawyer will confirm the exact dates for your purchase."),
    ("Are new homes covered by a warranty?", "New homes and condominiums in Ontario are generally covered by the provincial new home warranty program administered by Tarion. Serwat and your lawyer will walk through what is covered for your purchase."),
    ("How do pre-construction deposits work?", "Builders usually spread the deposit across several payments over the construction period. Serwat reviews the deposit schedule with you and makes sure it fits your finances before you commit."),
    ("Can I sell my pre-construction unit before it is finished?", "Many buyers sell through an assignment before closing, but each builder sets its own rules and fees. Serwat checks the assignment clause in your agreement before you buy and can market an assignment for you later."),
]
COMM_FAQ = [
    ("What types of commercial property do you work with?", "Serwat works with retail, office, industrial, mixed use and investment properties, for both purchases and leases, across the GTA."),
    ("What should I check before buying a commercial property?", "Key checks usually include zoning and permitted uses, existing leases and tenant history, building condition, environmental reports and financing terms. Serwat coordinates these with your lawyer, lender and inspectors."),
    ("How is a commercial lease different from a residential one?", "Commercial leases are negotiated more freely and often include costs beyond base rent, such as property taxes, maintenance and insurance. Serwat explains every term and negotiates on your behalf."),
    ("Can you help me find space for my business?", "Yes. Tell Serwat your preferred location, size, budget and timing, and Serwat will shortlist suitable spaces, arrange viewings and handle the negotiation."),
]

SERVICES = [
    ("Buying", "buy.html", "Resale homes and condominiums across the GTA, with a mortgage advisor, lawyer and inspector ready when you are."),
    ("Selling", "sell.html", "Pricing, staging and marketing that present your home at its best and negotiation that protects your result."),
    ("Leasing", "lease.html", "For tenants and landlords, residential and commercial, from pricing a rental to signing the lease."),
    ("Pre-construction", "pre-construction.html", "New condominiums and homes from GTA builders, with agreements reviewed before you commit."),
    ("Commercial", "commercial.html", "Retail, office, industrial and investment property to buy, sell or lease."),
]

def service_page(path, title, h1, lede, intro_h, intro, steps, faqs, desc, art="towers"):
    body = phero(h1, lede, [("Home", "index.html"), ("Services", "services.html"), (title, None)], art) + f"""
<section class="section" data-theme="light">
  <div class="wrap split">
    <div><h2 class="t-2" data-split>{intro_h}</h2><p class="muted" style="margin-top:1rem">{intro}</p><div class="btn-row"><a class="btn" data-magnetic href="contact.html">Talk to Serwat</a><a class="btn btn--ghost" href="{tel()}">Call {SITE['phone']}</a></div></div>
    <ol class="steps">{"".join(f"<li><div><h3>{t}</h3><p>{d}</p></div></li>" for t, d in steps)}</ol>
  </div>
</section>
<section class="section dark" data-theme="dark">
  <div class="wrap split"><h2 class="t-2" data-split>Your team for every step.</h2><div class="prose"><p>Serwat works with an experienced mortgage advisor, a real estate lawyer, home inspectors and a professional stager, so each part of your transaction is handled by someone who does it every day. Service is available in English, Urdu and Hindi.</p></div></div>
</section>
<section class="section" data-theme="light">
  <div class="wrap split"><h2 class="t-2" data-split>{title} questions, answered.</h2>{faq_html(faqs)}</div>
</section>"""
    svc_ld = {"@context": "https://schema.org", "@type": "Service", "serviceType": f"{title} real estate", "provider": {"@id": SITE["url"] + "/#agent"}, "areaServed": "Greater Toronto Area, Ontario"}
    return page(path, f"{title} Real Estate in the GTA | {SITE['name']}, {SITE['brokerage']}", desc, body,
                lds=[faq_ld(faqs), svc_ld, crumbs_ld([("Home", "/"), ("Services", "/services.html"), (title, "/" + path)])], active="services.html")

def build_services():
    rows = "".join(f'<li><a href="{h}"><span class="tn">{n}</span><span class="td">{d}</span></a></li>' for n, h, d in SERVICES)
    body = phero("Real estate services across the GTA.", f"Resale, pre-construction, leasing and commercial. Over 15 years of experience, a trusted team, and service in English, Urdu and Hindi.", [("Home", "index.html"), ("Services", None)], "house") + f"""
<section class="section" data-theme="light"><div class="wrap"><ul class="towns">{rows}</ul></div></section>"""
    urls = [page("services.html", f"Real Estate Services in the GTA | Buy, Sell, Lease, Pre-construction, Commercial | {SITE['name']}",
                 f"{SITE['name']} helps GTA clients buy, sell and lease resale, pre-construction and commercial property, with over 15 years of experience and service in English, Urdu and Hindi.",
                 body, lds=[crumbs_ld([("Home", "/"), ("Services", "/services.html")])], active="services.html")]
    urls.append(service_page("lease.html", "Leasing", "Lease with confidence.",
        "Helping tenants find the right place and landlords find the right tenant, for homes, condominiums and commercial space across the GTA.",
        "Leasing, done properly.", "Whether you are renting your first apartment, leasing out an investment condo or looking for space for your business, Serwat handles the details so the lease works for you.",
        [("Set the goal", "For tenants: budget, location, move in date and must haves. For landlords: rent, ideal tenant and lease terms."),
         ("Search or market", "Tenants get early access to suitable listings. Landlords get professional photos, an MLS® System listing and organized showings."),
         ("Review applications", "Credit reports, employment and income verification and references reviewed carefully, so landlords choose with confidence."),
         ("Sign the lease", "The Ontario Standard Form of Lease prepared and explained, with deposits and key handover arranged.")],
        LEASE_FAQ, f"Lease a home, condo or commercial space in Toronto and the GTA with {SITE['name']}. Help for tenants and landlords from a REALTOR with over 15 years of experience.", "house"))
    urls.append(service_page("pre-construction.html", "Pre-construction", "Buy new, buy smart.",
        "New condominiums, townhomes and detached homes from GTA builders, with every agreement reviewed before you commit.",
        "Pre-construction, without the guesswork.", "Buying from a builder is different from buying resale. Serwat helps you compare projects, understand deposit schedules and review the agreement with your lawyer during the cooling off period.",
        [("Choose the right project", "Builder track record, location, floor plan, price per square foot and expected completion compared side by side."),
         ("Plan the deposits", "A deposit schedule that fits your finances, with your mortgage advisor involved from the start."),
         ("Review the agreement", "The agreement of purchase and sale, disclosure documents and assignment terms reviewed with your lawyer."),
         ("Through to closing", "Updates through construction, the pre-delivery inspection and final closing, or an assignment sale if your plans change.")],
        PRECON_FAQ, f"Buy pre-construction condos and new homes in Toronto and the GTA with {SITE['name']}. Project comparisons, deposit planning and agreement reviews.", "sky_pano"))
    urls.append(service_page("commercial.html", "Commercial", "Commercial property, handled with care.",
        "Retail, office, industrial and investment property to buy, sell or lease across the Greater Toronto Area.",
        "Commercial real estate for owners and businesses.", "From a first storefront to an investment building, Serwat helps business owners and investors find, evaluate and negotiate commercial property.",
        [("Define the requirements", "Use, size, location, budget, zoning and timing agreed before the search begins."),
         ("Find and evaluate", "On and off market opportunities reviewed for zoning, condition, income and lease terms."),
         ("Negotiate the deal", "Price, rent, incentives and conditions negotiated to protect your business or investment."),
         ("Close with your team", "Lawyer, lender and inspectors coordinated through due diligence and closing.")],
        COMM_FAQ, f"Buy, sell or lease commercial property in Toronto and the GTA with {SITE['name']}: retail, office, industrial and investment properties.", "lobby"))
    return urls

if __name__ == "__main__":
    urls = [build_home(), build_about(), build_buy(), build_sell(), build_listings(), build_contact()]
    build_communities()
    urls.append(SITE["url"] + "/communities.html")
    urls += [f"{SITE['url']}/communities/{c['slug']}.html" for c in COMMUNITIES]
    urls += build_services()
    build_account(); build_shell(); build_privacy(); build_404()
    comm_out = [dict(slug=c["slug"], name=c["name"], region=c["region"], city=("Toronto" if c["slug"].startswith("toronto-") else c["name"].replace(" Township", "")), intro=c["intro"], hoods=c["hoods"]) for c in COMMUNITIES]
    open(os.path.join(os.path.dirname(__file__), "..", "src", "communities.json"), "w").write(json.dumps(comm_out, indent=1))
    urls.append(SITE["url"] + "/privacy.html")
    build_meta(urls)
    print(f"Built {len(urls) + 2} pages into docs/")
