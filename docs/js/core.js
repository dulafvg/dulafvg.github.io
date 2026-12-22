/* Dulà: utilità, serate, consiglio della sera, avatar, grafiche. */
(function () {
  const D = (window.D = {});
  // Radice del sito: vale anche quando la pagina aperta è /s/serata/ o /capodanno/.
  D.ROOT = new URL('../', document.currentScript.src).href;
  D.$ = (s, r = document) => r.querySelector(s);
  D.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  D.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  D.RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad = n => String(n).padStart(2, '0');
  D.dk = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  D.addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  D.noon = s => new Date(s + 'T12:00:00');
  D.hsh = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  D.cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  D.norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  D.now = () => new Date();
  D.tonight = () => { const n = D.now(); return D.dk(n.getHours() < 6 ? D.addD(n, -1) : n); };
  D.monthKey = (d = D.now()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-01';
  D.MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  D.monthName = mk => D.MONTHS[+mk.slice(5, 7) - 1];
  D.fmtDay = key => D.noon(key).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  D.fmtShort = key => D.noon(key).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
  D.fmtTime = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
  // Le notti che contano: nome breve, come si dice, indirizzo della pagina. Le stesse stanno in scraper/pagine.py.
  D.SPECIAL = {
    '12-24': ['Vigilia', 'la Vigilia', 'vigilia'], '12-25': ['Natale', 'a Natale', 'natale'], '12-26': ['Santo Stefano', 'a Santo Stefano', 'santo-stefano'],
    '12-31': ['Capodanno', 'a Capodanno', 'capodanno'], '01-05': ['Befana', 'la notte della Befana', 'befana'], '02-14': ['San Valentino', 'a San Valentino', 'san-valentino'],
    '08-15': ['Ferragosto', 'a Ferragosto', 'ferragosto'], '10-31': ['Halloween', 'ad Halloween', 'halloween'],
  };
  D.slugNight = slug => {
    const md = Object.keys(D.SPECIAL).find(k => D.SPECIAL[k][2] === slug); if (!md) return null;
    const t = D.tonight(), y = +t.slice(0, 4); return (y + '-' + md >= t ? y : y + 1) + '-' + md;
  };
  D.nightLabel = key => { const t = D.tonight(); if (key === t) return 'stasera'; if (key === D.dk(D.addD(D.noon(t), 1))) return 'domani'; return D.fmtDay(key); };
  D.km = (a, b) => { const r = Math.PI / 180, x = (b[0] - a[0]) * r, y = (b[1] - a[1]) * r, s = Math.sin(x / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(y / 2) ** 2; return 12742 * Math.asin(Math.sqrt(s)); };
  D.daysLeftInMonth = () => { const n = D.now(); return new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate() - n.getDate(); };

  D.GENRES = { reg: 'Reggaeton', lat: 'Latino', hip: 'Hip hop e trap', tek: 'Techno', com: 'Commerciale', hou: 'House', afr: 'Afro', rev: 'Anni 90-2000', und: 'Underground', liv: 'Live', ape: 'Aperitivo', pia: 'Feste in piazza', clu: 'Club' };
  D.PICK = ['reg', 'lat', 'hip', 'tek', 'com', 'hou', 'afr', 'rev', 'liv', 'ape', 'pia'];
  D.KIND = { clu: ['Club', '#dcff4f'], liv: ['Live', '#ff86bb'], ape: ['Aperitivo', '#9fd8ff'], pia: ['Piazza', '#ffb877'] };
  D.AGES = { '14-15': 14, '16-17': 16, '18+': 18 };
  D.PROV = { UD: 'Udine', PN: 'Pordenone', GO: 'Gorizia', TS: 'Trieste', VE: 'Venezia' };

  /* ---------- dati ---------- */
  D.venueFromArr = (id, a) => ({ id, name: a[0], town: a[1], prov: a[2], lat: a[3], lon: a[4], type: a[5], verify: !!a[6], addr: a[7] || '' });
  D.venueFromRow = r => ({ id: r.id, name: r.name, town: r.town, prov: r.prov, lat: r.lat, lon: r.lon, type: r.kind, verify: r.to_verify, addr: r.address || '' });
  const fin = e => { e.t = e.timed ? D.fmtTime(e.start) : ''; return e; };
  D.eventFromArr = a => fin({ id: a[0], v: a[1], title: a[2], night: a[3], start: new Date(a[4]), end: new Date(a[5]), timed: !!a[6], g: a[7] ? a[7].split(' ') : [], kind: a[8], age: a[9] || 0, price: a[10] || '', note: a[11] || '', x: !!a[12] });
  D.eventFromRow = r => fin({ id: r.id, v: r.venue_id, title: r.title, night: r.night, start: new Date(r.starts_at), end: new Date(r.ends_at), timed: r.time_confirmed, g: r.genres || [], kind: r.kind, age: r.min_age || 0, price: r.price || '', note: r.note || '', x: r.cancelled });

  D.mapsUrl = v => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent([v.name, v.addr, v.town].filter(Boolean).join(', '));
  D.ageTag = e => e.age ? `<span class="tag a${e.age}">${e.age}+</span>` : '';
  D.shortPrice = p => !p ? '' : p.length > 26 ? p.split(/[;,]/)[0] : p;
  D.isFree = p => /gratis|libero|omaggio|free/i.test(p || '');

  /* ---------- consiglio della sera ----------
     Punti: generi che ti piacciono, locali dove torni, amici che ci vanno, distanza, ingresso gratis.
     Impara da quello che fai: apri +0,3, Ci vado +1,5, check-in +2,5, condividi +0,8, Non fa per me -1,5. */
  D.myAge = p => D.AGES[p && p.age_band] || 18;
  D.allowed = (e, p) => !e.age || D.myAge(p) >= e.age;
  D.dist = (v, p, towns) => { const h = towns[p && p.home_town] || towns.Udine; return v ? Math.round(D.km(h, [v.lat, v.lon]) * 1.25) : 0; };
  D.score = (e, ctx) => {
    const { me, venues, towns, friendsOn, visits } = ctx, v = venues[e.v], taste = (me && me.taste) || {}, tg = taste.g || {}, tv = taste.v || {};
    const likes = (me && me.likes) || [], why = [];
    let s = 0;
    const liked = e.g.filter(g => likes.includes(g) || (g === 'clu' && likes.some(l => ['com', 'hou', 'tek', 'reg'].includes(l))));
    if (liked.length) { s += 3; why.push('Ti piace: ' + D.GENRES[liked.find(g => g !== 'clu') || liked[0]].toLowerCase()); }
    s += Math.max(-4, Math.min(4, e.g.reduce((a, g) => a + (tg[g] || 0), 0)));
    const vis = visits[e.v] || 0;
    s += Math.min(6, vis * 1.6 + (tv[e.v] || 0));
    if (vis >= 2) why.push(`Ci hai fatto ${vis} check-in`);
    const fr = friendsOn(e.id);
    if (fr.length) { s += Math.min(3, fr.length) * 1.3; why.unshift(fr.length === 1 ? `Ci va ${fr[0]}` : `Ci vanno ${fr[0]} e ${fr.length === 2 ? fr[1] : 'altri ' + (fr.length - 1)}`); }
    const n = (ctx.counts && ctx.counts[e.id]) || 0;
    if (n) { s += Math.min(3, n / 4); why.push(`Ci vanno in ${n}`); }
    if (e.timed) s += 0.8;
    if (e.price) s += 0.3;
    // Finché non sappiamo da dove parti, la distanza non conta.
    const known = !!(me && towns[me.home_town]), d = D.dist(v, me, towns), rad = (me && me.radius_km) || 40;
    if (known) { s -= d / 22; if (d > rad) s -= (d - rad) / 8; if (d <= rad) why.push(`A ${d} km da ${me.home_town}`); }
    if (D.isFree(e.price)) { s += 0.6; why.push('Ingresso gratis'); }
    if (!e.age && D.myAge(me) < 18) s -= 1.2;
    return { e, s, why: why.slice(0, 3), d };
  };
  D.recommend = (events, ctx, night) => {
    const now = D.now();
    const pool = events.filter(e => e.night === night && !e.x && e.end > now && D.allowed(e, ctx.me) && !ctx.dismissed[e.id] && ctx.venues[e.v]);
    const sc = pool.map(e => D.score(e, ctx)).sort((a, b) => b.s - a.s), used = new Set(), out = [];
    for (const r of sc) { if (used.has(r.e.v)) continue; used.add(r.e.v); out.push(r); if (out.length === 3) break; }
    return out;
  };
  D.startsIn = e => {
    const m = Math.round((e.start - D.now()) / 60000);
    if (!e.timed) return 'Orario da confermare';
    if (e.start <= D.now() && e.end > D.now()) return 'In corso adesso';
    if (m < 60) return `Inizia tra ${m} min`;
    if (m < 60 * 20) { const h = Math.floor(m / 60), mm = m % 60; return `Inizia tra ${h} h${mm ? ' e ' + mm + ' min' : ''}`; }
    return `${D.cap(D.nightLabel(e.night))} alle ${e.t}`;
  };

  /* ---------- avatar: figura intera, si veste pezzo per pezzo ---------- */
  const INK = '#1e0716', LIME = '#dcff4f', CREAM = '#fff0f5';
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  D.mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const lum = c => { const [r, g, b] = rgb(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  D.SKIN = ['#f8d9c6', '#e8b48f', '#c58a5e', '#8a5638', '#57351f', '#fde6d8', '#d99d70', '#3d2416'];
  D.SKIN_ORD = [5, 0, 1, 6, 2, 3, 4, 7];
  D.HAIRC = ['#24130c', '#6a3a1c', '#c8893a', '#ecd28c', '#ff86bb', '#dcff4f', '#9fd8ff', '#f4f0ee', '#a8442a', '#7b5cff'];
  D.CLOTH = ['#dcff4f', '#ff86bb', '#9fd8ff', '#ffb877', '#fff0f5', '#1e0716', '#e5484d', '#3f63c7', '#2f7d5b', '#8d93a0', '#d8c3a0', '#7b5cff'];
  D.BGC = ['#4d1c40', '#ff86bb', '#dcff4f', '#9fd8ff', '#ffb877', '#3a132e', '#7b5cff', '#e5484d', '#2f7d5b', '#fff0f5'];
  D.AVA = {
    h: ['Corti', 'Lunghi', 'Ricci', 'Raccolti', 'Rasati', 'Cresta', 'Caschetto', 'Treccine', 'Afro', 'Spettinati', 'Coda', 'Pelato'],
    ey: ['Puntini', 'Grandi', 'Felici', 'Occhiolino', 'Ciglia', 'Assonnati'],
    br: ['Niente', 'Dritte', 'Arcuate', 'Spesse', 'Alzate'],
    mo: ['Sorriso', 'Risata', 'Seria', 'Linguaccia', 'Mezzo sorriso', 'Stupita'],
    fh: ['Niente', 'Baffi', 'Pizzetto', 'Barba corta', 'Barba'],
    tp: ['Maglietta', 'Felpa con cappuccio', 'Felpa', 'Giacca', 'Piumino', 'Camicia', 'Canotta', 'Top corto', 'A righe'],
    bt: ['Jeans', 'Cargo', 'Tuta', 'Pantaloncini', 'Gonna', 'Larghi'],
    so: ['Sneakers', 'Suola alta', 'Anfibi', 'Alte'],
    ht: ['Niente', 'Cappellino', 'Berretto', 'Cuffie', 'Bandana', 'Pescatore'],
    gl: ['Niente', 'Tondi', 'Da sole', 'Squadrati', 'A cuore'],
    jw: ['Niente', 'Orecchino', 'Cerchi', 'Piercing', 'Glitter', 'Catenina', 'Lentiggini', 'Guance'],
  };
  const AVA0 = { sk: 0, h: 0, hc: 0, sh: 0, bg: 0, ey: 0, br: 0, mo: 0, fh: 0, tp: 0, bt: 0, bc: 7, so: 0, soc: 4, ht: 0, gl: 0, jw: 0, xc: 2 };
  const PAL = { sk: 'SKIN', hc: 'HAIRC', sh: 'CLOTH', bc: 'CLOTH', soc: 'CLOTH', xc: 'CLOTH', bg: 'BGC' };
  D.avaCount = k => (PAL[k] ? D[PAL[k]] : D.AVA[k]).length;
  const md = (v, n) => (((v | 0) % n) + n) % n;
  // Gli avatar di prima avevano un solo accessorio (ac): lo spostiamo nel posto nuovo, il resto prende jeans e sneakers.
  D.avaNorm = (a = {}) => {
    a = Object.assign({}, a || {});
    if (a.ac && a.ht == null && a.gl == null && a.jw == null) Object.assign(a, [{}, { gl: 1 }, { jw: 1 }, { ht: 1, xc: 2 }, { ht: 3, xc: 1 }, { jw: 4 }][md(a.ac, 6)]);
    const o = {}; for (const k in AVA0) o[k] = md(a[k] == null ? AVA0[k] : a[k], D.avaCount(k));
    return o;
  };
  D.randomAvatar = seed => {
    let h = D.hsh(String(seed)) || 7;
    const r = n => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) % n; };
    const a = {}; for (const k in AVA0) a[k] = r(D.avaCount(k));
    if (r(3)) a.br = 0; if (r(4)) a.fh = 0; if (r(3)) a.ht = 0; if (r(3)) a.gl = 0; if (r(2)) a.jw = 0; if (a.h === 11 && r(2)) a.h = 0;
    return a;
  };

  function avaDraw(a) {
    const sk = D.SKIN[a.sk], skd = D.mix(sk, INK, .18), hc = D.HAIRC[a.hc], hcd = D.mix(hc, INK, .3), brc = D.mix(hc, INK, .4);
    const tc = D.CLOTH[a.sh], td = D.mix(tc, INK, .22), tl = lum(tc) > .62 ? INK : CREAM;
    const bc = D.CLOTH[a.bc], bd = D.mix(bc, INK, .22), bl = lum(bc) > .62 ? INK : CREAM;
    const sc = D.CLOTH[a.soc], sd = D.mix(sc, INK, .28), sole = lum(sc) > .8 ? '#d9c7d0' : '#fff8fb', heavy = a.soc === 5 ? '#4d1c40' : INK;
    const xc = D.CLOTH[a.xc], xd = D.mix(xc, INK, .25), tp = a.tp;
    const P = (d, f = hc) => `<path d="${d}" fill="${f}"/>`;

    const hairBack = {
      1: P('M35 52C35 33 46 24 60 24S85 33 85 52V94C80 98 74 98 70 94H50C46 98 40 98 35 94Z'),
      6: P('M35 52C35 33 46 24 60 24S85 33 85 52V78C80 82 74 82 72 78V60H48V78C46 82 40 82 35 78Z'),
      8: `<circle cx="60" cy="44" r="31" fill="${hc}"/>`,
      10: P('M74 32C92 32 98 52 92 72C90 82 84 88 80 90C84 76 84 58 72 44Z'),
    }[a.h] || '';

    const legs = P('M44 140h13v68H44zM63 140h13v68H63z', sk);
    const soles = (y, hh, col) => `<rect x="38.5" y="${y}" width="22" height="${hh}" rx="2.5" fill="${col}"/><rect x="59.5" y="${y}" width="22" height="${hh}" rx="2.5" fill="${col}"/>`;
    const shoes = [
      P('M39.5 216C39.5 208 43.5 203 50 203S59.5 208 59.5 216ZM60.5 216C60.5 208 63.5 203 70 203S80.5 208 80.5 216Z', sc) + soles(212, 5.5, sole) + `<path d="M46.5 207.5h7M66.5 207.5h7" stroke="${sd}" stroke-width="1.5" stroke-linecap="round"/>`,
      P('M39.5 212C39.5 205 43.5 200 50 200S59.5 205 59.5 212ZM60.5 212C60.5 205 63.5 200 70 200S80.5 205 80.5 212Z', sc) + soles(208.5, 9.5, sole) + `<path d="M38.5 213.5h22M59.5 213.5h22" stroke="${sd}" stroke-width="1" opacity=".5"/>`,
      P('M42 194H57V206C59 208 60 211 60 216H40C40 211 41 208 42 206ZM63 194H78V206C79 208 80 211 80 216H60C60 211 61 208 63 206Z', sc) + soles(212, 5.5, heavy) + `<path d="M46 198h7M46 202h7M67 198h7M67 202h7" stroke="${sd}" stroke-width="1.5" stroke-linecap="round"/>`,
      P('M42 196H57V205C58.5 207 59.5 211 59.5 216H39.5C39.5 210 41 207 42 205ZM63 196H78V205C79 207 80.5 211 80.5 216H60.5C60.5 211 61.5 207 63 205Z', sc) + soles(212, 5.5, sole) + `<circle cx="49.5" cy="201" r="2.4" fill="${sole}"/><circle cx="70.5" cy="201" r="2.4" fill="${sole}"/>`,
    ][a.so];

    const band = (x, w) => `<rect x="${x}" y="138" width="${w}" height="5" fill="${bd}"/>`;
    const bottoms = [
      P('M39.5 138H80.5L80 206H62.5L60 156L57.5 206H40Z', bc) + band(39.5, 41) + `<path d="M60 143v12M44 148q4 3 8 0M68 148q4 3 8 0" fill="none" stroke="${bd}" stroke-width="1.3"/>`,
      P('M38 138H82L83 206H62L60 156L58 206H37Z', bc) + band(38, 44) + `<rect x="35" y="166" width="8.5" height="13" rx="2" fill="${bd}"/><rect x="76.5" y="166" width="8.5" height="13" rx="2" fill="${bd}"/>`,
      P('M39 138H81L78 199H63L60 156L57 199H42Z', bc) + P('M42 197H57V205H42ZM63 197H78V205H63Z', bd) + band(39, 42) + `<path d="M40.6 141L43.4 197M79.4 141L76.6 197" stroke="${bl}" stroke-width="2"/>`,
      P('M39 138H81L82.5 174H62L60 158L58 174H37.5Z', bc) + band(39, 42),
      P('M40 138H80L87 180H33Z', bc) + band(40, 40),
      P('M39 138H81L87 211H62L60 156L58 211H33Z', bc) + band(39, 42) + `<path d="M50 150L48 209M70 150L72 209" stroke="${bd}" stroke-width="1.2" opacity=".6"/>`,
    ][a.bt];

    const arms = `<rect x="27" y="83" width="11" height="52" rx="5.5" fill="${sk}"/><rect x="82" y="83" width="11" height="52" rx="5.5" fill="${sk}"/><circle cx="32.5" cy="137" r="6" fill="${sk}"/><circle cx="87.5" cy="137" r="6" fill="${sk}"/>`;
    const sl = (x, w, hh, extra = '') => `<rect x="${x}" y="82" width="${w}" height="${hh}" rx="6.5" fill="${tc}"/><rect x="${120 - x - w}" y="82" width="${w}" height="${hh}" rx="6.5" fill="${tc}"/>${extra}`;
    const cuffs = `<rect x="25.5" y="126" width="14" height="6" rx="2.5" fill="${td}"/><rect x="80.5" y="126" width="14" height="6" rx="2.5" fill="${td}"/>`;
    const sleeves = [
      sl(25.5, 14, 22), sl(25.5, 14, 50, cuffs), sl(25.5, 14, 50, cuffs), sl(25.5, 14, 50, cuffs),
      sl(23.5, 17, 51, `<path d="M24 98h16M24 113h16M80 98h16M80 113h16" stroke="${td}" stroke-width="1.5"/><rect x="24.5" y="126" width="15" height="6" rx="2.5" fill="${td}"/><rect x="80.5" y="126" width="15" height="6" rx="2.5" fill="${td}"/>`),
      sl(25.5, 14, 48, `<path d="M25.5 121h14M80.5 121h14" stroke="${td}" stroke-width="1.5"/>`), '', sl(25.5, 14, 20),
      sl(25.5, 14, 22, `<rect x="25.5" y="91" width="14" height="4" fill="${tl}"/><rect x="80.5" y="91" width="14" height="4" fill="${tl}"/>`),
    ][tp];
    const hood = tp === 1 ? P('M42 86C40 75 48 69 60 69S80 75 78 86C72 81 66 79 60 79S48 81 42 86Z', td) : '';
    const neck = `<rect x="53.5" y="64" width="13" height="22" rx="4" fill="${D.mix(sk, INK, .07)}"/><ellipse cx="60" cy="74.5" rx="9" ry="4" fill="${skd}" opacity=".55"/>`;
    const skinTorso = tp === 6 || tp === 7 ? P('M38 94C38 86 44 80 52 80H68C76 80 82 86 82 94V142H38Z', sk) : '';
    const T = 'M38 94C38 86 44 80 52 80Q60 88 68 80C76 80 82 86 82 94V142H38Z', rib = `<path d="M52 80Q60 88 68 80" fill="none" stroke="${td}" stroke-width="2"/>`;
    const hem = `<rect x="38" y="136" width="44" height="6" fill="${td}"/>`;
    const torso = [
      P(T, tc) + rib,
      P(T, tc) + `<path d="M46 117H74L77 134H43Z" fill="${td}" opacity=".55"/>` + hem + `<path d="M55.5 86V101M64.5 86V101" stroke="${tl}" stroke-width="1.6" stroke-linecap="round"/>`,
      P(T, tc) + hem + `<path d="M51 80.5Q60 90 69 80.5" fill="none" stroke="${td}" stroke-width="3.5"/>`,
      P(T, tc) + P('M53 81.5Q60 86 67 81.5V142H53Z', lum(tc) > .8 ? INK : CREAM) + `<path d="M53 82V142M67 82V142" stroke="${td}" stroke-width="2"/>` + hem + `<path d="M42 112h7M71 112h7" stroke="${td}" stroke-width="1.6" stroke-linecap="round"/>`,
      P('M35 96C35 85 42 79 52 79H68C78 79 85 85 85 96V142H35Z', tc) + `<path d="M35.5 104H84.5M35.5 118H84.5M35.5 132H84.5M60 84V142" stroke="${td}" stroke-width="1.5"/><rect x="48.5" y="69" width="23" height="14" rx="6" fill="${tc}"/><path d="M50 77h20" stroke="${td}" stroke-width="1.3"/>`,
      P(T, tc) + `<path d="M60 87V142" stroke="${td}" stroke-width="1.2"/>` + [96, 106, 116, 126].map(y => `<circle cx="62.5" cy="${y}" r="1.3" fill="${td}"/>`).join('') + P('M51.5 80L59.5 87.5L54.5 92ZM68.5 80L60.5 87.5L65.5 92Z', td),
      P('M43 142V100C43 92 45 86 47 80H52Q60 92 68 80H73C75 86 77 92 77 100V142Z', tc),
      P('M38 94C38 86 44 80 52 80Q60 88 68 80C76 80 82 86 82 94V119C70 122 50 122 38 119Z', tc) + rib,
      P(T, tc) + [96, 107, 118, 129].map(y => `<rect x="38" y="${y}" width="44" height="4.5" fill="${tl}"/>`).join('') + rib,
    ][tp];

    const head = `<circle cx="39.5" cy="55" r="4.5" fill="${sk}"/><circle cx="80.5" cy="55" r="4.5" fill="${sk}"/><ellipse cx="60" cy="52" rx="21" ry="23" fill="${sk}"/>`;
    const stache = P('M52.5 62.6C55 59.6 58 60 60 61.6C62 60 65 59.6 67.5 62.6C64 64.2 62 63.7 60 62.7C58 63.7 56 64.2 52.5 62.6Z', hcd);
    const jaw = 'M39.5 56C40 70 49 75.5 60 75.5S80 70 80.5 56C77 64 71 68.5 60 68.5S43 64 39.5 56Z';
    const beard = ['', stache, P('M56 69.5H64L62.5 74.6H57.5Z', hcd), `<path d="${jaw}" fill="${hcd}" opacity=".4"/>`, P(jaw, hcd) + stache][a.fh];
    const ln = (d, w, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
    const dot = x => `<circle cx="${x}" cy="54" r="2.4" fill="${INK}"/>`, arc = x => `M${x - 3.5} 55.5Q${x} 51 ${x + 3.5} 55.5`;
    const eyes = [
      dot(52) + dot(68),
      [52, 68].map(x => `<ellipse cx="${x}" cy="54" rx="4" ry="4.6" fill="#fff"/><circle cx="${x + .4}" cy="54.6" r="2.6" fill="${INK}"/><circle cx="${x + 1.3}" cy="53.3" r=".9" fill="#fff"/>`).join(''),
      ln(arc(52) + arc(68), 2.2),
      dot(52) + ln(arc(68), 2.2),
      dot(52) + dot(68) + ln('M49.6 52.2L47.4 50.4M70.4 52.2L72.6 50.4', 1.6),
      P('M49.6 54A2.4 2.4 0 0 0 54.4 54ZM65.6 54A2.4 2.4 0 0 0 70.4 54Z', INK) + ln('M48.8 53.6H55.2M64.8 53.6H71.2', 1.6),
    ][a.ey];
    const brows = ['', ln('M48.5 47.5H55.5M64.5 47.5H71.5', 2.2, brc), ln('M48.5 48.6Q52 45 55.5 48M64.5 48Q68 45 71.5 48.6', 2, brc), ln('M48 48.6Q52 45.6 56 47.4M64 47.4Q68 45.6 72 48.6', 3.4, brc), ln('M48.5 47.5H55.5M64.5 46Q68 42.8 71.5 45.6', 2.2, brc)][a.br];
    const nose = ln('M60.6 56.6Q62.8 59.6 59.6 60.6', 1.6, skd);
    const smile = ln('M55 64Q60 68.5 65 64', 2);
    const mouth = [smile, P('M54 63H66A6 6 0 0 1 54 63Z', INK) + '<ellipse cx="60" cy="67" rx="3.2" ry="1.7" fill="#ff86bb"/>', ln('M56 65H64', 2), smile + P('M58 66.4H63V68.6A2.5 2.5 0 0 1 58 68.6Z', '#ff86bb'), ln('M55.5 65.6Q61 67.2 65 62.8', 2), `<ellipse cx="60" cy="65.5" rx="2.6" ry="3.1" fill="${INK}"/>`][a.mo];

    const capA = 'M37 53C36 35 46 25 60 25S84 35 83 53C79 44 72 40 60 40S41 44 37 53Z', capB = 'M38 51C38 35 47 26 60 26S82 35 82 51C78 43 71 39 60 39S42 43 38 51Z';
    const buzz = 'M39 50C39 36 48 28 60 28S81 36 81 50C76 44 69 41 60 41S44 44 39 50Z';
    const braid = x => [62, 71.5, 81, 90.5].map(y => `<ellipse cx="${x}" cy="${y}" rx="4.6" ry="5.4" fill="${hc}"/>`).join('') + `<circle cx="${x}" cy="97" r="2.2" fill="${xc}"/>`;
    const hairFront = [
      P(capA),
      P('M37 55C36 36 46 25 60 25S84 36 83 55C80 44 72 38 60 38S40 44 37 55Z') + P('M35.5 50C34 70 36 88 40 98H48C45 86 42.5 70 42.5 53ZM84.5 50C86 70 84 88 80 98H72C75 86 77.5 70 77.5 53Z'),
      `<g fill="${hc}"><circle cx="41" cy="42" r="9"/><circle cx="48" cy="32" r="9.5"/><circle cx="60" cy="28" r="10.5"/><circle cx="72" cy="32" r="9.5"/><circle cx="79" cy="42" r="9"/><circle cx="37.5" cy="52" r="6"/><circle cx="82.5" cy="52" r="6"/></g>`,
      P(capB) + `<circle cx="60" cy="21" r="9" fill="${hc}"/>`,
      `<path d="${buzz}" fill="${hc}" opacity=".6"/>`,
      `<path d="${buzz}" fill="${hc}" opacity=".35"/>` + P('M53.5 9H66.5L64 41H56Z'),
      P('M37 52C36 35 46 25 60 25S84 35 83 52C82 50 80.5 47.5 79.5 45C74 47.5 67 47.5 60 44.5C53 47.5 46 47.5 40.5 45C39.5 47.5 38 50 37 52Z'),
      P(capA) + braid(36.5) + braid(83.5),
      P('M36 53C34 35 45 23 60 23S86 35 84 53C80 45 72 40 60 40S40 45 36 53Z'),
      P('M37 53C36 37 43 28 50 26L52 18L58 24L63 17L67 25L73 20L74 28C80 32 84 41 83 53C79 44 72 40 60 40S41 44 37 53Z'),
      P(capB) + `<circle cx="76" cy="33" r="2.6" fill="${xc}"/>`,
      '<ellipse cx="67" cy="35" rx="5" ry="2.6" fill="#fff" opacity=".2"/>',
    ][a.h];
    const hats = ['',
      P('M37 45C37 31 47 23 60 23S83 31 83 45Z', xc) + P('M72 41H99C99 45.5 95 48 89 48H72Z', xd) + `<circle cx="60" cy="23.6" r="2" fill="${xd}"/>`,
      P('M36 47C36 29 47 20 60 20S84 29 84 47Z', xc) + `<rect x="35" y="40" width="50" height="9" rx="4.5" fill="${xd}"/><circle cx="60" cy="18" r="5.5" fill="${xd}"/>`,
      ln('M36.5 54A23.5 23.5 0 0 1 83.5 54', 4.5, xc) + `<rect x="31" y="47" width="10" height="17" rx="4.5" fill="${xc}"/><rect x="79" y="47" width="10" height="17" rx="4.5" fill="${xc}"/>`,
      P('M37.5 43C46 36.5 74 36.5 82.5 43V49C74 42.5 46 42.5 37.5 49Z', xc) + P('M82 44L91 40L89 49Z', xd) + `<g fill="${lum(xc) > .62 ? INK : CREAM}" opacity=".7"><circle cx="50" cy="41.6" r="1"/><circle cx="60" cy="39.8" r="1"/><circle cx="70" cy="41.6" r="1"/></g>`,
      P('M41 42C41 28 49 21 60 21S79 28 79 42Z', xc) + P('M31 45.5C39 39.5 81 39.5 89 45.5C81 50 39 50 31 45.5Z', xd),
    ][a.ht];
    const glasses = ['',
      `<g fill="none" stroke="${INK}" stroke-width="2.2"><circle cx="52" cy="54" r="6.2"/><circle cx="68" cy="54" r="6.2"/><path d="M58.2 54H61.8M45.8 53L40 51M74.2 53L80 51"/></g>`,
      `<g fill="${INK}"><rect x="44.5" y="49" width="14" height="10" rx="4"/><rect x="61.5" y="49" width="14" height="10" rx="4"/></g><path d="M58.5 52H61.5M44.5 52L39.5 50.5M75.5 52L80.5 50.5" stroke="${INK}" stroke-width="2"/>` + ln('M47.5 51.6h3.5M64.5 51.6h3.5', 1.4, 'rgba(255,255,255,.45)'),
      `<g fill="none" stroke="${INK}" stroke-width="2.2"><rect x="45" y="49.2" width="13.4" height="10" rx="2"/><rect x="61.6" y="49.2" width="13.4" height="10" rx="2"/><path d="M58.4 53H61.6M45 52.5L40 51M75 52.5L80 51"/></g>`,
      `<g fill="${xc}" opacity=".93"><path d="M52 60.5C47 57 44.5 54.5 44.5 51.8A3.8 3.8 0 0 1 52 50.6A3.8 3.8 0 0 1 59.5 51.8C59.5 54.5 57 57 52 60.5Z"/><path d="M68 60.5C63 57 60.5 54.5 60.5 51.8A3.8 3.8 0 0 1 68 50.6A3.8 3.8 0 0 1 75.5 51.8C75.5 54.5 73 57 68 60.5Z"/></g><path d="M59.5 53H60.5M44.6 52L40 50.5M75.4 52L80 50.5" stroke="${INK}" stroke-width="1.8"/>`,
    ][a.gl];
    const extra = ['',
      `<circle cx="39" cy="61" r="2.3" fill="${LIME}"/>`,
      `<g fill="none" stroke="${LIME}" stroke-width="1.6"><circle cx="38.6" cy="63.4" r="3.4"/><circle cx="81.4" cy="63.4" r="3.4"/></g>`,
      `<circle cx="62.4" cy="59.8" r="1.3" fill="${LIME}"/>`,
      `<g fill="${LIME}"><circle cx="46" cy="61" r="1.6"/><circle cx="49" cy="63.6" r="1.2"/><circle cx="74" cy="61" r="1.6"/><circle cx="71" cy="63.6" r="1.2"/><path d="M76 44.6l.9 2.2 2.2.9-2.2.9-.9 2.2-.9-2.2-2.2-.9 2.2-.9z"/></g>`,
      ln('M51 82Q60 95 69 82', 1.8, '#e9c46a').replace('stroke-linecap="round"', 'stroke-dasharray="1.8 1.3"') + '<circle cx="60" cy="90" r="2.2" fill="#e9c46a"/>',
      `<g fill="${D.mix(sk, '#6a3a1c', .45)}"><circle cx="46.5" cy="59.6" r=".9"/><circle cx="49.5" cy="61.2" r=".9"/><circle cx="46" cy="62.6" r=".9"/><circle cx="73.5" cy="59.6" r=".9"/><circle cx="70.5" cy="61.2" r=".9"/><circle cx="74" cy="62.6" r=".9"/></g>`,
      '<g fill="#ff86bb" opacity=".38"><ellipse cx="46.5" cy="61.4" rx="4.2" ry="2.5"/><ellipse cx="73.5" cy="61.4" rx="4.2" ry="2.5"/></g>',
    ][a.jw];
    return hairBack + legs + shoes + bottoms + arms + sleeves + hood + neck + skinTorso + torso + head + beard + eyes + brows + nose + mouth + hairFront + hats + glasses + extra;
  }
  // Stesso disegno, inquadrature diverse: tondo per liste e classifiche, figura intera per il profilo.
  D.avatarSvg = (a, vb, bg) => { a = D.avaNorm(a); return `<svg viewBox="${vb}" aria-hidden="true">${bg ? `<rect x="-10" y="-10" width="140" height="260" fill="${D.BGC[a.bg]}"/>` : ''}${avaDraw(a)}</svg>`; };
  D.avatar = a => D.avatarSvg(a, '5 6 110 110', true);
  D.avatarFull = a => D.avatarSvg(a, '0 4 120 222', false).replace('aria-hidden="true">', 'aria-hidden="true"><ellipse cx="60" cy="218.5" rx="28" ry="3.6" fill="#000" opacity=".22"/>');

  /* ---------- grafica della serata: disegnata dal tipo, uguale ogni volta per la stessa serata ---------- */
  D.poster = (e, w = 600, h = 300) => {
    const r = D.hsh(e.id || e.title), col = (D.KIND[e.kind] || D.KIND.clu)[1], rnd = i => ((D.hsh(r + ':' + i) % 1000) / 1000);
    let art = '';
    if (e.kind === 'liv') {
      const n = 26, bw = w / n;
      for (let i = 0; i < n; i++) { const hh = h * (0.15 + 0.75 * Math.abs(Math.sin(i * 0.55 + r % 7)) * (0.5 + rnd(i) / 2)); art += `<rect x="${i * bw + 2}" y="${h - hh}" width="${bw - 4}" height="${hh}" rx="3" fill="${col}" opacity="${0.35 + rnd(i + 50) * 0.6}"/>`; }
    } else if (e.kind === 'ape') {
      for (let i = 0; i < 16; i++) { const cr = 8 + rnd(i) * 46; art += `<circle cx="${rnd(i + 20) * w}" cy="${rnd(i + 40) * h}" r="${cr}" fill="none" stroke="${col}" stroke-width="${2 + rnd(i + 9) * 3}" opacity="${0.3 + rnd(i + 60) * 0.6}"/>`; }
    } else if (e.kind === 'pia') {
      for (let k = 0; k < 3; k++) {
        const y0 = h * (0.18 + k * 0.26), sag = 30 + rnd(k) * 40;
        art += `<path d="M-10 ${y0} Q ${w / 2} ${y0 + sag} ${w + 10} ${y0}" stroke="${col}" stroke-opacity=".35" fill="none" stroke-width="2"/>`;
        for (let i = 1; i < 14; i++) { const t = i / 14, x = -10 + t * (w + 20), y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag) + t * t * y0; art += `<circle cx="${x}" cy="${y + 7}" r="${4 + rnd(i + k * 20) * 3}" fill="${col}" opacity="${0.5 + rnd(i * 3 + k) * 0.5}"/>`; }
      }
    } else {
      const cx = w * (0.2 + rnd(1) * 0.6), cy = h * 1.05;
      for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.15 + 0.7 * (i / 8)), L = w * 1.2; art += `<path d="M${cx} ${cy}L${cx + Math.cos(a) * L} ${cy + Math.sin(a) * L}" stroke="${col}" stroke-width="${1.5 + rnd(i) * 3}" opacity="${0.25 + rnd(i + 30) * 0.6}"/>`; }
      for (let i = 1; i < 6; i++) art += `<circle cx="${cx}" cy="${cy}" r="${i * h * 0.22}" fill="none" stroke="${col}" stroke-opacity="${0.5 - i * 0.07}" stroke-width="2"/>`;
    }
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="${w}" height="${h}" fill="#2c0d22"/>${art}<rect width="${w}" height="${h}" fill="url(#fd${r})"/><defs><linearGradient id="fd${r}" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#2c0d22" stop-opacity="0"/><stop offset="1" stop-color="#2c0d22" stop-opacity=".85"/></linearGradient></defs></svg>`;
  };

  /* ---------- badge ---------- */
  D.BADGES = {
    prima: ['Prima serata', 'Primo check-in fatto'],
    casa: ['Di casa', '3 check-in nello stesso locale'],
    esplora: ['Esploratore', 'Check-in in 5 locali diversi'],
    province: ['Quattro province', 'Check-in in UD, PN, GO e TS'],
    capodanno: ['Capodanno', "Check-in la notte dell'ultimo dell'anno"],
    mare: ["Mare d'inverno", 'Check-in a Lignano o Grado da novembre a marzo'],
    org: ['Organizzatore', 'Hai condiviso 3 serate'],
    notte_oro: ['N.1 del mese', 'Primo nella classifica serate'],
    notte_podio: ['Podio del mese', 'Secondo o terzo nella classifica serate'],
    pr_mese: ['PR del mese', 'Primo nella classifica PR'],
    pr_podio: ['Podio PR', 'Secondo o terzo nella classifica PR'],
    pr_prezzo: ['Miglior prezzo', 'Prezzo più basso tra i primi 20 PR'],
    fondatore: ['Fondatore', "Su Dulà da prima dell'apertura"],
    apripista: ['Apripista', "Tra i 10 che hanno portato più amici prima dell'apertura"],
  };
  D.badgeArt = (code, on) => {
    const c = { notte_oro: '#dcff4f', pr_mese: '#dcff4f', notte_podio: '#fff0f5', pr_podio: '#fff0f5', pr_prezzo: '#9fd8ff', capodanno: '#ffb877', mare: '#9fd8ff', fondatore: '#dcff4f', apripista: '#ffb877' }[code] || '#ff86bb';
    const ring = code.startsWith('pr_') ? `<path d="M23 8l4 8 9 1-6.5 6 1.6 9L23 27.6 14.9 32l1.6-9L10 17l9-1z" fill="${c}"/>` : `<circle cx="23" cy="20" r="9" fill="${c}"/>`;
    return `<svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="21" fill="${on ? '#3a132e' : '#2c0d22'}" stroke="${c}" stroke-width="2"/>${ring}</svg>`;
  };

  let tt;
  D.toast = msg => { const t = D.$('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); };
  D.visitor = () => { try { let v = localStorage.getItem('dula-visitor'); if (!v) { v = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('dula-visitor', v); } return v; } catch (e) { return 'anon'; } };
})();
