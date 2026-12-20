/* Dulà: utilità, serate, consiglio della sera, avatar, grafiche. */
(function () {
  const D = (window.D = {});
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
  D.ageTag = e => e.age ? `<span class="tag a${e.age}">${e.age}+</span>` : '<span class="tag a0">Età non indicata</span>';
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
    const d = D.dist(v, me, towns), rad = (me && me.radius_km) || 40;
    s -= d / 22; if (d > rad) s -= (d - rad) / 8;
    if (d <= rad) why.push(`A ${d} km da ${(me && me.home_town) || 'Udine'}`);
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

  /* ---------- avatar ---------- */
  D.SKIN = ['#f8d9c6', '#e8b48f', '#c58a5e', '#8a5638', '#57351f'];
  D.HAIRC = ['#24130c', '#6a3a1c', '#c8893a', '#ecd28c', '#ff86bb', '#dcff4f', '#9fd8ff', '#f4f0ee'];
  D.SHIRT = ['#dcff4f', '#ff86bb', '#9fd8ff', '#ffb877', '#fff0f5', '#1e0716'];
  D.BGC = ['#4d1c40', '#ff86bb', '#dcff4f', '#9fd8ff', '#ffb877', '#3a132e'];
  D.HAIR = ['Corti', 'Lunghi', 'Ricci', 'Raccolti', 'Rasati', 'Cresta'];
  D.ACC = ['Niente', 'Occhiali', 'Orecchino', 'Cappellino', 'Cuffie', 'Glitter'];
  D.randomAvatar = seed => { const h = D.hsh(seed); return { sk: h % 5, h: (h >>> 3) % 6, hc: (h >>> 6) % 8, ac: (h >>> 9) % 6, sh: (h >>> 12) % 6, bg: (h >>> 15) % 6 }; };
  const md = (v, n) => (((v | 0) % n) + n) % n;
  D.avatar = (a = {}) => {
    a = a || {};
    const sk = D.SKIN[md(a.sk, 5)], hc = D.HAIRC[md(a.hc, 8)], sh = D.SHIRT[md(a.sh, 6)], bg = D.BGC[md(a.bg, 6)], h = md(a.h, 6), ac = md(a.ac, 6);
    const hair = [
      `<path d="M30 44c0-14 9-22 20-22s20 8 20 22c-3-6-8-10-20-10s-17 4-20 10z" fill="${hc}"/>`,
      `<path d="M28 46c0-16 10-25 22-25s22 9 22 25v26h-7V48c-4-8-9-11-15-11s-11 3-15 11v24h-7z" fill="${hc}"/>`,
      `<g fill="${hc}"><circle cx="34" cy="38" r="8"/><circle cx="44" cy="30" r="9"/><circle cx="56" cy="30" r="9"/><circle cx="66" cy="38" r="8"/><circle cx="31" cy="48" r="6"/><circle cx="69" cy="48" r="6"/></g>`,
      `<g fill="${hc}"><path d="M30 46c0-14 9-22 20-22s20 8 20 22c-4-7-10-11-20-11s-16 4-20 11z"/><circle cx="50" cy="18" r="8"/></g>`,
      `<path d="M32 42c2-11 9-16 18-16s16 5 18 16c-5-4-11-6-18-6s-13 2-18 6z" fill="${hc}" opacity=".55"/>`,
      `<path d="M44 12h12l-2 26h-8z" fill="${hc}"/>`,
    ][h];
    const acc = ['',
      `<g fill="none" stroke="#1e0716" stroke-width="2.4"><circle cx="42" cy="50" r="6"/><circle cx="58" cy="50" r="6"/><path d="M48 50h4"/></g>`,
      `<circle cx="31" cy="58" r="2.6" fill="#dcff4f"/>`,
      `<path d="M28 38c4-12 13-17 22-17s18 5 22 17z" fill="#9fd8ff"/><path d="M60 37h20c0 3-3 5-8 5H60z" fill="#9fd8ff"/>`,
      `<g fill="#ff86bb"><path d="M27 52a23 23 0 0 1 46 0" fill="none" stroke="#ff86bb" stroke-width="4"/><rect x="23" y="48" width="9" height="15" rx="4"/><rect x="68" y="48" width="9" height="15" rx="4"/></g>`,
      `<g fill="#dcff4f"><circle cx="38" cy="58" r="1.6"/><circle cx="42" cy="61" r="1.2"/><circle cx="62" cy="58" r="1.6"/><circle cx="58" cy="61" r="1.2"/></g>`][ac];
    const back = h === 1 ? hair : '', front = h === 1 ? `<path d="M31 44c0-13 8-21 19-21s19 8 19 21c-4-6-9-9-19-9s-15 3-19 9z" fill="${hc}"/>` : hair;
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${bg}"/>${back}<path d="M18 100c2-18 15-28 32-28s30 10 32 28z" fill="${sh}"/><rect x="44" y="62" width="12" height="12" rx="4" fill="${sk}"/><ellipse cx="50" cy="50" rx="19" ry="21" fill="${sk}"/>${front}<circle cx="43" cy="51" r="2" fill="#1e0716"/><circle cx="57" cy="51" r="2" fill="#1e0716"/><path d="M45 60q5 4 10 0" stroke="#1e0716" stroke-width="2" fill="none" stroke-linecap="round"/>${acc}</svg>`;
  };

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
    fondatore: ['Fondatore', "Iscritto prima dell'apertura di Dulà"],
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
