/* Dulà: dati. Con Supabase configurato usa il database vero, altrimenti la versione di prova sul dispositivo. */
(function () {
  const D = window.D, DATA = window.DULA_DATA, CFG = window.DULA_CONFIG || {};
  const base = {
    venues: {}, events: [], towns: DATA.towns, geo: DATA.geo, me: null, admin: false,
    going: new Set(), goingPr: {}, checkins: [], dismissed: {}, friendsOn: {}, counts: {},
    gate: { open: true, opens_at: null, members: 0 },
    // Pre-accesso: aperto se l'admin ha aperto o se è passata l'ora di apertura programmata.
    isOpen() { const g = this.gate || {}; return g.open !== false || !!(g.opens_at && new Date(g.opens_at) <= D.now()); },
    visits() { const c = {}; for (const k of this.checkins) { const e = this.events.find(x => x.id === k.eid); const v = k.v || (e && e.v); if (v) c[v] = (c[v] || 0) + 1; } return c; },
    learn(e, w) {
      if (!this.me || !e) return;
      const t = this.me.taste = this.me.taste || {}; t.g = t.g || {}; t.v = t.v || {};
      for (const g of e.g) t.g[g] = Math.max(-4, Math.min(4, (t.g[g] || 0) + w * 0.5));
      t.v[e.v] = Math.max(-4, Math.min(4, (t.v[e.v] || 0) + w));
      clearTimeout(this._lt); this._lt = setTimeout(() => this.saveProfile({ taste: t }), 1500);
    },
    dismiss(id) { this.dismissed[id] = 1; try { localStorage.setItem('dula-nope', JSON.stringify(this.dismissed)); } catch (e) {} },
    geolocate() { return new Promise((res, rej) => { if (!navigator.geolocation) return rej(new Error('no')); navigator.geolocation.getCurrentPosition(p => res([p.coords.latitude, p.coords.longitude]), rej, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }); }); },
  };
  try { base.dismissed = JSON.parse(localStorage.getItem('dula-nope') || '{}'); } catch (e) {}
  // serate.js lo riscrive il robot due volte al giorno: le serate si vedono subito, prima ancora di sentire il database.
  const SNAP = window.DULA_SERATE || { venues: {}, events: [] };
  const loadLocal = s => { s.venues = Object.fromEntries(Object.entries(SNAP.venues).map(([id, a]) => [id, D.venueFromArr(id, a)])); s.events = SNAP.events.map(D.eventFromArr).filter(e => s.venues[e.v]).sort((a, b) => a.start - b.start); };

  /* ================= versione di prova ================= */
  const NAMES = ['Giulia', 'Matteo', 'Sara', 'Luca', 'Chiara', 'Nicolò', 'Elena', 'Tommaso', 'Martina', 'Davide', 'Irene', 'Filippo', 'Anna', 'Riccardo', 'Alice', 'Gabriele', 'Sofia', 'Marco', 'Giorgia', 'Andrea', 'Beatrice', 'Simone', 'Noemi', 'Pietro', 'Asia', 'Leonardo', 'Camilla', 'Edoardo'];
  // Ogni PR di prova ha il nome che corrisponde al suo handle: NAMES[i * 3 % NAMES.length].
  const PRS = ['giuly.lista', 'luca.ts.night', 'ele.night', 'davide.pr', 'anna.night', 'gabri.events', 'gio.lista', 'simo.pr.ud', 'asia.events', 'edo.pr.pn', 'sara.lista', 'nico.pr'];
  const demoUsers = NAMES.map((n, i) => ({ id: 'demo' + i, name: n + ' ' + 'BCDFGLMPRST'[i % 11] + '.', username: D.norm(n) + (i + 3), avatar: D.randomAvatar(n + i), demo: 1 }));
  const KEY = 'dula-3', DEMO_MEMBERS = 214;
  const Demo = Object.assign(Object.create(base), {
    mode: 'demo', st: null,
    save() { try { localStorage.setItem(KEY, JSON.stringify(this.st)); } catch (e) {} },
    async up() { return true; }, waiting() { return false; }, async loadCounts() { return {}; }, track() {}, async adminPassi() { return {}; },
    async init() {
      loadLocal(this);
      try { this.st = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
      this.st = Object.assign({ user: null, going: {}, checkins: [], shares: 0, offers: {}, clicks: {}, friendsAdded: [], admin: false, won: [] }, this.st || {});
      this.st.gate = Object.assign({ open: true, opens_at: null, opened: null }, this.st.gate || {});
      this.me = this.st.user; this.admin = !!this.st.admin;
      if (this.me && this.me.username && !this.me.card_no) { this.me.card_no = DEMO_MEMBERS + 1; this.save(); }
      this.gate = this._gate(); this._award();
      this.going = new Set(Object.keys(this.st.going)); this.goingPr = Object.fromEntries(Object.entries(this.st.going).map(([k, v]) => [k, v.pr]));
      this.checkins = this.st.checkins;
      return this;
    },
    _login(email, name) { const old = (this.st.known || {})[email]; if (old) { this.st.user = this.me = old; this.save(); return { ok: true }; } this.st.user = this.me = { id: 'me', email, display_name: name || '', username: null, age_band: null, home_town: 'Udine', radius_km: 40, likes: [], taste: {}, avatar: D.randomAvatar(email + Date.now()), pr_handle: null, created_at: new Date().toISOString() }; this.save(); return { ok: true }; },
    async signInGoogle() { return this._login('prova.google@dula', ''); },
    async signInEmail(email, pw) { if (!/.+@.+\..+/.test(email) || (pw || '').length < 6) return { error: 'Controlla email e password (almeno 6 caratteri).' }; return this._login(email, ''); },
    async signUpEmail(email, pw) { return this.signInEmail(email, pw); },
    async joinWithUsername(u, avatar, extra) { this.st.user = this.me = { id: 'me', email: '', anon: true, display_name: '', username: null, age_band: null, home_town: (extra && extra.home_town) || 'Udine', radius_km: 40, likes: [], taste: {}, avatar, pr_handle: null, created_at: new Date().toISOString() }; return this.saveProfile({ username: u }); },
    async linkGoogle() { if (this.me) { this.me.anon = false; this.save(); } return { ok: true }; },
    async resetPw() { return { ok: true, msg: 'Nella versione di prova non parte nessuna email.' }; },
    async signOut() { if (this.me && this.me.email && this.me.username) (this.st.known = this.st.known || {})[this.me.email] = this.me; this.st.user = this.me = null; this.save(); },
    async saveProfile(p) { Object.assign(this.me, p); if (this.me.username && !this.me.card_no) this.me.card_no = DEMO_MEMBERS + 1; this.st.user = this.me; this.save(); return { ok: true }; },
    async usernameFree(u) { return !demoUsers.some(d => d.username === u); },
    _gate() { const g = this.st.gate; return { open: !!g.open, opens_at: g.opens_at, members: DEMO_MEMBERS + (this.me && this.me.card_no ? 1 : 0), demo: 1 }; },
    async appState() { this.gate = this._gate(); this._award(); return this.gate; },
    // Come dula_daily() nel database: alla prima apertura chi ha la tessera prende il badge Fondatore.
    _award() { const g = this.st.gate; if (!this.isOpen() || g.opened) return; g.opened = new Date().toISOString(); if (this.me && this.me.card_no && !this.st.won.some(b => b.code === 'fondatore')) this.st.won.push({ code: 'fondatore', month: '2000-01-01' }); this.save(); },
    async myPass() { const me = this.me || {}; return { card_no: me.card_no || null, members: this._gate().members, invited: 0, invite_rank: null, inviter: this.st.inviter || null, demo: 1 }; },
    async setInviter(u) { u = String(u || '').toLowerCase().replace(/^@/, ''); if (this.st.inviter || !u || (this.me && u === this.me.username)) return 'non valido'; this.st.inviter = u; this.save(); return 'ok'; },
    async adminMembers() { const me = this.me; return me && me.username ? [{ username: me.username, display_name: me.display_name, email: me.email || '', provider: 'email', card_no: me.card_no, home_town: me.home_town, created_at: new Date().toISOString() }] : []; },
    async adminOpen(open, opensAt) {
      const g = this.st.gate; g.open = !!open; if (!open) g.opens_at = opensAt || null;
      this.gate = this._gate(); this._award();
      this.save(); return this.gate;
    },
    async setGoing(eid, on, pr) { if (on) { this.st.going[eid] = { at: Date.now(), pr: pr || (this.st.going[eid] || {}).pr || null }; this.going.add(eid); } else { delete this.st.going[eid]; this.going.delete(eid); } this.goingPr[eid] = on ? this.st.going[eid].pr : null; this.save(); return { ok: true }; },
    async checkIn(eid) {
      const e = this.events.find(x => x.id === eid); if (!e) return 'Serata non trovata.';
      if (this.checkins.some(c => c.eid === eid)) return 'ok';
      this.checkins.push({ eid, v: e.v, night: e.night, at: Date.now(), pr: (this.st.going[eid] || {}).pr || null, test: 1 });
      await this.setGoing(eid, true); this.save(); return 'ok';
    },
    async loadFriendsGoing() {
      const fr = demoUsers.slice(0, 6), out = {};
      for (const e of this.events) { const names = fr.filter(f => D.hsh(f.id + e.id) % 9 === 0 && e.kind !== 'ape').map(f => f.name.split(' ')[0]); if (names.length) out[e.id] = names; }
      this.friendsOn = out; return out;
    },
    async friends() { return [...demoUsers.slice(0, 6).map(u => ({ id: u.id, username: u.username, name: u.name, avatar: u.avatar, status: 'accepted', demo: 1 })), ...this.st.friendsAdded]; },
    async addFriend(u) { const d = demoUsers.find(x => x.username === u.replace(/^@/, '')); if (!d) return 'Nessuno con questo username. Nella versione di prova prova con ' + demoUsers[7].username + '.'; if (demoUsers.slice(0, 6).includes(d)) return 'Siete già amici.'; if (this.st.friendsAdded.some(f => f.id === d.id)) return 'Richiesta già inviata.'; if (!this.st.friendsAdded.some(f => f.id === d.id)) this.st.friendsAdded.push({ id: d.id, username: d.username, name: d.name, avatar: d.avatar, status: 'pending', demo: 1 }); this.save(); return 'ok'; },
    async answerFriend() {},
    _myMonth(mk) { const ev = c => this.events.find(e => e.id === c.eid); const mine = this.checkins.filter(c => { const e = ev(c); return e && e.night.slice(0, 7) === mk.slice(0, 7); }); return { nights: mine.length, venues: new Set(mine.map(c => c.v)).size }; },
    async boardUsers(mk, friendsOnly) {
      const day = mk === D.monthKey() ? D.now().getDate() : 30;
      let rows = demoUsers.map((u, i) => { const n = Math.round(((D.hsh(u.id + mk) % 100) / 100) ** 1.6 * 16 * day / 30); return { ...u, nights: n, venues: Math.max(n ? 1 : 0, Math.round(n * (0.35 + (D.hsh(u.id) % 50) / 100))) }; }).filter(r => r.nights > 0);
      if (friendsOnly) rows = rows.filter(r => +r.id.slice(4) < 6);
      if (this.me) { const m = this._myMonth(mk); rows.push({ id: 'me', name: this.me.display_name || this.me.username, username: this.me.username, avatar: this.me.avatar, nights: m.nights, venues: m.venues, me: 1 }); }
      rows.sort((a, b) => b.nights - a.nights || b.venues - a.venues || (a.me ? 1 : -1));
      return rows.map((r, i) => ({ ...r, rank: i + 1 }));
    },
    async boardPr(mk) {
      const day = mk === D.monthKey() ? D.now().getDate() : 30;
      let rows = PRS.map((h, i) => { const k = Math.round((D.hsh(h + mk) % 400) * day / 30), l = Math.round(k * (0.12 + (D.hsh(h) % 20) / 100)), en = Math.round(l * (0.4 + (D.hsh(h + 'e') % 40) / 100)); return { id: 'pr' + i, handle: h, name: NAMES[(i * 3) % NAMES.length], avatar: D.randomAvatar(h), clicks: k, liste: l, entrati: en, points: k + 5 * l + 15 * en, best: [8, 10, 10, 12, 0, 15][D.hsh(h) % 6], demo: 1 }; });
      if (this.me && this.me.pr_handle) { const s = this._myPr(mk); rows.push({ id: 'me', handle: this.me.pr_handle, name: this.me.display_name, avatar: this.me.avatar, ...s, me: 1 }); }
      rows.sort((a, b) => b.points - a.points || b.entrati - a.entrati);
      return rows.map((r, i) => ({ ...r, rank: i + 1 }));
    },
    async prStats(mk) { const rows = await this.boardPr(mk), m = rows.find(r => r.me) || {}; return { rank: m.points ? m.rank : null, total: rows.length, clicks: m.clicks || 0, liste: m.liste || 0, entrati: m.entrati || 0, points: m.points || 0, best_price: m.best }; },
    async prList() {
      const h = this.me && this.me.pr_handle; if (!h) return [];
      const ids = Object.keys(this.st.offers).filter(id => { const e = this.events.find(x => x.id === id); return e && e.end > D.now(); });
      return ids.flatMap(id => demoUsers.filter(u => D.hsh(u.id + id + h) % 5 === 0).slice(0, 4).map(u => ({ event_id: id, name: u.name, checked: false, demo: 1 })));
    },
    async updatePw() { return { ok: true }; },
    _myPr(mk) { const cl = Object.entries(this.st.clicks).filter(([k]) => k.startsWith(mk.slice(0, 7))).reduce((a, [, n]) => a + n, 0); const liste = Object.values(this.st.going).filter(g => g.pr === (this.me && this.me.pr_handle)).length; return { clicks: cl, liste, entrati: 0, points: cl + 5 * liste, best: null }; },
    async pastWinners() {
      const out = []; const n = D.now();
      for (let i = 1; i <= 3; i++) { const d = new Date(n.getFullYear(), n.getMonth() - i, 1), mk = D.monthKey(d); const u = (await this.boardUsers(mk)).filter(r => !r.me)[0], p = (await this.boardPr(mk)).filter(r => !r.me)[0]; if (u) out.push({ month: mk, board: 'users', name: u.name, avatar: u.avatar, score: u.nights, demo: 1 }); if (p) out.push({ month: mk, board: 'pr', name: '@' + p.handle, avatar: p.avatar, score: p.points, demo: 1 }); }
      return out;
    },
    async badges() { return [...(this.st.won || [])]; },
    async wrapped(year) {
      const ev = id => this.events.find(e => e.id === id), past = Object.keys(this.st.going).map(ev).filter(e => e && +e.night.slice(0, 4) === year && e.start < D.now());
      const w = { year, checkins: this.checkins.length, going: past.length };
      if (!past.length) return Object.assign(D.sampleWrapped(year), { sample: true });
      const by = (f) => { const c = {}; past.forEach(e => { const k = f(e); if (k) c[k] = (c[k] || 0) + 1; }); return c; };
      const vc = by(e => e.v), top = Object.entries(vc).sort((a, b) => b[1] - a[1])[0], tv = this.venues[top[0]];
      w.nights = past.length; w.venues = Object.keys(vc).length; w.provinces = new Set(past.map(e => this.venues[e.v].prov)).size;
      w.top_venue = { name: tv.name, town: tv.town, n: top[1] }; w.kinds = by(e => e.kind); w.genres = {}; past.forEach(e => e.g.forEach(g => (w.genres[g] = (w.genres[g] || 0) + 1)));
      w.months = Array.from({ length: 12 }, (_, i) => past.filter(e => +e.night.slice(5, 7) === i + 1).length);
      const f = past.sort((a, b) => a.start - b.start)[0]; w.first = { title: f.title, venue: this.venues[f.v].name, night: f.night };
      w.crew = { name: demoUsers[1].name.split(' ')[0], n: Math.max(1, Math.round(past.length / 3)), demo: 1 };
      return w;
    },
    async becomePr(h) { h = h.toLowerCase().replace(/^@/, ''); if (!/^[a-z0-9._]{3,20}$/.test(h)) return 'Usa da 3 a 20 tra lettere, numeri, punto e trattino basso.'; if (PRS.includes(h)) return 'Questo nome da PR è già preso.'; this.me.pr_handle = h; this.me.pr_since = new Date().toISOString(); this.save(); return 'ok'; },
    async myOffers() { return { ...this.st.offers }; },
    async setOffer(eid, price) { if (price) this.st.offers[eid] = price; else delete this.st.offers[eid]; this.save(); },
    async offersFor(eid) {
      const e = this.events.find(x => x.id === eid); if (!e || e.kind !== 'clu' || D.isFree(e.price)) return [];
      const out = PRS.filter(h => D.hsh(h + eid) % 4 === 0).slice(0, 3).map(h => ({ handle: h, name: NAMES[PRS.indexOf(h) * 3 % NAMES.length], avatar: D.randomAvatar(h), price: ['Lista 10 € entro l\'1', 'Lista ridotta 12 €', 'Omaggio donna entro le 00:30', 'Lista 8 € con drink'][D.hsh(h + eid) % 4], demo: 1 }));
      if (this.me && this.me.pr_handle && this.st.offers[eid]) out.unshift({ handle: this.me.pr_handle, name: this.me.display_name, avatar: this.me.avatar, price: this.st.offers[eid], me: 1 });
      return out;
    },
    async prPublic(handle) {
      if (this.me && this.me.pr_handle === handle) return { handle, name: this.me.display_name, avatar: this.me.avatar, offers: this.st.offers, me: 1 };
      const i = PRS.indexOf(handle); if (i < 0) return null;
      const offers = {}; for (const e of this.events) if (e.kind === 'clu' && D.hsh(handle + e.id) % 4 === 0) offers[e.id] = 'Lista di prova';
      return { handle, name: NAMES[i * 3 % NAMES.length], avatar: D.randomAvatar(handle), offers, demo: 1 };
    },
    async prClick(handle, eid) { if (this.me && this.me.pr_handle === handle) return; const k = D.tonight() + ':' + handle + ':' + eid; this.st.clicks[k] = 1; this.save(); },
    async report() { return 'ok'; },
    async adminExists() { return !!this.st.admin; },
    async claimAdmin() { this.st.admin = this.admin = true; this.save(); return true; },
    async adminStats() { const g = this.st.gate; return { demo: 1, gate: { open: this.isOpen(), manual: !!g.open, opens_at: g.opens_at, opened_at: g.opened }, members: this._gate().members, invited: 0, inviters: [], online: 1, online_users: this.me ? 1 : 0, visitors_today: 1, users: this.me ? 1 : 0, users_today: this.me ? 1 : 0, users_7d: this.me ? 1 : 0, active_today: this.me ? 1 : 0, prs: this.me && this.me.pr_handle ? 1 : 0, checkins_month: this.checkins.length, days: [], top_events: [], runs: [], reports: [], events_upcoming: this.events.filter(e => e.night >= D.tonight()).length }; },
    async adminResolve() {},
    async deleteMe() { try { localStorage.removeItem(KEY); } catch (e) {} this.st = null; this.me = null; await this.init(); },
    ping() {},
  });

  D.sampleWrapped = year => ({ year, nights: 37, venues: 14, provinces: 3, checkins: 22, top_venue: { name: 'Superfly', town: 'Cervignano del Friuli', n: 9 }, kinds: { clu: 24, liv: 6, ape: 4, pia: 3 }, genres: { reg: 15, com: 12, hip: 7, tek: 3 }, months: [2, 3, 2, 3, 4, 2, 5, 6, 2, 2, 3, 3], latest: '05:12', first: { title: 'Serata di prova', venue: 'Five', night: year + '-01-10' }, crew: { name: 'Giulia', n: 11 }, best_rank: 4 });

  /* ================= database vero (Supabase) ================= */
  const Cloud = Object.assign(Object.create(base), {
    mode: 'cloud', sb: null, uid: null, _p: null,
    // Si parte subito con le serate salvate nel sito, poi il database arriva da dietro.
    async init() { loadLocal(this); this._restore(); return this; },
    _token() { try { return !!localStorage.getItem('sb-' + CFG.supabaseUrl.split('//')[1].split('.')[0] + '-auth-token'); } catch (e) { return false; } },
    // Vero se c'è una persona da riconoscere e non ne abbiamo una copia: in quel caso si aspetta il database.
    waiting() { return !this.me && (this._token() || /[?&](code|error)=/.test(location.search)); },
    _restore() {
      try {
        const c = JSON.parse(localStorage.getItem('dula-cache') || 'null'); if (!c) return;
        if (c.gate) this.gate = c.gate;
        if (c.me && c.me.id && this._token()) { this.me = c.me; this.uid = c.me.id; this.going = new Set(c.going || []); this.checkins = c.checkins || []; this.admin = !!c.admin; }
      } catch (e) {}
    },
    _keep() { try { localStorage.setItem('dula-cache', JSON.stringify({ gate: this.gate, me: this.me, going: [...this.going], checkins: this.checkins, admin: this.admin })); } catch (e) {} },
    // Una connessione sola per tutti. Se non riesce, la prossima azione ci riprova.
    up() { return (this._p = this._p || this._connect().then(() => true, err => { console.warn('Dulà: database non raggiungibile', err); this._p = null; return false; })); },
    async _connect() {
      if (!this.sb) {
        const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
        this.sb = mod.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } });
        this.sb.auth.onAuthStateChange((ev, s) => {
          if (ev === 'PASSWORD_RECOVERY') { setTimeout(() => window.dispatchEvent(new Event('dula:recovery')), 300); return; }
          // Fuori da questa funzione: chiamare il database qui dentro bloccherebbe la libreria.
          if (ev === 'SIGNED_IN' && s && this._up && !this._joining && (!this.me || this.uid !== s.user.id)) setTimeout(() => this._session(s).then(() => window.dispatchEvent(new Event('dula:auth')), () => {}), 0);
          if (ev === 'SIGNED_OUT' && this.uid) { this.me = null; this.uid = null; this._keep(); window.dispatchEvent(new Event('dula:auth')); }
        });
      }
      const from = D.dk(D.addD(D.now(), -3)), to = D.dk(D.addD(D.now(), 200));
      const [vs, es, st, se] = await Promise.all([
        this.sb.from('venues').select('id,name,town,prov,lat,lon,kind,to_verify,address'),
        this.sb.from('events').select('id,venue_id,title,night,starts_at,ends_at,time_confirmed,genres,kind,min_age,price,note,cancelled').gte('night', from).lte('night', to).order('starts_at').limit(5000),
        this.sb.rpc('app_state'),
        this.sb.auth.getSession(),
      ]);
      if (!st.error && st.data) this.gate = st.data;
      if (!vs.error && vs.data.length && !es.error && es.data.length) {
        this.venues = Object.fromEntries(vs.data.map(r => [r.id, D.venueFromRow(r)]));
        this.events = es.data.map(D.eventFromRow).filter(e => this.venues[e.v]);
      }
      await this._session(se.data.session);
      if (vs.error && es.error && st.error) throw new Error(es.error.message);
      this._up = true;
    },
    async _session(s) {
      if (!s) { this.uid = null; this.me = null; this.going = new Set(); this.checkins = []; this.admin = false; this._keep(); return; }
      const uid = s.user.id, prof = () => this.sb.from('profiles').select('*').eq('id', uid).maybeSingle();
      let { data: p, error } = await prof();
      if (!p) { await new Promise(r => setTimeout(r, 800)); ({ data: p, error } = await prof()); }
      if (error) { if (this.me && this.uid === uid) return; throw error; } // rete ballerina: resta la copia che c'era
      const [g, c, r] = await Promise.all([
        this.sb.from('going').select('event_id,via_pr').eq('user_id', uid),
        this.sb.from('checkins').select('event_id,created_at,events(night,venue_id)').eq('user_id', uid),
        this.sb.from('user_roles').select('role').eq('user_id', uid),
      ]);
      this.uid = uid; this.me = Object.assign(p || { id: uid }, { email: s.user.email, anon: !!s.user.is_anonymous });
      this.going = new Set((g.data || []).map(x => x.event_id));
      this.checkins = (c.data || []).map(x => ({ eid: x.event_id, at: +new Date(x.created_at), night: x.events && x.events.night, v: x.events && x.events.venue_id }));
      this.goingPr = {};
      this.admin = !!(r.data || []).length;
      this._keep();
    },
    redirect() { return D.ROOT; },
    async signInGoogle() { const { error } = await this.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: this.redirect() } }); return error ? { error: 'Accesso con Google non riuscito. Riprova.' } : { ok: true }; },
    async signInEmail(email, pw) { const { data, error } = await this.sb.auth.signInWithPassword({ email, password: pw }); if (error) return { error: /confirm/i.test(error.message) ? "Conferma prima l'email: ti abbiamo scritto." : 'Email o password sbagliate.' }; await this._session(data.session); return { ok: true }; },
    async signUpEmail(email, pw) {
      const { data, error } = await this.sb.auth.signUp({ email, password: pw, options: { emailRedirectTo: this.redirect() } });
      if (error) return { error: /registered|exists/i.test(error.message) ? 'Questa email ha già un account: accedi.' : /password/i.test(error.message) ? 'La password deve avere almeno 6 caratteri.' : 'Registrazione non riuscita. Riprova tra poco.' };
      if (!data.session) return { ok: true, msg: "Ti abbiamo mandato un'email: aprila per confermare e poi accedi." };
      await this._session(data.session); return { ok: true };
    },
    // Si entra con il solo username: account anonimo di Supabase, che resta su questo telefono finché non colleghi Google.
    async joinWithUsername(u, avatar, extra) {
      this._joining = true;
      try {
        const { data, error } = await this.sb.auth.signInAnonymously();
        if (error) return { error: /disabled|not enabled|anonymous/i.test(error.message) ? 'Ingresso con username non disponibile adesso. Riprova tra poco.' : /rate|many|limit/i.test(error.message) ? 'Troppi ingressi da questa rete. Riprova tra un po\'.' : 'Ingresso non riuscito. Riprova.' };
        await this._session(data.session);
        return await this.saveProfile(Object.assign({ username: u, avatar }, extra || {}));
      } finally { this._joining = false; }
    },
    async linkGoogle() { const { error } = await this.sb.auth.linkIdentity({ provider: 'google', options: { redirectTo: this.redirect() } }); return error ? { error: /already|exists|linked/i.test(error.message) ? 'Questo Google è già collegato a un altro account Dulà.' : 'Collegamento non riuscito. Riprova.' } : { ok: true }; },
    async resetPw(email) { const { error } = await this.sb.auth.resetPasswordForEmail(email, { redirectTo: this.redirect() }); return error ? { error: 'Invio non riuscito. Riprova tra qualche minuto.' } : { ok: true, msg: "Se l'email ha un account, trovi il link per cambiare password." }; },
    async signOut() { await this.sb.auth.signOut(); this.me = null; this.uid = null; this.admin = false; this.going = new Set(); this.checkins = []; this._keep(); },
    async saveProfile(p) { const { data, error } = await this.sb.from('profiles').update(p).eq('id', this.uid).select('card_no').maybeSingle(); if (error) return { error: /username/.test(error.message) ? 'Username già preso.' : 'Salvataggio non riuscito.' }; if (!data) return { error: 'Salvataggio non riuscito.' }; Object.assign(this.me, p); if (data.card_no) this.me.card_no = data.card_no; this._keep(); return { ok: true }; },
    async usernameFree(u) { const { data } = await this.sb.rpc('username_free', { p_username: u }); return data !== false; },
    async setGoing(eid, on, pr) { const { error } = await this.sb.rpc('go', { p_event: eid, p_on: on, p_pr: pr || null }); if (error) return { error: 'Non sono riuscito a salvarlo. Riprova.' }; if (on) this.going.add(eid); else this.going.delete(eid); if (on && pr) this.goingPr[eid] = pr; this._keep(); return { ok: true }; },
    async checkIn(eid) {
      let pos; try { pos = await this.geolocate(); } catch (e) { return 'Attiva la posizione per fare check-in: serve solo a verificare che sei lì, non la salviamo.'; }
      const { data, error } = await this.sb.rpc('check_in', { p_event: eid, p_lat: pos[0], p_lon: pos[1] });
      if (error) return 'Check-in non riuscito. Riprova.';
      if (data === 'ok') { const e = this.events.find(x => x.id === eid); this.checkins.push({ eid, at: Date.now(), night: e && e.night, v: e && e.v }); this.going.add(eid); }
      return data;
    },
    async loadFriendsGoing(from, to) {
      if (!this.uid) return (this.friendsOn = {});
      const { data } = await this.sb.rpc('friends_going', { p_from: from, p_to: to }); const out = {};
      for (const r of data || []) (out[r.event_id] = out[r.event_id] || []).push(r.display_name);
      return (this.friendsOn = out);
    },
    async loadCounts(from, to) { const { data } = await this.sb.rpc('going_counts', { p_from: from, p_to: to }); return (this.counts = Object.fromEntries((data || []).map(r => [r.event_id, r.n]))); },
    async friends() { const { data } = await this.sb.rpc('my_friends'); return (data || []).map(r => ({ id: r.user_id, username: r.username, name: r.display_name || r.username, avatar: r.avatar, status: r.status, incoming: r.incoming })); },
    async addFriend(u) { const { data } = await this.sb.rpc('add_friend', { p_username: u }); return data || 'Non riuscito.'; },
    async answerFriend(id, ok) { await this.sb.rpc('answer_friend', { p_user: id, p_accept: ok }); },
    async boardUsers(mk, fr) { const { data } = await this.sb.rpc('board_users', { p_month: mk, p_friends: !!fr }); return (data || []).map(r => ({ rank: +r.rank, id: r.user_id, name: r.display_name, username: r.username, avatar: r.avatar, nights: +r.nights, venues: +r.venues, me: r.user_id === this.uid })); },
    async boardPr(mk) { const { data } = await this.sb.rpc('board_pr', { p_month: mk }); return (data || []).map(r => ({ rank: +r.rank, id: r.user_id, handle: r.handle, name: r.display_name, avatar: r.avatar, clicks: +r.clicks, liste: +r.liste, entrati: +r.entrati, points: +r.points, best: r.best_price, me: r.user_id === this.uid })); },
    async pastWinners() {
      const { data } = await this.sb.from('leaderboard_months').select('month,board,rank,user_id,score').eq('rank', 1).order('month', { ascending: false }).limit(12);
      if (!data || !data.length) return [];
      const { data: ppl } = await this.sb.from('people').select('*').in('id', data.map(r => r.user_id)); const P = Object.fromEntries((ppl || []).map(p => [p.id, p]));
      return data.map(r => ({ month: r.month, board: r.board, score: +r.score, me: r.user_id === this.uid, name: r.board === 'pr' ? '@' + ((P[r.user_id] || {}).pr_handle || '') : (P[r.user_id] || {}).display_name || '', avatar: (P[r.user_id] || {}).avatar }));
    },
    async badges(uid) { const { data } = await this.sb.from('badges').select('code,month').eq('user_id', uid || this.uid); return data || []; },
    // Pre-accesso. Se il database non ha ancora queste funzioni, il sito resta aperto come prima.
    async appState() { const { data, error } = await this.sb.rpc('app_state'); if (!error && data) { this.gate = data; this._keep(); } return this.gate; },
    async myPass() { const { data } = await this.sb.rpc('my_pass'); return data || { card_no: this.me && this.me.card_no, members: this.gate.members || 0, invited: 0 }; },
    async setInviter(u) { const { data } = await this.sb.rpc('set_inviter', { p_username: u }); return data || 'non valido'; },
    async adminOpen(open, opensAt) { const { data, error } = await this.sb.rpc('admin_open', { p_open: !!open, p_opens_at: opensAt || null }); if (error) throw error; this.gate = data; return data; },
    async wrapped(year) { const { data } = await this.sb.rpc('my_wrapped', { p_year: year }); if (!data || !data.nights) return Object.assign(D.sampleWrapped(year), { sample: true, empty: true }); return data; },
    async prStats(mk) { const { data } = await this.sb.rpc('pr_dashboard', { p_month: mk }); const d = data || {}; return { rank: d.points ? +d.rank : null, total: +d.total || 0, clicks: +d.clicks || 0, liste: +d.liste || 0, entrati: +d.entrati || 0, points: +d.points || 0, best_price: d.best_price }; },
    async prList() { const { data } = await this.sb.rpc('pr_list'); return (data || []).map(r => ({ event_id: r.event_id, name: r.display_name, checked: r.checked })); },
    async updatePw(pw) { if ((pw || '').length < 6) return { error: 'Almeno 6 caratteri.' }; const { error } = await this.sb.auth.updateUser({ password: pw }); return error ? { error: 'Non riuscito. Riprova.' } : { ok: true }; },
    async becomePr(h) { const { data } = await this.sb.rpc('become_pr', { p_handle: h }); if (data === 'ok') { this.me.pr_handle = h.toLowerCase().replace(/^@/, ''); } return data || 'Non riuscito.'; },
    async myOffers() { const { data } = await this.sb.from('pr_offers').select('event_id,price').eq('pr_id', this.uid); return Object.fromEntries((data || []).map(r => [r.event_id, r.price])); },
    async setOffer(eid, price) { await this.sb.rpc('set_offer', { p_event: eid, p_price: price || '' }); },
    async offersFor(eid) { const { data } = await this.sb.rpc('offers_for', { p_event: eid }); return (data || []).map(r => ({ handle: r.handle, name: r.display_name, avatar: r.avatar, price: r.price, me: this.me && r.handle === this.me.pr_handle })); },
    async prPublic(handle) {
      const { data: p } = await this.sb.from('people').select('*').eq('pr_handle', handle).maybeSingle(); if (!p) return null;
      const { data: o } = await this.sb.from('pr_offers').select('event_id,price').eq('pr_id', p.id);
      return { id: p.id, handle, name: p.display_name, avatar: p.avatar, offers: Object.fromEntries((o || []).map(r => [r.event_id, r.price])), badges: await this.badges(p.id), me: p.id === this.uid };
    },
    async prClick(handle, eid) { await this.sb.rpc('pr_click', { p_handle: handle, p_event: eid, p_visitor: D.visitor() }); },
    async report(kind, eid, url, body) { const { error } = await this.sb.from('reports').insert({ user_id: this.uid, kind, event_id: eid || null, url: url || '', body: body || '' }); return error ? 'Invio non riuscito.' : 'ok'; },
    async adminExists() { const { data } = await this.sb.rpc('admin_exists'); return !!data; },
    async claimAdmin() { const { data } = await this.sb.rpc('claim_admin'); if (data) this.admin = true; return !!data; },
    async adminStats() { const { data, error } = await this.sb.rpc('admin_stats'); if (error) throw error; return data; },
    async adminMembers() { const { data, error } = await this.sb.rpc('admin_members'); if (error) throw error; return data || []; },
    async adminPassi() { const { data, error } = await this.sb.rpc('admin_passi'); if (error) throw error; return data || {}; },
    async track(what) { await this.sb.rpc('track', { p_what: what }); },
    async adminResolve(id, status) { await this.sb.from('reports').update({ status }).eq('id', id); },
    async deleteMe() { await this.sb.rpc('delete_me'); await this.signOut(); },
    async ping() { await this.sb.rpc('ping', { p_visitor: D.visitor() }); },
  });

  // Ogni azione aspetta il database. Senza rete risponde con quello che c'è qui, invece di rompersi.
  const NET = 'Non riesco a collegarmi. Controlla la rete e riprova.', E = () => ({ error: NET }), T = () => { throw new Error(NET); };
  const OFF = {
    signInGoogle: E, signInEmail: E, signUpEmail: E, joinWithUsername: E, linkGoogle: E, resetPw: E, saveProfile: E, updatePw: E, setGoing: E,
    usernameFree: () => true, adminExists: () => true, claimAdmin: () => false,
    checkIn: () => NET, addFriend: () => NET, becomePr: () => NET, report: () => NET, setInviter: () => NET,
    friends: () => [], boardUsers: () => [], boardPr: () => [], pastWinners: () => [], badges: () => [], prList: () => [], offersFor: () => [],
    loadFriendsGoing: () => ({}), loadCounts: () => ({}), myPass: () => ({}), prStats: () => ({}), myOffers: () => ({}), prPublic: () => null,
    appState() { return this.gate; }, wrapped: y => Object.assign(D.sampleWrapped(y), { sample: true }),
    adminStats: T, adminMembers: T, adminPassi: T, adminOpen: T, deleteMe: T, signOut: T,
    answerFriend: () => {}, setOffer: () => {}, prClick: () => {}, adminResolve: () => {}, track: () => {}, ping: () => {},
  };
  for (const k of Object.keys(OFF)) { const f = Cloud[k]; Cloud[k] = async function (...a) { return (await this.up()) ? f.apply(this, a) : OFF[k].apply(this, a); }; }

  D.store = CFG.supabaseUrl && CFG.supabaseKey ? Cloud : Demo;
  D.Demo = Demo;
})();
