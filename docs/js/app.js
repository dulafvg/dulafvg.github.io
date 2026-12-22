/* Dulà: schermate e navigazione. Chi entra deve capire subito cosa fare: una schermata, un'azione principale. */
(function () {
  const D = window.D, $ = D.$, $$ = D.$$, esc = D.esc, S = () => D.store, main = $('#main');
  // pending: la serata scelta da chi non ha ancora lo username. from: chi ha mandato il link.
  const st = { night: null, filter: 'all', q: '', board: 'users', fr: false, pending: null, from: null, reqs: [], install: null };
  let mapInst = null, timers = [], lastFocus = null;
  const SPIN = '<div class="spin" role="status" aria-label="Caricamento"></div>';

  const I = {
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    euro: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 6.5A7 7 0 1 0 17 17.5M4 10h9M4 14h9"/></svg>',
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c.8-4 3.8-6 7.500-6s6.700 2 7.500 6"/></svg>',
    google: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>',
  };
  const FILTERS = [['all', 'Tutte'], ['clu', 'Club', '#dcff4f'], ['liv', 'Live', '#ff86bb'], ['ape', 'Aperitivo', '#9fd8ff'], ['pia', 'Piazza', '#ffb877'], ['free', 'Gratis'], ['near', 'Vicino a te']];
  const first = me => ((me && (me.display_name || me.username)) || '').split(' ')[0];
  const link = h => D.ROOT + h;
  // La pagina di una serata ha la sua anteprima su WhatsApp e Instagram; ?da= dice chi l'ha mandata.
  const evLink = (id, q) => D.ROOT + 's/' + encodeURIComponent(id) + '/' + (q || (S().me && S().me.username ? '?da=' + encodeURIComponent(S().me.username) : ''));
  const prLink = (h, id) => evLink(id, '?pr=' + encodeURIComponent(h));
  const wa = t => 'https://wa.me/?text=' + encodeURIComponent(t);
  const once = (k, f) => { try { if (sessionStorage.getItem('dula-' + k)) return; sessionStorage.setItem('dula-' + k, 1); } catch (e) {} f(); };

  /* ---------- chi guarda senza account ---------- */
  const TOWN = 'dula-paese';
  function guest() { let t = null; try { t = localStorage.getItem(TOWN); } catch (e) {} return { home_town: t && S().towns[t] ? t : null, radius_km: 40, likes: [], taste: {} }; }
  const who = () => S().me || guest();
  const pl = (n, a, b) => (n === 1 ? a : b);
  const ev = id => S().events.find(e => e.id === id);
  const shares = () => { try { return +localStorage.getItem('dula-shares') || 0; } catch (e) { return 0; } };
  const bumpShares = () => { try { localStorage.setItem('dula-shares', shares() + 1); } catch (e) {} };

  /* ---------- pre-accesso: porte chiuse finché l'admin non apre ---------- */
  const closed = () => !S().isOpen() && !S().admin;
  const fmtN = n => (+n || 0).toLocaleString('it-IT');
  const fmtDT = iso => new Date(iso).toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const toLocalInput = iso => { const d = new Date(iso), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
  const LOCKED = 'Si sblocca quando Dulà apre';
  /* inviti: chi arriva da #/invito/username resta "di" quella persona per 30 giorni */
  const INV = 'dula-invito';
  function setInvite(u) { try { localStorage.setItem(INV, JSON.stringify({ u: String(u).toLowerCase().replace(/^@/, ''), at: Date.now() })); } catch (e) {} }
  function getInvite() { try { const a = JSON.parse(localStorage.getItem(INV) || 'null'); if (a && a.u && Date.now() - a.at < 30 * 864e5) return a.u; } catch (e) {} return null; }
  const inviteLink = me => link('?da=' + encodeURIComponent(me.username));

  /* ---------- link dei PR: chi arriva da lì resta "del PR" per 48 ore ---------- */
  const ATTR = 'dula-pr-link';
  function setAttr(h, eid) { try { localStorage.setItem(ATTR, JSON.stringify({ h: String(h).toLowerCase(), e: eid, at: Date.now() })); } catch (e) {} }
  function getAttr(eid) { try { const a = JSON.parse(localStorage.getItem(ATTR) || 'null'); if (a && a.e === eid && Date.now() - a.at < 48 * 3600e3) return a.h; } catch (e) {} return null; }

  /* ---------- pannello ---------- */
  function openSheet(html, mount, keep) {
    const sh = $('#sheet'), card = $('.sheet-card', sh), y = card.scrollTop;
    // Il tasto indietro del telefono chiude il pannello, non il sito.
    if (sh.hidden) { lastFocus = document.activeElement; history.pushState({ sheet: 1 }, ''); }
    $('#sheetBody').innerHTML = html; sh.hidden = false; document.body.style.overflow = 'hidden';
    card.scrollTop = keep ? y : 0;
    if (mount) mount($('#sheetBody'));
    const t = $('#sheetTitle'); if (t && !keep) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
  }
  // how: true = chiuso dal codice, 'back' = chiuso con il tasto indietro, vuoto = chiuso dalla persona.
  function closeSheet(how) {
    st.pending = null;
    const sh = $('#sheet'); if (sh.hidden) return;
    sh.hidden = true; document.body.style.overflow = ''; $('#sheetBody').innerHTML = '';
    if (history.state && history.state.sheet) { if (how) history.replaceState(null, ''); else history.back(); }
    if (how !== true && lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  window.addEventListener('popstate', () => { if (!$('#sheet').hidden && !(history.state && history.state.sheet)) closeSheet('back'); });
  async function shareSheet(title, make, name, text) {
    openSheet(`<div class="sheet-pad"><h2 class="x" id="sheetTitle">${title}</h2><p class="mu">Formato storia, pronta per Instagram, TikTok e WhatsApp.</p><div id="shPrev">${SPIN}</div><button class="btn wide" id="shGo" style="margin-top:18px" disabled>Condividi</button><p class="xs fa" style="margin-top:10px">Dal computer l'immagine si scarica: poi la carichi dal telefono.</p></div>`);
    const c = await make(); if (!$('#shPrev')) return;
    $('#shPrev').innerHTML = D.share.preview(c);
    const b = $('#shGo'); b.disabled = false;
    b.onclick = async () => { const r = await D.share.send(c, name, text); if (r !== 'cancel') { bumpShares(); S().track('condivide'); } if (r === 'download') D.toast('Immagine scaricata'); };
  }

  /* ---------- testata ---------- */
  function chrome(mode, key) {
    const top = $('#top'), me = S().me; top.hidden = mode === 'none'; top.classList.toggle('pub', mode === 'pub');
    $('.nav').hidden = mode !== 'app'; $('#enterBtn').hidden = mode !== 'pub';
    if (mode === 'app') { const a = $('#navAva'); a.innerHTML = me ? D.avatar(me.avatar) : I.user; a.classList.toggle('out', !me); $('#navTu').textContent = me ? 'Tu' : 'Entra'; }
    $$('.nav a').forEach(a => { const on = a.dataset.navKey === key; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }

  /* ---------- percorsi ---------- */
  function route() {
    closeSheet(true);
    timers.forEach(t => { clearInterval(t); clearTimeout(t); }); timers = [];
    if (mapInst) { mapInst.destroy(); mapInst = null; }
    document.body.style.overflow = '';
    const parts = location.hash.replace(/^#\/?/, '').split('/').map(p => { try { return decodeURIComponent(p); } catch (e) { return p; } });
    const me = S().me, ready = !!(me && me.username), r = parts[0] || '', shut = closed(), free = !me && !shut;
    const bar = ready || free ? 'app' : 'pub', home = () => history.replaceState(null, '', link('#/'));
    window.scrollTo({ top: 0, behavior: 'instant' });
    $('#preBar').hidden = !(ready && S().admin && !S().isOpen());
    if (r === 'invito' && parts[1]) { if (!me || parts[1].toLowerCase() !== me.username) setInvite(parts[1]); location.replace(link('#/')); return; }
    if (r === 'p' && parts[1] && parts[2]) { setAttr(parts[1], parts[2]); S().prClick(parts[1], parts[2]); location.replace(link('#/e/' + encodeURIComponent(parts[2]))); return; }
    if (r === 'privacy') { chrome(bar); return viewPrivacy(); }
    if (r === 'pr' && parts[1]) { chrome(bar); return viewPrPublic(parts[1].toLowerCase()); }
    if (r === 'e' && parts[1]) {
      home();
      const e = ev(parts[1]); if (e && e.end > D.now()) st.night = e.night;
      if (free || (ready && !shut)) { chrome('app', 'stasera'); viewHome(); } else if (ready) { chrome('none'); viewWait(); } else if (me) { chrome('none'); viewOnboarding(); } else { chrome('none'); viewLanding(); }
      openEvent(parts[1]); return;
    }
    if (!me && shut) { chrome('none'); return viewLanding(); }
    if (me && !ready) { chrome('none'); return viewOnboarding(); }
    // Le pagine personali chiedono lo username, tutto il resto si guarda liberamente.
    if (!me && ['tu', 'wrapped', 'admin'].includes(r)) { home(); chrome('app', 'stasera'); viewHome(); return openAuth(r === 'admin' ? 'login' : 'choose'); }
    // In pre-apertura restano aperte solo la pagina admin e l'area PR (per prenotare nome e prezzi).
    if (shut && r !== 'admin' && !(r === 'tu' && parts[1] === 'pr')) { chrome('none'); return viewWait(); }
    const key = { '': 'stasera', mappa: 'mappa', classifiche: 'classifiche', tu: 'tu', wrapped: 'tu', admin: 'tu' }[r] || 'stasera';
    chrome(shut && r === 'tu' ? 'none' : 'app', key);
    if (r === 'mappa') return viewMap();
    if (r === 'classifiche') return viewBoards();
    if (r === 'tu' && parts[1] === 'pr') return viewPrDash();
    if (r === 'tu') return viewMe();
    if (r === 'wrapped') return viewWrapped();
    if (r === 'admin') return viewAdmin();
    return viewHome();
  }

  /* ---------- riga serata ---------- */
  function evRow(e, opt = {}) {
    const v = S().venues[e.v], k = D.KIND[e.kind] || D.KIND.clu, going = S().going.has(e.id), fr = S().friendsOn[e.id] || [];
    const side = e.x ? '<span class="tag x0">Annullata</span>' : D.ageTag(e);
    const n = S().counts[e.id] || 0;
    const extra = going ? '<span class="me">Ci vai</span>' : fr.length ? `<span>${esc(fr[0])}${fr.length > 1 ? ' +' + (fr.length - 1) : ''}</span>` : n ? `<span>Ci vanno in ${n}</span>` : opt.price ? `<span>${esc(opt.price)}</span>` : '';
    const when = opt.day ? D.fmtShort(e.night) : e.timed ? e.t : 'Da conf.';
    return `<button type="button" class="ev${e.x ? ' gone' : ''}" data-ev="${e.id}" style="--k:${k[1]}"><span class="h${e.timed || opt.day ? '' : ' tbd'}">${when}</span><span><span class="t">${esc(e.title)}</span><span class="w">${esc(v.name)}, ${esc(v.town)}${opt.dist ? ', ' + D.dist(v, who(), S().towns) + ' km' : ''}</span></span><span class="r">${side}${extra}</span></button>`;
  }

  /* ================= landing ================= */
  function viewLanding() {
    const t = D.tonight(), evs = S().events.filter(e => e.night === t && !e.x), nv = new Set(evs.map(e => e.v)).size;
    const seen = new Set(), sample = [];
    for (const e of [...evs].filter(e => e.timed).sort((a, b) => (b.kind === 'clu') - (a.kind === 'clu') || a.start - b.start)) { if (seen.has(e.v) || D.allowed(e, null) === false) continue; seen.add(e.v); sample.push(e); if (sample.length === 5) break; }
    const yr = D.now().getFullYear(), pre = !S().isOpen(), g = S().gate || {}, inv = getInvite();
    const at = g.opens_at && new Date(g.opens_at) > D.now() ? g.opens_at : null;
    main.innerHTML = `<div class="land">
      <div class="land-top"><span class="logo">dulà<i></i></span><button class="btn gh sm" type="button" data-auth="login">Ho già un account</button></div>
      <section class="hero">
        <div>
          ${pre ? `<p class="pre">${inv ? `@${esc(inv)} ti ha invitato` : 'Pre-apertura'}</p>` : ''}
          <h1 class="x">Dove si va stasera?</h1>
          <p class="lead">Tutte le serate del Friuli Venezia Giulia in un posto: discoteche, live, aperitivi e feste in piazza. Entri e la serata giusta per te è già lì.</p>
          ${pre ? `<p class="pre-note">${at ? 'Apriamo ' + esc(fmtDT(at)) + '. ' : 'Apriamo a breve. '}Entra adesso: prenoti il tuo username e prendi la tessera da fondatore numerata${g.members > 20 ? `, come altre ${fmtN(g.members)} persone` : ''}.</p>` : ''}
          ${joinHtml('h')}
          <p class="friul">${pre ? 'Gratis. Chi entra prima ha il numero più basso.' : 'Gratis, senza email né password.'}</p>
        </div>
        <div class="hero-map"><div id="heroMap" style="position:absolute;inset:0"></div><div class="count"><b>${evs.length ? evs.length + ' ' + pl(evs.length, 'serata', 'serate') : 'Nuove serate'}</b><span class="mu">${evs.length ? 'stasera in ' + nv + ' ' + pl(nv, 'locale', 'locali') : 'ogni giorno'}, da Lignano a Trieste</span></div></div>
      </section>
      <section class="sec"><h2 class="x" style="margin-bottom:14px">Come funziona</h2>
        <ol class="steps"><li><b>Scegli lo username</b>Niente email, niente password: in dieci secondi sei dentro.</li><li><b>Fatti l'avatar</b>Capelli, felpa, pantaloni e scarpe. È quello che vedono gli amici e la classifica.</li><li><b>Esci</b>Ogni sera ti proponiamo la serata migliore per te e vedi quali amici ci vanno.</li></ol>
      </section>
      ${sample.length ? `<section class="sec"><div class="sec-h"><h2 class="x">Stasera, per esempio</h2></div><div class="list">${sample.map(e => evRow(e)).join('')}</div></section>` : ''}
      <section class="sec"><div class="teasers">
        <div class="teaser w"><span class="big">${yr}</span><h3 class="x">Il tuo anno in serate</h3><p style="margin:8px 0 0">A dicembre arriva il tuo Wrapped: serate, locali, la tua musica e chi c'era sempre. Da mettere in storia.</p></div>
        <div class="teaser c"><span class="big" style="color:var(--lime)">N.1</span><h3 class="x">Classifica del mese</h3><p class="mu" style="margin:8px 0 0">Fai check-in alle serate e sali. Il primo del mese prende un badge che resta sul profilo.</p></div>
        <div class="teaser p"><span class="big">PR</span><h3 class="x">Fai il PR?</h3><p class="mu" style="margin:8px 0 0">Un link per ogni serata, i tuoi prezzi in vista e la classifica dei PR. Chi vince ha la grafica pronta per Instagram e TikTok.</p></div>
      </div></section>
      <section class="sec" style="text-align:center"><h2 class="x">Allora, dove si va?</h2>${joinHtml('b')}</section>
      <footer class="foot"><span>Dulà, le serate del Friuli Venezia Giulia</span><a href="#/privacy">Privacy</a></footer>
    </div>`;
    bindJoin(main);
    const m = D.Map($('#heroMap'), { geo: S().geo, towns: S().towns, mini: true });
    m.setPins(pinsFor(t)); mapInst = m;
  }

  /* ================= ingresso: basta uno username ================= */
  const cleanU = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^@+/, '').replace(/\s+/g, '.').replace(/[^a-z0-9._]/g, '').slice(0, 20);
  function joinHtml(k, val, label) {
    return `<form class="join" data-join novalidate><label class="join-l" for="ju${k}">Scegli il tuo username</label>
      <div class="join-row"><span class="join-in"><span aria-hidden="true">@</span><input id="ju${k}" name="u" maxlength="20" value="${esc(val || '')}" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="come.ti.chiamano"></span><button class="btn" type="submit">${label || 'Entra'}</button></div>
      <p class="join-msg" role="status" aria-live="polite"></p></form>`;
  }
  function bindJoin(root) {
    $$('[data-join]', root).forEach(f => {
      const inp = f.u, msg = $('.join-msg', f), go = $('button[type=submit]', f), label = go.textContent; let tm;
      const say = (t, ok) => { msg.textContent = t; msg.classList.toggle('ok', !!ok); };
      inp.oninput = () => {
        const c = cleanU(inp.value); if (c !== inp.value) inp.value = c;
        clearTimeout(tm); if (c.length < 3) { say(c ? 'Almeno 3 caratteri.' : ''); return; }
        tm = setTimeout(async () => { const free = await S().usernameFree(c); if (inp.value === c) say(free ? `@${c} è libero.` : `@${c} è già preso. Provane un altro.`, free); }, 350);
      };
      f.onsubmit = async e => {
        e.preventDefault(); clearTimeout(tm);
        const u = cleanU(inp.value);
        if (!/^[a-z0-9._]{3,20}$/.test(u)) { say('Da 3 a 20 caratteri: lettere, numeri, punto e trattino basso.'); inp.focus(); return; }
        go.disabled = true; go.textContent = 'Un attimo...';
        const done = () => { go.disabled = false; go.textContent = label; }, pend = st.pending, town = guest().home_town;
        let r; const me = S().me;
        try {
          if (!(await S().usernameFree(u))) { done(); say(`@${u} è già preso. Provane un altro.`); inp.focus(); return; }
          r = me ? await S().saveProfile({ username: u, avatar: me.avatar && Object.keys(me.avatar).length ? me.avatar : D.randomAvatar(u) }) : await S().joinWithUsername(u, D.randomAvatar(u + ':' + Date.now()), town ? { home_town: town } : null);
        } catch (x) { r = { error: 'Non riesco a collegarmi. Riprova.' }; }
        done();
        if (r.error) { say(r.error); if (!me && S().me) route(); return; }
        S().track('entra');
        // Chi arriva dal link di un amico gli manda la richiesta: l'amico decide se accettarla.
        const inv = getInvite(); let asked = false;
        if (inv && inv !== u) { try { await S().setInviter(inv); asked = (await S().addFriend(inv)) === 'ok'; } catch (x) {} }
        closeSheet(true); S().ping(); route();
        if (pend && !closed()) { await setGoing(pend.id, true, pend.pr); return; }
        D.toast(closed() ? 'Sei dentro. Ecco la tua tessera.' : asked ? `Sei dentro. Richiesta di amicizia mandata a @${inv}.` : `Sei dentro, @${u}.`);
        setTimeout(() => { if (S().me && S().me.username === u && $('#sheet').hidden) openAvatar(true); }, 900);
      };
      if (inp.value) inp.oninput();
    });
  }
  function openAuth(mode, why, label) {
    if (mode === 'login' || mode === 'email') return openLogin(mode, why);
    openSheet(`<div class="sheet-pad"><h2 class="x" id="sheetTitle">Entra in Dulà</h2>
      <p class="mu" style="margin:8px 0 18px">${esc(why || 'Ti basta uno username. Niente email, niente password.')}</p>
      ${getInvite() ? `<p class="sm" style="margin:-8px 0 16px">Entrando mandi la richiesta di amicizia a @${esc(getInvite())}.</p>` : ''}
      ${joinHtml('s', '', label)}
      <p class="sm mu" style="margin-top:20px">Hai già un account? <button class="lk" type="button" data-auth="login">Accedi con Google o email</button></p>
      <p class="xs fa" style="margin-top:16px">Entrando accetti la <a href="#/privacy">privacy</a> di Dulà. Serve avere almeno 14 anni.</p></div>`, root => {
      bindJoin(root); setTimeout(() => { const i = $('[data-join] input', root); if (i) i.focus(); }, 60);
    });
  }

  /* ================= accesso per chi ha già un account ================= */
  function openLogin(mode, why) {
    let signup = false;
    const demo = S().mode === 'demo';
    openSheet(`<div class="sheet-pad"><h2 class="x" id="sheetTitle">Accedi</h2>
      <p class="mu" style="margin:8px 0 20px">${esc(why || 'Per chi è già entrato con Google o con email.')}</p>
      ${demo ? '<p class="box sm" style="margin:0 0 16px">Versione di prova: non si crea nessun account vero. Va bene qualsiasi email.</p>' : ''}
      <button class="btn gbtn wide" type="button" data-google>${I.google}Continua con Google</button>
      <div class="or">oppure con email</div>
      <form id="authF" novalidate>
        <label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" required></label>
        <label class="field"><span>Password</span><input type="password" name="pw" autocomplete="current-password" minlength="6" required></label>
        <p class="err" id="authErr" role="alert"></p>
        <button class="btn wide" type="submit" id="authGo">Accedi</button>
      </form>
      <div class="row wrap" style="justify-content:space-between;margin-top:16px"><button class="lk" type="button" id="authSwap"></button><button class="lk" type="button" id="authForgot">Password dimenticata?</button></div>
      <p class="xs fa" style="margin-top:22px">Entrando accetti la <a href="#/privacy">privacy</a> di Dulà. Serve avere almeno 14 anni.</p></div>`, root => {
      const f = $('#authF', root), err = $('#authErr', root), go = $('#authGo', root), swap = $('#authSwap', root);
      const paint = () => { go.textContent = 'Accedi'; swap.textContent = 'Prima volta? Ti basta uno username'; f.pw.autocomplete = 'current-password'; err.textContent = ''; };
      paint();
      swap.onclick = () => openAuth('choose');
      $('#authForgot', root).onclick = async () => { const em = f.email.value.trim(); if (!em) { err.textContent = 'Scrivi prima la tua email qui sopra.'; return; } const r = await S().resetPw(em); err.style.color = r.error ? '' : 'var(--mute)'; err.textContent = r.error || r.msg; };
      f.onsubmit = async ev2 => {
        ev2.preventDefault(); err.style.color = '';
        const em = f.email.value.trim(), pw = f.pw.value;
        if (!/.+@.+\..+/.test(em)) { err.textContent = 'Controlla l\'email.'; return; }
        if (pw.length < 6) { err.textContent = 'La password deve avere almeno 6 caratteri.'; return; }
        go.disabled = true; go.textContent = signup ? 'Creo l\'account...' : 'Entro...';
        const r = signup ? await S().signUpEmail(em, pw) : await S().signInEmail(em, pw);
        go.disabled = false; paint();
        if (r.error) { err.textContent = r.error; return; }
        if (r.msg) { err.style.color = 'var(--mute)'; err.textContent = r.msg; return; }
        closeSheet(true); S().ping(); route();
      };
      if (mode === 'email' || mode === 'signup') setTimeout(() => f.email.focus(), 60);
    });
  }
  async function google(btn) {
    if (btn) btn.disabled = true;
    const r = await S().signInGoogle();
    if (btn) btn.disabled = false;
    if (r && r.error) return D.toast(r.error);
    if (S().mode === 'demo') { closeSheet(true); route(); }
  }
  function openNewPw() {
    openSheet(`<div class="sheet-pad"><h2 class="x" id="sheetTitle">Nuova password</h2><p class="mu" style="margin:8px 0 18px">Scegli la password che userai da adesso.</p><form id="npF"><label class="field"><span>Nuova password</span><input type="password" name="pw" autocomplete="new-password" minlength="6" required></label><p class="err" role="alert"></p><button class="btn wide">Salva la password</button></form></div>`, root => {
      const f = $('#npF', root); f.onsubmit = async e => { e.preventDefault(); const r = await S().updatePw(f.pw.value); if (r.error) { $('.err', root).textContent = r.error; return; } closeSheet(); D.toast('Password cambiata'); route(); };
    });
  }

  /* ================= primo accesso con Google o email: manca solo lo username ================= */
  function viewOnboarding() {
    const me = S().me, sugg = cleanU(D.norm(first(me) || (me.email || '').split('@')[0]).slice(0, 14));
    main.innerHTML = `<div class="onb"><span class="logo">dulà<i></i></span>
      <h1 class="x" style="font-size:clamp(34px,8vw,50px);margin:28px 0 8px">Ultima cosa</h1>
      <p class="mu">Lo username lo usano gli amici per aggiungerti.</p>
      ${joinHtml('o', sugg.length >= 3 ? sugg : '', 'Vai alle serate')}
      <p class="xs fa" style="margin-top:18px">Hai sbagliato account? <button class="lk" type="button" id="onbOut">Esci</button></p></div>`;
    bindJoin(main);
    $('#onbOut').onclick = async () => { await S().signOut(); route(); };
  }

  /* ================= pre-apertura: sei dentro, ecco la tua tessera ================= */
  async function viewWait() {
    const me = S().me;
    main.innerHTML = `<div class="page">${SPIN}</div>`;
    let p = {}; try { await S().appState(); p = (await S().myPass()) || {}; } catch (e) {}
    if (S().me !== me || !closed()) return route();
    const g = S().gate || {}, no = p.card_no || me.card_no, members = Math.max(+p.members || 0, +g.members || 0, +no || 0);
    const at = g.opens_at && new Date(g.opens_at) > D.now() ? new Date(g.opens_at) : null;
    const t = D.tonight(), nT = S().events.filter(e => e.night === t && !e.x).length, demo = S().mode === 'demo';
    main.innerHTML = `<div class="wait">
      <div class="wait-top"><span class="logo">dulà<i></i></span><button class="btn gh sm" type="button" id="wOut">Esci</button></div>
      <p class="pre">Pre-apertura</p>
      <h1 class="x">Sei dentro, ${esc(first(me) || me.username)}.</h1>
      <p class="mu lead">Dulà apre presto. Il tuo username è prenotato e questa è la tua tessera da fondatore: il numero resta tuo.</p>
      <div class="pass">
        <div class="pass-h"><span class="logo">dulà<i></i></span><span>Tessera fondatore</span></div>
        <b class="pass-n">N.${no ? esc(no) : '...'}</b>
        <div class="pass-who"><span class="av">${D.avatar(me.avatar)}</span><span><b>${esc(me.display_name || me.username)}</b><span>@${esc(me.username)}</span></span></div>
        <div class="pass-f"><span>Friuli Venezia Giulia</span><span>${members ? 'su ' + fmtN(members) + (g.demo ? ' di prova' : '') : ''}</span></div>
      </div>
      ${at ? `<div class="cd-box"><p class="sm mu">Apriamo ${esc(fmtDT(at))}</p><div class="cd" id="cd" role="timer" aria-label="Tempo all'apertura"></div></div>`
        : '<p class="mu" style="margin:20px 0 0">Quando apriamo, entri e trovi subito la tua serata per stasera.</p>'}
      <div class="wait-cta"><button class="btn wide" type="button" id="wShare">Metti la tessera in storia</button><button class="btn gh wide" type="button" id="wInv">Invita gli amici</button></div>
      <section class="box inv">
        <h2 class="x" style="font-size:22px;margin-bottom:6px">Porta i tuoi amici</h2>
        <p class="sm mu">I 10 che portano più amici prima dell'apertura prendono il badge Apripista, che resta per sempre sul profilo.</p>
        <div class="stats two"><div><b>${+p.invited || 0}</b><span class="mu sm">${pl(+p.invited || 0, 'amico portato', 'amici portati')}</span></div><div><b>${p.invite_rank ? esc(p.invite_rank) + '°' : '-'}</b><span class="mu sm">tra chi invita</span></div></div>
        <div class="copyrow"><input id="wLink" readonly value="${esc(inviteLink(me))}" aria-label="Il tuo link di invito"><button class="btn sm" type="button" id="wCopy">Copia</button></div>
        ${p.inviter ? `<p class="xs fa" style="margin:10px 0 0">Ti ha invitato @${esc(p.inviter)}.</p>` : ''}
      </section>
      ${nT ? `<div class="tease"><b>${nT}</b><span>${pl(nT, 'serata', 'serate')} stasera in FVG. Le vedi appena apriamo.</span></div>` : ''}
      <section class="sec">${me.pr_handle
        ? `<div class="box"><h3>@${esc(me.pr_handle)} è tuo</h3><p class="sm mu">Il tuo nome da PR è prenotato. Puoi già mettere i prezzi sulle serate: all'apertura i tuoi link sono pronti.</p><a class="btn sm" href="#/tu/pr" style="margin-top:10px">Area PR</a></div>`
        : '<div class="box"><h3>Fai il PR?</h3><p class="sm mu">Prenota adesso il tuo nome da PR, prima che lo prenda qualcun altro. All\'apertura hai già i tuoi link pronti.</p><button type="button" class="btn sm" data-become-pr style="margin-top:10px">Prenota il nome da PR</button></div>'}</section>
      <div class="row wrap" style="margin-top:26px"><button type="button" class="btn gh sm" id="wAva">Modifica avatar</button><a class="btn gh sm" href="#/privacy">Privacy</a></div>
      ${demo ? '<p class="xs fa" style="margin-top:22px">Versione di prova. <button type="button" class="lk" id="wDemo">Guarda Dulà come sarà dopo l\'apertura</button> oppure <a class="lk" href="#/admin">apri la pagina admin</a>.</p>' : ''}
    </div>`;
    if (at) {
      const cd = $('#cd'), tick = () => {
        const ms = at - D.now(); if (ms <= 0) { timers.forEach(clearInterval); timers = []; return S().appState().finally(() => { route(); D.toast('Dulà è aperto. Ecco la tua serata.'); }); }
        const s = Math.floor(ms / 1000), v = [[Math.floor(s / 86400), 'giorni'], [Math.floor(s % 86400 / 3600), 'ore'], [Math.floor(s % 3600 / 60), 'minuti'], [s % 60, 'secondi']];
        cd.innerHTML = v.map(([n, l]) => `<div><b>${String(n).padStart(2, '0')}</b><span>${l}</span></div>`).join('');
      };
      tick(); timers.push(setInterval(tick, 1000));
    }
    const invText = `Sto entrando su Dulà, tutte le serate del FVG in un posto. Prendi la tessera prima che apra: ${inviteLink(me)}`;
    $('#wShare').onclick = () => shareSheet('La tua tessera', () => D.share.passCard(me, { no, members, at, url: demo ? '' : (location.host + location.pathname).replace(/\/(index\.html)?$/, '') }), 'dula-tessera-' + (no || 'fondatore'), invText);
    $('#wInv').onclick = async () => { try { if (navigator.share) { await navigator.share({ text: invText }); return; } } catch (e) { return; } copy(invText, 'Invito copiato'); };
    $('#wCopy').onclick = () => copy(inviteLink(me), 'Link copiato');
    $('#wOut').onclick = async () => { if (await leave()) { location.hash = '#/'; route(); } };
    $('#wAva').onclick = () => openAvatar();
    const wd = $('#wDemo'); if (wd) wd.onclick = async () => { await S().adminOpen(true); D.toast('Versione di prova: Dulà aperto'); route(); };
  }

  /* ================= stasera ================= */
  /* Le notti da scegliere: stasera, domani, ogni giorno con almeno una serata nelle prossime due settimane
     e le feste grandi (Capodanno, Ferragosto...) fino a due mesi prima. */
  function nights() {
    const t = D.tonight(), base = D.noon(t), now = D.now(), cnt = {}, out = [];
    for (const e of S().events) if (e.night >= t && !e.x && e.end > now && D.allowed(e, S().me)) cnt[e.night] = (cnt[e.night] || 0) + 1;
    for (let i = 0; i < 61; i++) {
      const x = D.addD(base, i), k = D.dk(x), n = cnt[k] || 0, sp = D.SPECIAL[k.slice(5)];
      if (i > 1 && (!n || (i > 14 && !(sp && n >= 5)))) continue;
      const wd = x.toLocaleDateString('it-IT', { weekday: 'long' }), d = x.getDate();
      out.push({ k, n, sp: !!sp, label: i === 0 ? 'Stasera' : i === 1 ? 'Domani' : sp ? sp[0] : D.cap(wd.slice(0, 3)) + ' ' + d, name: i === 0 ? 'Stasera' : i === 1 ? 'Domani' : sp ? sp[0] : D.cap(wd) + ' ' + d, phrase: i === 0 ? 'stasera' : i === 1 ? 'domani' : sp ? sp[1] : wd + ' ' + d });
    }
    return out;
  }
  const nightOf = () => nights().find(n => n.k === st.night) || { k: st.night, n: 0, name: '', label: '', phrase: '' };
  function pickNight() { const ns = nights(); if (!st.night || !ns.some(n => n.k === st.night)) st.night = (ns.find(n => n.n) || ns[0]).k; return ns; }
  const daysIn = ns => ns.map(n => `<button type="button" data-night="${n.k}" aria-pressed="${n.k === st.night}"${n.sp ? ' class="sp"' : ''}><b>${esc(n.label)}</b><span>${n.n ? n.n + ' ' + pl(n.n, 'serata', 'serate') : 'niente'}</span></button>`).join('');
  function setNight(k) {
    st.night = k;
    const box = $('.days'); if (box) $$('button', box).forEach(b => { const on = b.dataset.night === k; b.setAttribute('aria-pressed', on); if (on) box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2, behavior: D.RM ? 'auto' : 'smooth' }); });
    if ($('#homeH')) { if (st.q) { st.q = ''; $('#q').value = ''; } homeTitle(); drawPick(); drawList(); }
    if (mapInst && mapInst.setPins) mapInst.setPins(pinsFor(k), homeOf());
  }
  const ctx = () => ({ me: who(), venues: S().venues, towns: S().towns, friendsOn: id => S().friendsOn[id] || [], counts: S().counts, visits: S().visits(), dismissed: S().dismissed });
  function pinsFor(night) {
    const by = {}, now = D.now();
    for (const e of S().events) if (e.night === night && !e.x && e.end > now && D.allowed(e, S().me)) (by[e.v] = by[e.v] || []).push(e);
    return Object.entries(S().venues).map(([vid, v]) => {
      const es = by[vid];
      if (!es) return { id: 'v:' + vid, lat: v.lat, lon: v.lon, dot: 1, n: 0 };
      return { id: es[0].id, lat: v.lat, lon: v.lon, n: es.length, color: (D.KIND[es[0].kind] || D.KIND.clu)[1], label: `${v.name}: ${es[0].title}` };
    });
  }
  const homeOf = () => S().towns[who().home_town] || null;

  function homeTitle() { const n = nightOf(); $('#homeH').textContent = S().me ? n.name + ' per te' : 'Dove si va ' + n.phrase + '?'; }
  function viewHome() {
    const ns = pickNight(), me = S().me, inv = me ? null : getInvite(), town = who().home_town;
    const towns = Object.keys(S().towns).sort((x, y) => x.localeCompare(y, 'it'));
    main.innerHTML = `<div class="page with-map"><div>
        ${me ? `<p class="hello">Ciao ${esc(first(me))}</p>` : ''}
        <h1 class="x" id="homeH" style="font-size:clamp(34px,8.500vw,50px)"></h1>
        ${me ? '' : '<p class="mu lead-g">Discoteche, live, aperitivi e feste in piazza in tutto il Friuli Venezia Giulia. Guardi tutto gratis, senza registrarti.</p>'}
        ${inv ? `<div class="invite row"><span class="grow">@${esc(inv)} ti ha invitato su Dulà.</span><button type="button" class="btn sm dark" data-auth="choose">Entra</button></div>` : ''}
        <div id="reqBox"></div>
        <div class="days" role="group" aria-label="Quale sera" id="nightSeg">${daysIn(ns)}</div>
        <label class="from">Parto da <select id="fromTown">${town ? '' : '<option value="" selected>scegli il paese</option>'}${towns.map(t => `<option${t === town ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        <div id="pickBox"></div>
        <section class="sec"><div class="sec-h"><h2 class="x" id="listH" style="font-size:24px"></h2></div>
          <div class="search"><input type="search" id="q" placeholder="Cerca un locale, un paese, un DJ" aria-label="Cerca tra tutte le serate" value="${esc(st.q)}"></div>
          <div class="chips" role="group" aria-label="Filtra le serate">${FILTERS.map(([k, l, c]) => `<button class="chip" type="button" data-f="${k}" aria-pressed="${st.filter === k}">${c ? `<i class="dot" style="background:${c}"></i>` : ''}${l}</button>`).join('')}</div>
          <div id="listBox"></div>
        </section>
        ${me ? '' : `<section class="sec joinbox"><h2 class="x">Con chi ci vai?</h2><p class="mu" style="margin-top:10px">Con uno username segni dove vai, vedi dove vanno i tuoi amici e sali in classifica. Niente email, niente password.</p>${joinHtml('b')}<p class="sm mu">Sei già su Dulà? <button class="lk" type="button" data-auth="login">Accedi con Google o email</button></p></section>
        <section class="sec"><div class="box"><h3>Fai il PR?</h3><p class="sm mu">Un link per ogni serata, i tuoi prezzi in vista e la classifica dei PR del mese.</p><button type="button" class="btn gh sm" data-auth="choose">Inizia da uno username</button></div></section>`}
        <p class="xs fa" style="margin-top:26px">Manca una serata? <button class="lk" type="button" data-report="serata">Segnalala</button>${me ? '' : ' <a class="lk" href="#/privacy" style="margin-left:14px">Privacy</a>'}</p>
      </div><aside class="side" id="sideMap" aria-label="Mappa delle serate"></aside></div>`;
    $('.chips').onclick = e => {
      const b = e.target.closest('.chip'); if (!b) return;
      if (b.dataset.f === 'near' && !who().home_town) { const s = $('#fromTown'); s.focus(); D.toast('Scegli prima da dove parti'); return; }
      st.filter = st.filter === b.dataset.f ? 'all' : b.dataset.f; $$('.chips .chip').forEach(x => x.setAttribute('aria-pressed', x.dataset.f === st.filter)); drawList();
    };
    $('#fromTown').onchange = async e => {
      const t = e.target.value; if (!t) return;
      const o = e.target.querySelector('option[value=""]'); if (o) o.remove();
      try { localStorage.setItem(TOWN, t); } catch (x) {}
      if (S().me) { const r = await S().saveProfile({ home_town: t }); if (r.error) { D.toast(r.error); return; } }
      if ($('#pickBox')) { drawPick(); drawList(); } if (mapInst && mapInst.setPins) mapInst.setPins(pinsFor(st.night), homeOf());
    };
    let qt; $('#q').oninput = e => { clearTimeout(qt); qt = setTimeout(() => { st.q = e.target.value; drawList(); }, 160); };
    if (!me) bindJoin(main);
    homeTitle(); drawPick(); drawList(); drawReqs();
    const on = $('.days [aria-pressed="true"]'), bx = $('.days'); if (on) bx.scrollLeft = on.offsetLeft - (bx.clientWidth - on.offsetWidth) / 2;
    if (matchMedia('(min-width:1000px)').matches) { mapInst = D.Map($('#sideMap'), { geo: S().geo, towns: S().towns, onPin: id => openEvent(id) }); mapInst.setPins(pinsFor(st.night), homeOf()); }
    loadPeople();
  }
  /* Chi ci va: amici per nome, tutti gli altri solo come numero. */
  function loadPeople() {
    const t = D.tonight(), to = D.dk(D.addD(D.noon(t), 60));
    Promise.all([S().loadFriendsGoing(t, to), S().loadCounts(t, to)]).then(([f, c]) => { if ($('#pickBox') && (Object.keys(f || {}).length || Object.keys(c || {}).length)) { drawPick(); drawList(); } }, () => {});
  }
  /* Richieste di amicizia in arrivo: si accettano dalla prima schermata. */
  async function loadReqs() {
    if (!S().me || !S().me.username) { st.reqs = []; return; }
    st.reqs = (await S().friends()).filter(f => f.incoming && f.status !== 'accepted'); drawReqs();
  }
  function drawReqs() {
    $('#navAva').parentElement.classList.toggle('dot', !!(S().me && st.reqs.length));
    const box = $('#reqBox'); if (!box) return;
    box.innerHTML = st.reqs.slice(0, 3).map(f => `<div class="friend req"><span class="av">${D.avatar(f.avatar)}</span><span><b>@${esc(f.username)}</b><br><span class="sm mu">vuole vedere dove vai</span></span><span class="row"><button type="button" class="btn sm" data-fa="${f.id}">Accetta</button><button type="button" class="ic" data-fd="${f.id}" aria-label="Rifiuta">${I.x}</button></span></div>`).join('');
    box.onclick = async e => { const a = e.target.closest('[data-fa]'), d = e.target.closest('[data-fd]'); if (!a && !d) return; (a || d).disabled = true; await S().answerFriend((a || d).dataset.fa || (a || d).dataset.fd, !!a); if (a) D.toast('Siete amici: adesso vedete dove andate'); await loadReqs(); loadPeople(); };
  }
  /* Il database è arrivato dopo la prima schermata: si aggiorna quello che si vede, senza toccare il resto. */
  function soft() {
    if ($('#homeH')) { const x = $('.days').scrollLeft, ns = pickNight(); $('.days').innerHTML = daysIn(ns); $('.days').scrollLeft = x; homeTitle(); drawPick(); drawList(); }
    else if ($('#mapPage')) { $('.days').innerHTML = daysIn(pickNight()); }
    if (mapInst && mapInst.setPins) mapInst.setPins(pinsFor(st.night), homeOf());
  }

  function bigNight() {
    const cur = nightOf(); if (cur.sp) return '';
    const b = nights().filter(n => n.sp && n.n >= 10 && n.n > cur.n).sort((x, y) => y.n - x.n)[0];
    return b ? `<button type="button" class="big-n" data-night="${b.k}"><b class="x">${esc(b.name)}</b><span>${b.n} serate in regione. Scegli la tua</span></button>` : '';
  }
  function drawPick() {
    const box = $('#pickBox'); if (!box) return;
    const recs = D.recommend(S().events, ctx(), st.night);
    if (!recs.length) {
      const now = D.now(), all = S().events.filter(e => e.night === st.night && !e.x && e.end > now).length;
      box.innerHTML = `<div class="quiet"><h2 class="x" style="font-size:24px">${all ? 'Le hai scartate tutte' : st.night === D.tonight() ? 'Stasera è tranquilla' : 'Ancora niente in programma'}</h2><p class="mu" style="margin-top:8px">${all ? 'Guarda la lista qui sotto o prova un altro giorno.' : 'Prova un altro giorno: le serate nuove arrivano da sole, due volte al giorno.'}</p>${all ? '<button class="btn gh sm" type="button" id="unNope">Rimetti le serate scartate</button>' : ''}</div>${bigNight()}`;
      const u = $('#unNope'); if (u) u.onclick = () => { for (const e of S().events) if (e.night === st.night) delete S().dismissed[e.id]; try { localStorage.setItem('dula-nope', JSON.stringify(S().dismissed)); } catch (x) {} drawPick(); };
      return;
    }
    const [a, ...rest] = recs, e = a.e, v = S().venues[e.v], going = S().going.has(e.id), tags = D.ageTag(e) + (e.price ? `<span class="tag">${esc(D.shortPrice(e.price))}</span>` : '');
    // Nelle sere con poco in programma la festa grande va in alto.
    const big = bigNight(), few = nightOf().n < 5;
    box.innerHTML = `${few ? big : ''}<article class="pick" id="pick" aria-label="Serata consigliata">
        <div class="art" data-ev="${e.id}" role="button" tabindex="0" aria-label="Apri ${esc(e.title)}">${D.poster(e)}<span class="when">${esc(D.startsIn(e))}</span></div>
        <div class="body"><h2 class="x">${esc(e.title)}</h2><p class="where">${esc(v.name)}, ${esc(v.town)}</p>
          ${tags ? `<div class="tags">${tags}</div>` : ''}
          ${a.why.length ? `<ul class="why" aria-label="Perché te la consigliamo">${a.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : '<div style="height:16px"></div>'}
          <div class="acts"><button type="button" class="btn${going ? ' on' : ''}" data-going="${e.id}">${going ? 'Ci vai' : 'Ci vado'}</button><button type="button" class="btn gh" data-share-ev="${e.id}">Invita</button><button type="button" class="ic" data-nope="${e.id}" aria-label="Non fa per me, fammi vedere un'altra serata">${I.x}</button></div>
        </div></article>
      ${rest.length ? `<h3 class="x" style="margin:22px 0 2px;font-size:19px">Oppure</h3><div class="alts">${rest.map(r => { const w = S().venues[r.e.v]; return `<button type="button" class="alt" data-ev="${r.e.id}"><div class="art">${D.poster(r.e, 300, 120)}</div><span><b>${esc(r.e.title)}</b><span class="mu sm">${esc(w.name)}, ${r.e.timed ? r.e.t : 'orario da confermare'}</span></span></button>`; }).join('')}</div>` : ''}${few ? '' : big}`;
  }
  function drawList() {
    const box = $('#listBox'); if (!box) return;
    const me = who(), q = D.norm(st.q), now = D.now();
    let evs = q
      ? S().events.filter(e => e.night >= D.tonight() && (D.norm(e.title).includes(q) || D.norm(S().venues[e.v].name).includes(q) || D.norm(S().venues[e.v].town).includes(q)))
      : S().events.filter(e => e.night === st.night);
    evs = evs.filter(e => (e.end > now || e.x) && D.allowed(e, me));
    const f = st.filter;
    if (['clu', 'liv', 'ape', 'pia'].includes(f)) evs = evs.filter(e => e.kind === f);
    if (f === 'free') evs = evs.filter(e => D.isFree(e.price));
    if (f === 'near') { evs = evs.filter(e => D.dist(S().venues[e.v], me, S().towns) <= (me.radius_km || 40)).sort((a, b) => D.dist(S().venues[a.v], me, S().towns) - D.dist(S().venues[b.v], me, S().towns)); }
    $('#listH').textContent = q ? `Risultati per "${st.q.trim()}" (${evs.length})` : evs.length ? `${evs.length} ${pl(evs.length, 'serata', 'serate')} ${nightOf().phrase}` : 'Tutte le serate';
    if (!evs.length) { box.innerHTML = `<p class="empty">${q ? 'Nessuna serata con questo nome nei prossimi mesi.' : f === 'all' ? 'Nessuna serata in questa data per ora.' : 'Nessuna serata con questo filtro.'}</p>`; return; }
    if (q) {
      let html = '', last = '';
      for (const e of evs.slice(0, 120)) { if (e.night !== last) { last = e.night; html += `<p class="night-h">${esc(D.cap(D.nightLabel(e.night)))}</p>`; } html += evRow(e, { dist: f === 'near' }); }
      box.innerHTML = `<div class="list">${html}</div>`;
    } else box.innerHTML = `<div class="list">${evs.map(e => evRow(e, { dist: f === 'near' })).join('')}</div>`;
  }

  /* ================= serata ================= */
  async function openEvent(id, keep) {
    let e = ev(id);
    if (!e) { await S().up(); e = ev(id); }
    if (!e) { D.toast('Questa serata è passata. Ecco le prossime.'); return; }
    if (!keep) { S().learn(e, 0.3); once('vista-' + id, () => S().track('apre_serata')); }
    const v = S().venues[e.v], me = S().me, going = S().going.has(e.id), attr = getAttr(e.id), fr = S().friendsOn[e.id] || [];
    const now = D.now(), open = now >= new Date(+e.start - 3600e3) && now <= new Date(+e.end + 3600e3);
    const checked = S().checkins.some(c => c.eid === e.id);
    const ready = me && me.username;
    const genres = e.g.filter(g => D.GENRES[g] && !D.KIND[g]), n = S().counts[e.id] || 0;
    const from = st.from && st.from.id === e.id && !(me && me.username === st.from.u) ? st.from.u : null;
    openSheet(`<div data-evsheet="${e.id}"><div class="art">${D.poster(e, 480, 220)}<span class="when" style="position:absolute;left:16px;bottom:16px;background:rgba(31,8,23,.82);padding:7px 12px;border-radius:99px;font-weight:700;font-size:14px">${esc(e.x ? 'Annullata' : D.startsIn(e))}</span></div>
      <div class="sheet-pad">
        <h2 class="x" id="sheetTitle">${esc(e.title)}</h2>
        <p class="mu" style="margin:6px 0 12px">${esc(v.name)}, ${esc(v.town)}</p>
        <div class="tags">${e.x ? '<span class="tag x0">Annullata</span>' : ''}${D.ageTag(e)}<span class="tag">${(D.KIND[e.kind] || D.KIND.clu)[0]}</span>${genres.map(g => `<span class="tag">${D.GENRES[g]}</span>`).join('')}</div>
        <div class="facts">
          <div>${I.clock}<span>${esc(D.cap(D.fmtDay(e.night)))}<br><span class="mu">${e.timed ? e.t + ' - ' + D.fmtTime(e.end) : 'Orario da confermare'}</span></span></div>
          <div>${I.pin}<span>${esc(v.name)}${v.addr ? ', ' + esc(v.addr) : ''}<br><span class="mu">${esc(v.town)}${me && me.home_town ? ', ' + D.dist(v, me, S().towns) + ' km da ' + esc(me.home_town) : ''}</span></span></div>
          ${e.price ? `<div>${I.euro}<span>${esc(e.price)}</span></div>` : ''}
          ${!e.age && e.kind === 'clu' && !e.x ? `<div>${I.info}<span class="mu">Età minima non indicata: chiedi al locale.</span></div>` : ''}
          ${e.note ? `<div>${I.info}<span>${esc(e.note)}</span></div>` : ''}
        </div>
        ${from ? `<p class="invite">@${esc(from)} ti ha mandato questa serata. ${going ? 'Ci vai.' : 'Ci vai?'}</p>` : ''}
        ${attr && !going ? `<p class="invite">Link di @${esc(attr)}: premi Ci vado e finisci nella sua lista.</p>` : ''}
        ${!e.x ? `<div class="acts3" style="margin-top:14px"><button type="button" class="btn${going ? ' on' : ''}" data-going="${e.id}">${going ? 'Ci vai' : 'Ci vado'}</button><a class="btn gh" href="${D.mapsUrl(v)}" target="_blank" rel="noopener">Portami lì</a><button type="button" class="btn gh" data-share-ev="${e.id}">Condividi</button></div>` : ''}
        ${ready && open && !e.x ? `<div class="box"><h3>${checked ? 'Check-in fatto' : 'Sei qui?'}</h3>${checked ? '<p class="sm mu">Questa serata conta per la classifica del mese.</p>' : `<p class="sm mu">Il check-in conta per la classifica del mese. Usiamo la posizione solo per vedere che sei al locale, poi la buttiamo.${S().mode === 'demo' ? ' Nella prova funziona ovunque.' : ''}</p><p class="err"></p><button type="button" class="btn wide" data-checkin="${e.id}">Fai check-in</button>`}</div>` : ''}
        ${ready ? `<div class="box"><h3>${n ? `Ci vanno in ${n}` : 'Amici che ci vanno'}</h3>${fr.length ? `<p>${n ? 'Tra gli amici: ' : ''}${fr.map(esc).join(', ')}</p>` : `<p class="sm mu">${n ? 'Nessuno dei tuoi amici, per ora.' : 'Ancora nessuno.'} Mandala a qualcuno e vedi chi ci sta.</p>`}</div>` : n ? `<div class="box"><h3>Ci vanno in ${n}</h3><p class="sm mu">Con uno username vedi se c'è qualcuno che conosci.</p></div>` : ''}
        ${e.kind === 'clu' && !e.x ? `<div class="box" id="offBox"><h3>Entra in lista con un PR</h3>${SPIN}</div>` : ''}
        <p class="xs fa" style="margin-top:18px">Orari e prezzi possono cambiare. <button type="button" class="lk" data-report="errore" data-eid="${e.id}">Segnala un errore</button></p>
      </div></div>`, null, keep);
    if (e.kind === 'clu' && !e.x) {
      const eur = p => { if (/gratis|omaggio|free/i.test(p || '')) return 0; const m = String(p || '').match(/\d+(?:[.,]\d+)?/); return m ? +m[0].replace(',', '.') : 999; };
      const offers = (await S().offersFor(e.id)).sort((x, y) => eur(x.price) - eur(y.price)), box = $('#offBox');
      if (!box || !$('[data-evsheet="' + e.id + '"]')) return;
      const best = offers.length > 1 && eur(offers[0].price) < eur(offers[1].price);
      const mine = getAttr(e.id) || (S().goingPr && S().goingPr[e.id]);
      box.innerHTML = `<h3>Entra in lista con un PR</h3>` + (offers.length
        ? offers.map((o, i) => `<div class="offer"><span class="av">${D.avatar(o.avatar)}</span><span><b>@${esc(o.handle)}</b>${o.demo ? '<span class="demo-tag">di prova</span>' : ''}<br><span class="sm mu">${esc(o.price)}</span>${i === 0 && best ? '<br><span class="tag" style="margin-top:4px;background:var(--lime);color:var(--on-lime)">Prezzo migliore</span>' : ''}</span>${o.me ? '<span class="sm mu">Sei tu</span>' : `<button type="button" class="btn sm${mine === o.handle ? ' on' : ' gh'}" data-pick-pr="${esc(o.handle)}" data-eid="${e.id}">${mine === o.handle ? 'Scelto' : 'Scegli'}</button>`}</div>`).join('')
        : `<p class="sm mu">Nessun PR ha ancora messo un prezzo per questa serata.${me && me.pr_handle ? ' Aggiungi il tuo dall\'area PR.' : ''}</p>`);
    }
  }
  async function toggleGoing(id, btn) {
    const on = !S().going.has(id), pr = on ? getAttr(id) : null;
    if (!S().me) return askJoin(id, pr);
    if (closed()) return D.toast(LOCKED);
    if (btn) btn.disabled = true;
    await setGoing(id, on, pr);
    if (btn && btn.isConnected) btn.disabled = false;
  }
  /* Chi non ha ancora lo username lo sceglie qui, e la serata resta sua. */
  function askJoin(id, pr) {
    const e = ev(id); S().track('prova_ci_vado');
    openAuth('choose', pr ? `Scegli uno username ed entri nella lista di @${pr}.` : `Con uno username segni che ci vai${e ? ': ' + e.title : ''}. Niente email, niente password.`, 'Ci vado');
    st.pending = { id, pr };
  }
  async function setGoing(id, on, pr) {
    const e = ev(id), r = await S().setGoing(id, on, pr);
    if (r && r.error) return D.toast(r.error);
    if (!on) { D.toast('Tolta dalle tue serate'); return refresh(id); }
    S().learn(e, 1.5); S().track('ci_vado'); refresh(id); bring(e, pr);
  }
  /* Il momento buono per invitare è adesso: hai appena detto che ci vai. */
  function bring(e, pr) {
    const v = S().venues[e.v], url = evLink(e.id), day = D.nightLabel(e.night);
    const txt = `Ci vado: ${e.title}, ${day}${e.timed ? ' alle ' + e.t : ''} a ${v.name}, ${v.town}. Vieni? ${url}`;
    openSheet(`<div class="sheet-pad"><h2 class="x" id="sheetTitle">Ci vai. Chi porti?</h2>
      <p class="mu" style="margin:8px 0 18px">${esc(e.title)}, ${esc(day)} a ${esc(v.name)}.${pr ? ` Sei nella lista di @${esc(pr)}.` : ''}</p>
      <a class="btn wide" href="${esc(wa(txt))}" target="_blank" rel="noopener" data-sent>Mandala su WhatsApp</a>
      <button type="button" class="btn gh wide" id="brStory" style="margin-top:10px">Mettila in storia</button>
      <button type="button" class="btn gh wide" id="brCopy" style="margin-top:10px">Copia il link</button>
      <p class="sm mu" style="margin-top:16px">Chi apre il link vede subito la serata e, se entra, ti manda la richiesta di amicizia.</p></div>`, root => {
      $('[data-sent]', root).onclick = () => { bumpShares(); S().track('condivide'); };
      $('#brStory', root).onclick = () => shareEvent(e.id);
      $('#brCopy', root).onclick = () => { S().track('condivide'); copy(url, 'Link copiato'); };
    });
  }
  function refresh(id) {
    if ($('#pickBox')) { drawPick(); drawList(); }
    const s = $('[data-evsheet]'); if (s && s.dataset.evsheet === id) openEvent(id, true);
    if (location.hash === '#/tu' && $('#sheet').hidden) viewMe();
  }
  async function pickPr(handle, eid) {
    setAttr(handle, eid);
    if (!S().me) return askJoin(eid, handle);
    if (closed()) return D.toast(LOCKED);
    await setGoing(eid, true, handle);
  }
  async function doCheckin(id, btn) {
    if (closed()) return D.toast(LOCKED);
    btn.disabled = true; btn.textContent = 'Controllo dove sei...';
    const r = await S().checkIn(id);
    if (r === 'ok') { D.toast('Check-in fatto: conta per la classifica'); refresh(id); return; }
    btn.disabled = false; btn.textContent = 'Riprova';
    const p = btn.parentElement.querySelector('.err'); if (p) p.textContent = r;
  }
  function shareEvent(id) {
    const e = ev(id), v = S().venues[e.v], me = S().me, url = evLink(e.id);
    const txt = `${D.cap(D.nightLabel(e.night))}${e.timed ? ' alle ' + e.t : ''}: ${e.title} a ${v.name}, ${v.town}. Ci vieni? ${url}`;
    shareSheet('Manda la serata', () => D.share.eventCard(e, v, me && me.username ? me : null), 'dula-' + e.id, txt);
    const go = $('#shGo'), more = document.createElement('div'); more.className = 'two'; go.textContent = 'Mettila in storia';
    more.innerHTML = `<a class="btn gh" href="${esc(wa(txt))}" target="_blank" rel="noopener">WhatsApp</a><button type="button" class="btn gh">Copia il link</button>`;
    more.firstChild.onclick = () => { bumpShares(); S().track('condivide'); };
    more.lastChild.onclick = () => { S().track('condivide'); copy(url, 'Link copiato'); };
    go.after(more);
  }
  async function copy(text, msg) { try { await navigator.clipboard.writeText(text); D.toast(msg || 'Copiato'); } catch (e) { prompt('Copia il link', text); } }

  function openReport(kind, eid) {
    if (!S().me) return openAuth('choose', 'Entra per mandarci una segnalazione.');
    const e = eid && ev(eid);
    openSheet(`<div class="sheet-pad"><h2 class="x" id="sheetTitle">${kind === 'errore' ? 'Segnala un errore' : 'Segnala una serata'}</h2>
      <p class="mu" style="margin:8px 0 18px">${kind === 'errore' ? `Cosa non torna${e ? ' in ' + esc(e.title) : ''}? Orario, prezzo, età, serata annullata.` : 'Conosci una serata che manca? Scrivi dove e quando e, se c\'è, il link al post o alla pagina.'}</p>
      <form id="repF"><label class="field"><span>Cosa ci devi dire</span><textarea name="body" maxlength="800" required></textarea></label>
      ${kind === 'serata' ? '<label class="field"><span>Link <small class="fa">Facoltativo</small></span><input type="text" name="url" inputmode="url" placeholder="instagram.com/..."></label>' : ''}
      <p class="err" role="alert"></p><button class="btn wide">Invia la segnalazione</button></form></div>`, root => {
      const f = $('#repF', root);
      f.onsubmit = async x => { x.preventDefault(); const body = f.body.value.trim(); if (body.length < 5) { $('.err', root).textContent = 'Scrivi qualche parola in più.'; return; } const r = await S().report(kind, eid || null, f.url ? f.url.value.trim() : '', body); if (r !== 'ok') { $('.err', root).textContent = r; return; } closeSheet(); D.toast('Segnalazione inviata, grazie'); };
    });
  }

  /* ================= mappa ================= */
  function viewMap() {
    const ns = pickNight();
    main.innerHTML = `<div class="map-page" id="mapPage"><h1 class="x" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Mappa delle serate</h1><div id="bigMap" style="position:absolute;inset:0"></div><div class="map-head"><div class="days" role="group" aria-label="Quale sera" id="mapSeg">${daysIn(ns)}</div></div></div>`;
    const top = $('#top').getBoundingClientRect().bottom; $('#mapPage').style.top = Math.max(0, top) + 'px';
    mapInst = D.Map($('#bigMap'), { geo: S().geo, towns: S().towns, onPin: id => openEvent(id) });
    mapInst.setPins(pinsFor(st.night), homeOf());
    const on = $('.days [aria-pressed="true"]'), bx = $('.days'); if (on) bx.scrollLeft = on.offsetLeft - (bx.clientWidth - on.offsetWidth) / 2;
  }

  /* ================= classifiche ================= */
  function viewBoards() {
    const mk = D.monthKey(), left = D.daysLeftInMonth();
    main.innerHTML = `<div class="page"><h1 class="x" style="font-size:clamp(34px,8vw,52px)">Classifiche</h1>
      <p class="mu" style="margin:8px 0 18px">${D.cap(D.monthName(mk))} ${mk.slice(0, 4)}. ${left ? `Si chiude tra ${left} ${pl(left, 'giorno', 'giorni')}` : 'Si chiude stanotte'}: il primo prende il badge del mese.</p>
      <div class="seg" role="group" aria-label="Quale classifica" id="boardSeg"><button type="button" data-b="users" aria-pressed="${st.board === 'users'}">Chi esce di più</button><button type="button" data-b="pr" aria-pressed="${st.board === 'pr'}">PR del mese</button></div>
      <div id="boardBox">${SPIN}</div>
      <section class="sec" id="pastBox"></section></div>`;
    $('#boardSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.board = b.dataset.b; $$('#boardSeg button').forEach(x => x.setAttribute('aria-pressed', x === b)); drawBoard(); };
    drawBoard(); drawPast();
  }
  const podium = (rows, val) => { const o = [rows[1], rows[0], rows[2]]; return `<div class="podium">${o.map((r, i) => r ? `<div class="pod p${[2, 1, 3][i]}"><span class="av">${D.avatar(r.avatar)}</span><b class="sm">${esc(r.handle ? '@' + r.handle : r.name)}</b>${r.demo ? '<span class="demo-tag" style="margin:0">di prova</span>' : ''}<span class="n">${val(r)}</span><span class="step">${[2, 1, 3][i]}°</span></div>` : '<div></div>').join('')}</div>`; };
  async function drawBoard() {
    const box = $('#boardBox'); if (!box) return; box.innerHTML = SPIN;
    const mk = D.monthKey(), me = S().me, b = st.board;
    if (b === 'users') {
      const rows = await S().boardUsers(mk, st.fr); if (!$('#boardBox') || st.board !== 'users') return;
      const mine = rows.find(r => r.me);
      box.innerHTML = `${me ? `<div class="row" style="margin-top:16px"><div class="seg" role="group" aria-label="Chi vedere" id="frSeg" style="flex:none"><button type="button" data-fr="0" aria-pressed="${!st.fr}">Tutti</button><button type="button" data-fr="1" aria-pressed="${st.fr}">Amici</button></div></div>` : ''}
        ${rows.length >= 1 && rows[0].nights > 0 ? podium(rows, r => r.nights) : `<div class="free-n"><b class="x">N.1</b><p>È libero. ${st.fr ? 'Tra i tuoi amici basta un check-in per prenderlo.' : `Basta un check-in per essere in testa a ${D.monthName(mk)}.`}</p><a class="btn sm dark" href="#/">Scegli una serata</a></div>`}
        <div>${rows.filter(r => r.nights > 0).slice(3, 50).map(r => `<div class="rank${r.me ? ' me' : ''}"><span class="p">${r.rank}</span><span class="av">${D.avatar(r.avatar)}</span><span><b>${esc(r.name)}${r.demo ? '<span class="demo-tag">di prova</span>' : ''}</b><span class="mu sm">@${esc(r.username || '')}</span></span><span class="s">${r.nights}<small>${pl(r.nights, 'serata', 'serate')}</small></span></div>`).join('')}</div>
        ${!me ? '<div class="row" style="margin-top:18px"><button type="button" class="btn wide" data-auth="choose">Entra in classifica</button></div>' : `<div class="rank me mine"><span class="p">${mine && mine.nights ? mine.rank : '-'}</span><span class="av">${D.avatar(me.avatar)}</span><span><b>${mine && mine.nights ? `Sei ${mine.rank}° con ${mine.nights} ${pl(mine.nights, 'serata', 'serate')}` : 'Non sei ancora in classifica'}</b><span class="mu sm">${mine && mine.nights ? 'Fai check-in alle prossime serate per salire' : 'Fai check-in a una serata per entrare'}</span></span>${mine && mine.nights ? '<button type="button" class="btn sm" id="shareRank">Condividi</button>' : '<a class="btn sm" href="#/">Serate</a>'}</div>`}
        <div class="box" style="margin-top:22px"><h3>Come si sale</h3><p class="sm mu">Conta una serata per ogni check-in fatto al locale, entro 300 metri e durante la serata. A pari serate vince chi ha girato più locali. Il 1° del mese prende il badge N.1, il 2° e il 3° il badge Podio.</p></div>`;
      if (me) $('#frSeg').onclick = e => { const x = e.target.closest('button'); if (!x) return; st.fr = x.dataset.fr === '1'; drawBoard(); };
      const sh = $('#shareRank'); if (sh) sh.onclick = () => shareSheet('La tua posizione', () => D.share.userCard({ rank: mine.rank, month: mk, name: me.display_name || me.username, avatar: me.avatar, nights: mine.nights, venues: mine.venues }), 'dula-classifica', `Sono ${mine.rank}° nella classifica serate di ${D.monthName(mk)} su Dulà. ${link('#/')}`);
    } else {
      const rows = await S().boardPr(mk); if (!$('#boardBox') || st.board !== 'pr') return;
      const mine = rows.find(r => r.me), top = rows.filter(r => r.points > 0);
      box.innerHTML = `${top.length ? podium(top, r => r.points) : '<p class="empty">Nessun punto ancora questo mese.</p>'}
        <div>${top.slice(3, 50).map(r => `<div class="rank${r.me ? ' me' : ''}"><span class="p">${r.rank}</span><span class="av">${D.avatar(r.avatar)}</span><span><b>@${esc(r.handle)}${r.demo ? '<span class="demo-tag">di prova</span>' : ''}</b><span class="mu sm">${r.entrati} ${pl(r.entrati, 'entrato', 'entrati')}, ${r.liste} in lista${r.best != null ? ', da ' + (+r.best === 0 ? 'gratis' : r.best + ' €') : ''}</span></span><span class="s">${r.points}<small>punti</small></span></div>`).join('')}</div>
        ${me && me.pr_handle ? `<div class="rank me mine"><span class="p">${mine ? mine.rank : '-'}</span><span class="av">${D.avatar(me.avatar)}</span><span><b>${mine && mine.points ? `Sei ${mine.rank}° con ${mine.points} punti` : 'Ancora 0 punti'}</b><span class="mu sm">@${esc(me.pr_handle)}</span></span><a class="btn sm" href="#/tu/pr">Area PR</a></div>`
        : `<div class="prhead" style="margin-top:22px"><h3 class="x" style="font-size:24px">Fai il PR?</h3><p class="mu" style="margin:8px 0 14px">Crea il tuo link, metti i tuoi prezzi e scala la classifica. Il primo del mese prende il badge PR del mese e una grafica pronta da pubblicare.</p><button type="button" class="btn" style="background:var(--on-lime);color:var(--lime)" data-become-pr>Diventa PR</button></div>`}
        <div class="box" style="margin-top:22px"><h3>Come si fanno punti</h3><ul class="how"><li><b>+1</b><span class="sm">per ogni persona che apre il tuo link (una volta al giorno per serata)</span></li><li><b>+5</b><span class="sm">per ogni persona che dal tuo link preme Ci vado o ti sceglie come PR</span></li><li><b>+15</b><span class="sm">per ogni persona della tua lista che fa check-in al locale</span></li></ul><p class="sm mu" style="margin-top:12px">Il 1° del mese prende il badge PR del mese, il 2° e il 3° il badge Podio PR. Il prezzo più basso tra i primi 20 (con almeno un ingresso) prende il badge Miglior prezzo.</p></div>`;
    }
  }
  async function drawPast() {
    const box = $('#pastBox'); if (!box) return;
    const rows = await S().pastWinners(); if (!$('#pastBox')) return;
    if (!rows.length) { box.innerHTML = ''; return; }
    box.innerHTML = `<h2 class="x" style="font-size:24px;margin-bottom:12px">I primi dei mesi scorsi</h2><div class="past">${rows.map(r => `<div><span class="xs fa">${D.cap(D.monthName(r.month))}, ${r.board === 'pr' ? 'PR' : 'serate'}</span><div class="row" style="margin-top:8px"><span class="av" style="width:36px;height:36px;border-radius:50%;overflow:hidden;flex:none">${D.avatar(r.avatar)}</span><b class="sm">${esc(r.name)}${r.demo ? '<span class="demo-tag">di prova</span>' : ''}</b></div>${r.me && r.board === 'pr' ? `<button type="button" class="btn sm wide" style="margin-top:10px" data-share-win="${r.month}">Condividi</button>` : ''}</div>`).join('')}</div>`;
    box.onclick = e => { const b = e.target.closest('[data-share-win]'); if (!b) return; const me = S().me; shareSheet('PR del mese', () => D.share.prCard({ rank: 1, total: 0, month: b.dataset.shareWin, handle: me.pr_handle, name: me.display_name, avatar: me.avatar, clicks: 0, liste: 0, entrati: 0, points: rows.find(r => r.month === b.dataset.shareWin && r.board === 'pr').score, best: null, closed: true, badge: 'Badge PR del mese' }), 'dula-pr-del-mese', `PR del mese su Dulà. ${link('#/pr/' + me.pr_handle)}`); };
  }

  /* ================= area PR ================= */
  function openBecomePr() {
    const me = S().me;
    openSheet(`<div class="sheet-pad"><h2 class="x" id="sheetTitle">Diventa PR su Dulà</h2>
      <ol class="how" style="margin:18px 0 22px"><li><b>1</b><span>Scegli il tuo nome da PR.</span></li><li><b>2</b><span>Metti il tuo prezzo sulle serate dove porti gente.</span></li><li><b>3</b><span>Condividi i tuoi link: ogni click, ogni persona in lista e ogni ingresso ti danno punti per la classifica del mese.</span></li></ol>
      <form id="prF"><label class="field"><span>Nome da PR</span><input type="text" name="h" maxlength="20" value="${esc(me.username || '')}" autocapitalize="off" spellcheck="false" required><small class="fa">Diventa il tuo link: ${esc(link('#/pr/'))}<b id="prPrev">${esc(me.username || '')}</b></small></label>
      <p class="err" role="alert"></p><button class="btn wide">Diventa PR</button></form></div>`, root => {
      const f = $('#prF', root); f.h.oninput = () => { $('#prPrev').textContent = f.h.value.toLowerCase(); };
      f.onsubmit = async e => { e.preventDefault(); const r = await S().becomePr(f.h.value.trim()); if (r !== 'ok') { $('.err', root).textContent = r; return; } closeSheet(true); D.toast('Sei PR. Ecco la tua area.'); location.hash = '#/tu/pr'; };
    });
  }
  async function viewPrDash() {
    const me = S().me;
    if (!me.pr_handle) { location.replace('#/tu'); setTimeout(openBecomePr, 50); return; }
    const mk = D.monthKey(), h = me.pr_handle;
    main.innerHTML = `<div class="page">${SPIN}</div>`;
    const [s, offers, list] = await Promise.all([S().prStats(mk), S().myOffers(), S().prList()]);
    if (!location.hash.startsWith('#/tu/pr')) return;
    const ups = S().events.filter(e => e.kind === 'clu' && !e.x && e.end > D.now() && e.night <= D.dk(D.addD(D.now(), 30)));
    main.innerHTML = `<div class="page"><a class="lk" href="#/tu">${closed() ? 'Torna alla tessera' : 'Torna al profilo'}</a>
      <div class="prhead" style="margin-top:14px"><p class="mu" style="margin:0 0 4px">Area PR</p><div class="big" style="font-size:clamp(36px,9vw,56px)">@${esc(h)}</div>
        <p style="margin:10px 0 0;font-weight:700">${s.rank ? `${s.rank}° su ${s.total} PR a ${D.monthName(mk)}, ${s.points} punti` : `Ancora 0 punti a ${D.monthName(mk)}: condividi i tuoi link`}</p>
        <div class="prstats"><div><b>${s.clicks || 0}</b>click</div><div><b>${s.liste || 0}</b>in lista</div><div><b>${s.entrati || 0}</b>entrati</div></div>
        <div class="row wrap" style="margin-top:16px"><button type="button" class="btn" style="background:var(--on-lime);color:var(--lime)" id="prShare">${s.rank ? 'Condividi la mia posizione' : 'Condividi la mia pagina'}</button><button type="button" class="btn gh" style="color:var(--on-lime);box-shadow:inset 0 0 0 1.5px var(--on-lime)" id="prCopy">Copia la mia pagina</button></div></div>
      <section class="sec"><h2 class="x" style="font-size:24px">La tua lista</h2>${list.length ? `<p class="sm mu" style="margin:6px 0 10px">Chi ha scelto te. Fai vedere questa lista all'ingresso.</p>${groupList(list)}` : '<p class="mu" style="margin-top:6px">Ancora nessuno. Quando qualcuno preme Ci vado dal tuo link, compare qui.</p>'}</section>
      <section class="sec"><h2 class="x" style="font-size:24px">Le serate dove porti gente</h2><p class="sm mu" style="margin:6px 0 12px">Scrivi il tuo prezzo e copia il link della serata. Chi lo apre e preme Ci vado entra nella tua lista.</p>
        <div class="search"><input type="search" id="prQ" placeholder="Cerca un locale o una serata" aria-label="Cerca tra le serate"></div><div id="prEvs"></div></section>
      <div class="box" style="margin-top:26px"><h3>Come si fanno punti</h3><p class="sm mu">+1 per ogni click unico sul tuo link, +5 per ogni persona in lista, +15 per ogni persona che entra e fa check-in. La classifica si chiude l'ultimo giorno del mese e riparte da zero.</p></div></div>`;
    const draw = q => {
      q = D.norm(q || '');
      const rows = ups.filter(e => !q || D.norm(e.title).includes(q) || D.norm(S().venues[e.v].name).includes(q) || D.norm(S().venues[e.v].town).includes(q)).sort((a, b) => (!!offers[b.id] - !!offers[a.id]) || a.start - b.start).slice(0, 40);
      $('#prEvs').innerHTML = rows.length ? rows.map(e => { const v = S().venues[e.v]; return `<div class="prev"><div><b>${esc(e.title)}</b><br><span class="sm mu">${esc(D.cap(D.nightLabel(e.night)))}, ${esc(v.name)}, ${esc(v.town)}</span></div><div class="row"><input type="text" value="${esc(offers[e.id] || '')}" placeholder="Es. Lista 10 € entro l'1" aria-label="Il tuo prezzo per ${esc(e.title)}" data-off="${e.id}" maxlength="80"><button type="button" class="btn sm gh" data-save="${e.id}">Salva</button></div><button type="button" class="btn sm" data-copy="${e.id}">Copia il link della serata</button></div>`; }).join('') : '<p class="empty">Nessuna serata club con questo nome.</p>';
    };
    draw('');
    $('#prQ').oninput = e => draw(e.target.value);
    $('#prEvs').onclick = async e => {
      const sv = e.target.closest('[data-save]'), cp = e.target.closest('[data-copy]');
      if (sv) { const id = sv.dataset.save, val = $(`[data-off="${id}"]`).value.trim(); await S().setOffer(id, val); if (val) offers[id] = val; else delete offers[id]; D.toast(val ? 'Prezzo salvato' : 'Prezzo tolto'); }
      if (cp) copy(prLink(h, cp.dataset.copy), 'Link copiato: mettilo in bio o nelle storie');
    };
    $('#prCopy').onclick = () => copy(link('#/pr/' + h), 'Link della tua pagina copiato');
    $('#prShare').onclick = async () => {
      if (!s.rank) { const txt = `Entra in lista con me su Dulà: ${link('#/pr/' + h)}`; try { if (navigator.share) { await navigator.share({ text: txt }); return; } } catch (e) { return; } return copy(txt, 'Link della tua pagina copiato'); }
      shareSheet('La tua posizione da PR', () => D.share.prCard({ rank: s.rank, total: Math.max(s.rank, s.total || 1), month: mk, handle: h, name: me.display_name, avatar: me.avatar, clicks: s.clicks || 0, liste: s.liste || 0, entrati: s.entrati || 0, points: s.points || 0, best: s.best_price, closed: false, badge: s.rank === 1 ? 'In testa a ' + D.monthName(mk) : null }), 'dula-pr-' + h, `Entra in lista con me su Dulà: ${link('#/pr/' + h)}`);
    };
  }
  function groupList(list) {
    const by = {};
    for (const r of list) (by[r.event_id] = by[r.event_id] || []).push(r);
    return Object.entries(by).map(([eid, rs]) => { const e = ev(eid); return `<div class="box"><h3>${esc(e ? e.title : 'Serata')}${e ? `<span class="sm mu" style="font-weight:500">, ${esc(D.nightLabel(e.night))}</span>` : ''}</h3><p class="sm">${rs.map(r => esc(r.name) + (r.checked ? ' (entrato)' : '') + (r.demo ? ' <span class="demo-tag">di prova</span>' : '')).join(', ')}</p></div>`; }).join('');
  }
  async function viewPrPublic(handle) {
    main.innerHTML = `<div class="page">${SPIN}</div>`;
    const p = await S().prPublic(handle);
    if (!p) { main.innerHTML = `<div class="page"><h1 class="x" style="font-size:34px">Questo PR non c'è</h1><p class="mu" style="margin:10px 0 18px">Controlla il nome nel link.</p><a class="btn" href="#/">Vai alle serate</a></div>`; return; }
    const evs = Object.keys(p.offers).map(ev).filter(e => e && e.end > D.now() && !e.x).sort((a, b) => a.start - b.start);
    const bs = (p.badges || []).filter(b => D.BADGES[b.code]);
    main.innerHTML = `<div class="page"><div class="me-head"><span class="av">${D.avatar(p.avatar)}</span><div><p class="mu" style="margin:0">PR su Dulà${p.demo ? '<span class="demo-tag">di prova</span>' : ''}</p><h1 class="x" style="font-size:clamp(28px,7vw,40px)">@${esc(handle)}</h1>${p.name ? `<p class="mu" style="margin:4px 0 0">${esc(p.name)}</p>` : ''}</div></div>
      ${bs.length ? `<div class="tags" style="margin-top:16px">${bs.map(b => `<span class="tag" style="background:var(--lime);color:var(--on-lime)">${D.BADGES[b.code][0]}${b.month && b.month > '2001' ? ', ' + D.monthName(b.month) : ''}</span>`).join('')}</div>` : ''}
      <section class="sec"><h2 class="x" style="font-size:24px">Entra in lista con @${esc(handle)}</h2><p class="sm mu" style="margin:6px 0 10px">Scegli la serata e premi Ci vado: finisci nella lista di @${esc(handle)}.</p>
      ${evs.length ? `<div class="list">${evs.map(e => evRow(e, { day: true, price: p.offers[e.id] }).replace('data-ev=', `data-prev="${esc(handle)}" data-ev=`)).join('')}</div>` : '<p class="empty">Nessuna serata in programma per ora.</p>'}</section>
      ${!S().me ? `<div class="box"><h3>Non hai ancora Dulà?</h3><p class="sm mu">Tutte le serate del Friuli Venezia Giulia, con la migliore per te ogni sera.</p><button type="button" class="btn" data-auth style="margin-top:10px">Entra</button></div>` : ''}</div>`;
  }

  /* ================= profilo ================= */
  function myBadges() {
    const cs = S().checkins.map(c => { const e = ev(c.eid); return { night: c.night || (e && e.night) || '', v: c.v || (e && e.v) }; }).filter(c => c.v);
    const byV = {}; cs.forEach(c => { byV[c.v] = (byV[c.v] || 0) + 1; });
    const prov = new Set(cs.map(c => (S().venues[c.v] || {}).prov));
    return {
      prima: cs.length >= 1, casa: Object.values(byV).some(n => n >= 3), esplora: Object.keys(byV).length >= 5,
      province: ['UD', 'PN', 'GO', 'TS'].every(p => prov.has(p)), capodanno: cs.some(c => c.night.slice(5) === '12-31'),
      mare: cs.some(c => /lignano|grado/i.test((S().venues[c.v] || {}).town || '') && [11, 12, 1, 2, 3].includes(+c.night.slice(5, 7))),
      org: shares() >= 3,
    };
  }
  async function viewMe() {
    const me = S().me, cs = S().checkins, mk = D.monthKey(), b = myBadges();
    const month = cs.filter(c => { const n = c.night || (ev(c.eid) || {}).night || ''; return n.slice(0, 7) === mk.slice(0, 7); }).length;
    const venues = new Set(cs.map(c => c.v || (ev(c.eid) || {}).v).filter(Boolean)).size;
    const next = [...S().going].map(ev).filter(e => e && e.end > D.now()).sort((a, b2) => a.start - b2.start);
    const wy = wrappedYear(), y = wy || D.now().getFullYear(), done = cs.length || [...S().going].map(ev).some(e => e && e.start < D.now());
    main.innerHTML = `<div class="page">
      <div class="me-head full"><button type="button" class="me-fig" id="editAva" style="--bgc:${D.BGC[D.avaNorm(me.avatar).bg]}" aria-label="Modifica avatar">${D.avatarFull(me.avatar)}</button><div><h1 class="x" style="font-size:clamp(26px,6vw,34px)">${esc(me.display_name || '@' + me.username)}</h1><p class="mu" style="margin:4px 0 0">${me.display_name ? '@' + esc(me.username) : ''}${me.display_name && me.home_town ? ', ' : ''}${esc(me.home_town || '')}</p>${me.card_no ? `<p class="xs fa" style="margin:2px 0 0">Tessera N.${esc(me.card_no)}</p>` : ''}<div class="row wrap" style="gap:8px;margin-top:12px"><button type="button" class="btn sm" id="editAva2">Modifica avatar</button><button type="button" class="btn gh sm" id="editMe">Profilo</button></div></div></div>
      ${me.anon && S().mode !== 'demo' && !document.documentElement.classList.contains('in-app') && !document.documentElement.classList.contains('no-google') ? `<div class="box"><h3>Non perdere il tuo account</h3><p class="sm mu">Usi solo lo username, quindi l'account resta su questo telefono. Collega Google e lo ritrovi anche su un altro.</p><button type="button" class="btn sm" id="linkG" style="margin-top:10px">Collega Google</button></div>` : ''}
      <div class="stats"><div><b>${cs.length}</b><span class="mu sm">${pl(cs.length, 'serata', 'serate')}</span></div><div><b>${venues}</b><span class="mu sm">${pl(venues, 'locale', 'locali')}</span></div><div><b>${month}</b><span class="mu sm">a ${D.monthName(mk)}</span></div></div>
      <button type="button" class="wcard" data-href="#/wrapped"><b class="x" style="font-size:24px;display:block">Il tuo ${y} in Dulà</b><span style="display:block;margin-top:6px;max-width:24ch">${!done ? 'Si riempie con le tue serate. Tocca per vedere un esempio.' : wy ? 'Il tuo Wrapped è pronto. Guardalo e mettilo in storia.' : 'Arriva il 1° dicembre: le tue serate dell\'anno, da condividere.'}</span><span class="yr" aria-hidden="true">${y}</span></button>
      <section class="sec"><h2 class="x" style="font-size:24px;margin-bottom:6px">Le tue prossime serate</h2>${next.length ? `<div class="list">${next.map(e => evRow(e, { day: true })).join('')}</div>` : '<p class="mu">Nessuna per ora. Premi Ci vado su una serata e la ritrovi qui.</p>'}</section>
      <section class="sec"><h2 class="x" style="font-size:24px;margin-bottom:10px">Amici</h2>
        <form id="addF" class="search"><input name="u" placeholder="Username di un amico" aria-label="Username di un amico" autocapitalize="off" spellcheck="false"><button class="btn sm">Aggiungi</button></form><p class="err" id="addErr" role="alert"></p>
        <div id="frBox">${SPIN}</div><button type="button" class="btn gh sm" id="invite" style="margin-top:10px">Invita qualcuno su Dulà</button></section>
      <section class="sec">${me.pr_handle
        ? `<a class="prhead" href="#/tu/pr" style="display:block;text-decoration:none"><p class="mu" style="margin:0">Area PR</p><b class="x" style="font-size:28px;display:block">@${esc(me.pr_handle)}</b><span class="sm">I tuoi link, i tuoi prezzi, la tua lista e la classifica</span></a>`
        : `<div class="box"><h3>Fai il PR?</h3><p class="sm mu">Crea il tuo link, metti i tuoi prezzi e gareggia nella classifica PR del mese.</p><button type="button" class="btn sm" data-become-pr style="margin-top:10px">Diventa PR</button></div>`}</section>
      <section class="sec"><h2 class="x" style="font-size:24px;margin-bottom:12px">Badge</h2><div class="badges" id="badgeBox">${badgeGrid(b, [])}</div></section>
      <section class="sec"><h2 class="x" style="font-size:24px;margin-bottom:12px">Altro</h2><div class="row wrap">${st.install ? '<button type="button" class="btn sm" id="inst">Metti Dulà sulla schermata Home</button>' : ''}<button type="button" class="btn gh sm" data-report="serata">Segnala una serata</button><a class="btn gh sm" href="#/privacy">Privacy</a>${S().admin || S().mode === 'demo' ? '<a class="btn gh sm" href="#/admin">Pagina admin</a>' : ''}<button type="button" class="btn gh sm" id="out">Esci</button></div><p style="margin-top:22px"><button type="button" class="lk" id="del">Elimina il mio account</button></p></section>
    </div>`;
    $('#editMe').onclick = openProfile;
    $('#editAva').onclick = $('#editAva2').onclick = () => openAvatar();
    const ins = $('#inst'); if (ins) ins.onclick = async () => { const p = st.install; st.install = null; ins.remove(); try { await p.prompt(); } catch (e) {} };
    const lg = $('#linkG'); if (lg) lg.onclick = async () => { lg.disabled = true; const r = await S().linkGoogle(); lg.disabled = false; if (r.error) D.toast(r.error); };
    $('#out').onclick = async () => { if (await leave()) { location.hash = '#/'; route(); } };
    $('#del').onclick = async () => { if (!confirm('Eliminare il tuo account e tutti i tuoi dati? Non si può annullare.')) return; await S().deleteMe(); location.hash = '#/'; route(); D.toast('Account eliminato'); };
    $('#invite').onclick = async () => { const txt = `Su Dulà ci sono tutte le serate del Friuli Venezia Giulia. Io sono @${me.username}, entra da qui: ${inviteLink(me)}`; S().track('condivide'); try { if (navigator.share) { await navigator.share({ text: txt }); return; } } catch (e) { return; } copy(txt, 'Invito copiato'); };
    $('#addF').onsubmit = async e => { e.preventDefault(); const u = e.target.u.value.trim(); if (!u) return; const r = await S().addFriend(u); if (r !== 'ok') { $('#addErr').textContent = r; return; } $('#addErr').textContent = ''; e.target.u.value = ''; D.toast('Richiesta inviata'); drawFriends(); };
    drawFriends();
    S().badges().then(list => { const bb = $('#badgeBox'); if (bb) bb.innerHTML = badgeGrid(b, list); });
  }
  function badgeGrid(b, monthly) {
    const own = Object.entries(b).map(([k, on]) => `<div class="badge${on ? '' : ' off'}">${D.badgeArt(k, on)}<b>${D.BADGES[k][0]}</b><span class="fa">${D.BADGES[k][1]}</span></div>`);
    const won = monthly.filter(x => D.BADGES[x.code]).map(x => `<div class="badge">${D.badgeArt(x.code, true)}<b>${D.BADGES[x.code][0]}</b><span class="fa">${x.month && x.month > '2001' ? D.cap(D.monthName(x.month)) + ' ' + x.month.slice(0, 4) : ''}</span></div>`);
    return won.concat(own).join('');
  }
  async function drawFriends() {
    const box = $('#frBox'); if (!box) return;
    const fs = await S().friends(); if (!$('#frBox')) return;
    if (!fs.length) { box.innerHTML = '<p class="mu sm">Aggiungi gli amici con il loro username: vedrai dove vanno e loro vedranno dove vai tu.</p>'; return; }
    box.innerHTML = fs.map(f => `<div class="friend"><span class="av">${D.avatar(f.avatar)}</span><span><b>${esc(f.name || f.username)}</b>${f.demo ? '<span class="demo-tag">di prova</span>' : ''}<br><span class="sm mu">@${esc(f.username)}</span></span>${f.status === 'accepted' ? '' : f.incoming ? `<span class="row"><button type="button" class="btn sm" data-fa="${f.id}">Accetta</button><button type="button" class="ic" data-fd="${f.id}" aria-label="Rifiuta">${I.x}</button></span>` : '<span class="sm fa">In attesa</span>'}</div>`).join('');
    box.onclick = async e => { const a = e.target.closest('[data-fa]'), d = e.target.closest('[data-fd]'); if (a || d) { await S().answerFriend((a || d).dataset.fa || (a || d).dataset.fd, !!a); drawFriends(); } };
  }
  async function leave() {
    const me = S().me;
    if (me && me.anon && !confirm('Il tuo account è legato solo a questo telefono: se esci non potrai più rientrare come @' + me.username + '. Uscire lo stesso?')) return false;
    await S().signOut(); return true;
  }
  function openProfile() {
    const me = S().me;
    let age = me.age_band; const likes = new Set(me.likes || []);
    const towns = Object.keys(S().towns).sort((x, y) => x.localeCompare(y, 'it'));
    openSheet(`<div class="sheet-pad"><h2 class="x" id="sheetTitle">Il tuo profilo</h2>
      <div class="row" style="gap:14px;margin:16px 0 6px"><span class="av" style="width:64px;height:64px;border-radius:50%;overflow:hidden;flex:none">${D.avatar(me.avatar)}</span><button type="button" class="btn gh sm" id="pAva">Modifica avatar</button></div>
      <form id="pf"><label class="field"><span>Nome <small class="fa">Facoltativo</small></span><input type="text" name="name" maxlength="30" value="${esc(me.display_name || '')}"></label>
        <label class="field"><span>Username</span><input type="text" name="user" maxlength="20" value="${esc(me.username || '')}" autocapitalize="off" spellcheck="false" required></label>
        <div class="field"><span>Età</span><div class="pills" id="pAge">${['14-15', '16-17', '18+'].map(x => `<button type="button" aria-pressed="${age === x}" data-v="${x}">${x}</button>`).join('')}</div><small class="fa">Ti mostriamo solo le serate dove puoi entrare.</small></div>
        <label class="field"><span>Da dove parti</span><select name="town">${towns.map(t => `<option${t === (me.home_town || 'Udine') ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        <label class="field"><span>Fin dove ti sposti? <b id="pRad">${me.radius_km || 40} km</b></span><input type="range" name="radius" min="10" max="120" step="5" value="${me.radius_km || 40}"></label>
        <div class="field"><span>Che serate ti piacciono</span><div class="pills" id="pLikes">${D.PICK.map(g => `<button type="button" aria-pressed="${likes.has(g)}" data-v="${g}">${D.GENRES[g]}</button>`).join('')}</div></div>
        <p class="err" role="alert"></p><button class="btn wide">Salva</button></form></div>`, root => {
      $('#pAva', root).onclick = () => openAvatar();
      $('#pAge').onclick = e => { const b = e.target.closest('button'); if (!b) return; age = b.dataset.v; $$('#pAge button').forEach(x => x.setAttribute('aria-pressed', x === b)); };
      $('#pLikes').onclick = e => { const b = e.target.closest('button'); if (!b) return; const v = b.dataset.v; likes.has(v) ? likes.delete(v) : likes.add(v); b.setAttribute('aria-pressed', likes.has(v)); };
      const f = $('#pf', root); f.radius.oninput = () => { $('#pRad').textContent = f.radius.value + ' km'; };
      f.onsubmit = async e => {
        e.preventDefault(); const err = $('.err', root), u = cleanU(f.user.value);
        if (!/^[a-z0-9._]{3,20}$/.test(u)) { err.textContent = 'Username: da 3 a 20 tra lettere minuscole, numeri, punto e trattino basso.'; return; }
        if (u !== me.username && !(await S().usernameFree(u))) { err.textContent = 'Questo username è già preso.'; return; }
        const r = await S().saveProfile({ display_name: f.name.value.trim(), username: u, age_band: age || null, home_town: f.town.value, radius_km: +f.radius.value, likes: [...likes] });
        if (r.error) { err.textContent = r.error; return; }
        closeSheet(true); D.toast('Profilo salvato'); route();
      };
    });
  }

  /* ================= avatar: come un camerino, un pezzo alla volta ================= */
  const AVA_TABS = [
    ['Viso', [['sk', 'Pelle', 'SKIN'], ['ey', 'Occhi', 'face'], ['br', 'Sopracciglia', 'face'], ['mo', 'Bocca', 'face'], ['fh', 'Barba', 'face']]],
    ['Capelli', [['h', 'Taglio', 'head'], ['hc', 'Colore', 'HAIRC']]],
    ['Sopra', [['tp', 'Cosa metti', 'top'], ['sh', 'Colore', 'CLOTH']]],
    ['Sotto', [['bt', 'Cosa metti', 'legs'], ['bc', 'Colore', 'CLOTH']]],
    ['Scarpe', [['so', 'Modello', 'feet'], ['soc', 'Colore', 'CLOTH']]],
    ['Accessori', [['ht', 'In testa', 'head'], ['gl', 'Occhiali', 'face'], ['jw', 'Dettagli', 'neck'], ['xc', 'Colore di cappelli e occhiali', 'CLOTH']]],
    ['Sfondo', [['bg', 'Colore', 'BGC']]],
  ];
  const CROP = { head: '18 4 84 84', face: '36 34 48 48', top: '16 66 88 88', legs: '16 134 88 88', feet: '30 188 60 32', neck: '28 32 64 64' };
  function openAvatar(first) {
    let a = D.avaNorm(S().me.avatar), tab = 0;
    const panel = () => AVA_TABS[tab][1].map(([k, label, kind]) => {
      const sw = !CROP[kind], n = D.avaCount(k), ord = k === 'sk' ? D.SKIN_ORD : [...Array(n).keys()];
      const items = ord.map(i => sw
        ? `<button type="button" class="sw" data-k="${k}" data-i="${i}" aria-pressed="${a[k] === i}" style="background:${D[kind][i]}" aria-label="${label} ${i + 1}"></button>`
        : `<button type="button" data-k="${k}" data-i="${i}" aria-pressed="${a[k] === i}" aria-label="${esc(D.AVA[k][i])}">${D.avatarSvg(Object.assign({}, a, { [k]: i }, k === 'so' ? { bt: 3 } : {}), CROP[kind])}<span>${esc(D.AVA[k][i])}</span></button>`).join('');
      return `<div class="ava-grp"><span class="sm">${label}</span><div class="${sw ? 'sws' : 'ths'}">${items}</div></div>`;
    }).join('');
    openSheet(`<div class="sheet-pad ava-ed"><h2 class="x" id="sheetTitle">${first ? 'Fatti l\'avatar' : 'Il tuo avatar'}</h2>${first ? '<p class="mu" style="margin:6px 0 0">Lo vedono gli amici e la classifica. Puoi cambiarlo quando vuoi.</p>' : ''}
      <div class="ava-top"><div class="ava-stage" id="avStage"><div id="avFig"></div><button type="button" class="btn sm" id="avRnd">A caso</button></div>
      <div class="ava-tabs" role="tablist" aria-label="Parti dell'avatar">${AVA_TABS.map((t, i) => `<button type="button" role="tab" data-tab="${i}" aria-selected="${i === tab}">${t[0]}</button>`).join('')}</div></div>
      <div id="avPanel" role="tabpanel"></div>
      <div class="ava-save"><button type="button" class="btn wide" id="avSave">Salva avatar</button>${first ? '<button type="button" class="lk" data-close>Lo faccio dopo</button>' : ''}</div></div>`, root => {
      const ed = $('.ava-ed', root);
      const paint = (fig = true) => {
        if (fig) { $('#avStage', ed).style.setProperty('--bgc', D.BGC[a.bg]); $('#avFig', ed).innerHTML = D.avatarFull(a); }
        $('#avPanel', ed).innerHTML = panel();
      };
      paint();
      ed.onclick = e => {
        const t = e.target.closest('[data-tab]');
        if (t) { tab = +t.dataset.tab; $$('[data-tab]', ed).forEach(x => x.setAttribute('aria-selected', x === t)); paint(false); return; }
        const b = e.target.closest('[data-k]'); if (!b) return;
        const k = b.dataset.k, i = +b.dataset.i, kb = e.detail === 0;
        a[k] = i; paint();
        if (kb) { const nb = $(`[data-k="${k}"][data-i="${i}"]`, ed); if (nb) nb.focus({ preventScroll: true }); }
      };
      $('#avRnd', ed).onclick = e => { e.stopPropagation(); a = D.randomAvatar(Math.random() + ':' + Date.now()); paint(); };
      $('#avSave', ed).onclick = async e => {
        e.stopPropagation(); const b = e.currentTarget; b.disabled = true;
        const r = await S().saveProfile({ avatar: Object.assign({}, a) }); b.disabled = false;
        if (r.error) return D.toast(r.error);
        closeSheet(true); D.toast('Avatar salvato'); route();
      };
    });
  }

  /* ================= Wrapped ================= */
  function wrappedYear() { const n = D.now(), m = n.getMonth(); return m === 11 ? n.getFullYear() : m === 0 ? n.getFullYear() - 1 : null; }
  function enrich(w) {
    const g = Object.entries(w.genres || {}).filter(([k]) => D.GENRES[k] && !D.KIND[k]).sort((a, b) => b[1] - a[1]);
    w.topGenre = g[0] ? D.GENRES[g[0][0]] : null; w.genre2 = g.slice(1, 3).map(x => D.GENRES[x[0]].toLowerCase());
    const k = Object.entries(w.kinds || {}).sort((a, b) => b[1] - a[1])[0], tk = k && k[0], top = g[0] && g[0][0];
    const months = w.months || [], mx = Math.max(0, ...months); w.topMonth = mx ? D.MONTHS[months.indexOf(mx)] : null; w.topMonthN = mx;
    let a;
    if ((w.provinces || 0) >= 4) a = ['Giro del FVG', 'Quattro province in un anno: per te nessun posto è troppo lontano.'];
    else if (tk === 'liv') a = ['Anima live', 'Prima fila, sempre. La musica la vuoi suonata dal vivo.'];
    else if (tk === 'ape') a = ['Aperitivo lungo', 'Si comincia presto e si finisce quando si finisce.'];
    else if (tk === 'pia') a = ['Festa di paese', 'Sagre, piazze e chioschi: sai sempre dove si sta bene.'];
    else if (['tek', 'und', 'hou'].includes(top)) a = ['Cassa dritta', 'Luci basse e bassi alti, fino alla chiusura.'];
    else if (['reg', 'lat'].includes(top)) a = ['Cuore latino', 'Se parte il reggaeton, sei già in pista.'];
    else if (top === 'hip') a = ['Flow da club', 'Trap e hip hop: conosci ogni barra a memoria.'];
    else if (top === 'rev') a = ['Nostalgia 2000', 'Le hit di sempre, cantate a squarciagola.'];
    else a = ['Pista piena', 'Musica che conosci, amici e una serata che finisce tardi.'];
    w.archetype = a[0]; w.archetypeD = a[1];
    return w;
  }
  async function viewWrapped() {
    const me = S().me, wy = wrappedYear();
    main.innerHTML = `<div class="wr">${SPIN}</div>`;
    let w;
    if (wy) w = enrich(await S().wrapped(wy));
    else w = enrich(Object.assign(D.sampleWrapped(D.now().getFullYear()), { sample: true, early: true }));
    if (location.hash !== '#/wrapped') return;
    const sl = [];
    const intro = w.early ? `Il tuo Wrapped arriva il 1° dicembre. Questo è un esempio di come sarà.` : w.sample ? (w.empty ? 'Quest\'anno non hai ancora serate segnate, quindi ecco un esempio. Premi Ci vado e fai check-in: il prossimo sarà il tuo.' : 'Ecco un esempio di come sarà il tuo.') : 'Il tuo anno in serate, in Friuli Venezia Giulia. Tocca per andare avanti.';
    sl.push({ bg: 'linear-gradient(160deg,#ff86bb,#5c1544 80%)', k: (w.sample ? 'Esempio. ' : '') + 'Ciao ' + first(me), v: w.year, d: intro });
    sl.push({ bg: '#1f0817', k: w.nights === 1 ? 'Serate quest\'anno: una, ma buona' : 'Serate quest\'anno', v: w.nights, d: w.venues === 1 ? 'Sempre nello stesso locale.' : `In ${w.venues} locali diversi${w.provinces > 1 ? ', in ' + w.provinces + ' province' : ''}.` });
    if (w.top_venue) sl.push({ bg: '#dcff4f', fg: '#1e0716', k: 'Il tuo posto', v: w.top_venue.name, m: 1, d: `${w.top_venue.n} ${pl(w.top_venue.n, 'serata', 'serate')} qui, a ${w.top_venue.town}. Ormai ti riconoscono all'ingresso.` });
    if (w.topGenre) sl.push({ bg: 'linear-gradient(200deg,#9fd8ff,#2c3d6e 85%)', k: 'La tua musica', v: w.topGenre, m: 1, d: w.genre2.length ? 'Seguita da ' + w.genre2.join(' e ') + '.' : 'Non hai bisogno d\'altro.' });
    if (w.topMonth) sl.push({ bg: '#3a132e', k: 'Il tuo mese più pieno', v: D.cap(w.topMonth), m: 1, d: `${w.topMonthN} ${pl(w.topMonthN, 'serata', 'serate')}.`, extra: `<div class="months" aria-hidden="true">${w.months.map((n, i) => `<i class="${n === w.topMonthN ? 'top' : ''}" style="height:${Math.max(3, n / w.topMonthN * 100)}%"><span>${'GFMAMGLASOND'[i]}</span></i>`).join('')}</div>` });
    if (w.latest) sl.push({ bg: '#14040e', k: 'Il check-in più tardi', v: w.latest, d: 'A quell\'ora c\'era chi dormiva. Tu no.' });
    if (w.crew) sl.push({ bg: 'linear-gradient(160deg,#ffb877,#7a2a3c 85%)', k: 'Sempre con', v: w.crew.name, m: 1, d: `${w.crew.n} ${pl(w.crew.n, 'serata', 'serate')} insieme.` });
    if (w.best_rank) sl.push({ bg: '#dcff4f', fg: '#1e0716', k: 'Miglior posizione in classifica', v: w.best_rank + '°', d: 'Nella classifica serate del mese.' });
    sl.push({ bg: 'linear-gradient(160deg,#ff86bb,#5c1544 80%)', k: 'Chi sei di notte', v: w.archetype, m: 1, d: w.archetypeD });
    sl.push({ bg: '#1f0817', last: 1 });
    let i = 0, timer = 0;
    main.innerHTML = `<div class="wr" role="dialog" aria-modal="true" aria-label="Il tuo Wrapped ${w.year}"><div class="wr-stage" id="wrS"></div></div>`;
    const stage = $('#wrS');
    const show = n => {
      i = Math.max(0, Math.min(sl.length - 1, n)); clearTimeout(timer);
      const s = sl[i];
      stage.style.background = s.bg; stage.style.color = s.fg || '#fff0f5';
      const bars = `<div class="wr-bars">${sl.map((_, j) => `<i class="${j < i ? 'done' : j === i ? 'now' : ''}"><b></b></i>`).join('')}</div>`;
      const close = `<button type="button" class="ic wr-close" aria-label="Chiudi il Wrapped" style="background:rgba(0,0,0,.25);color:inherit">${I.x}</button>`;
      if (s.last) {
        stage.innerHTML = bars + close + `<div class="wr-slide" style="justify-content:flex-start;padding-top:70px"><p class="k">${w.sample ? 'Esempio' : 'Il tuo ' + w.year}</p><div id="wrPrev">${SPIN}</div></div><div class="wr-share">${w.sample ? '<a class="btn wide" id="wrGo" href="#/">Scegli la prima serata</a>' : '<button type="button" class="btn wide" id="wrGo" disabled>Condividi il tuo Wrapped</button>'}<button type="button" class="btn gh wide" id="wrAgain" style="margin-top:8px;color:#fff0f5">Rivedi dall'inizio</button></div>`;
        D.share.wrappedCard(w, me).then(c => { const p = $('#wrPrev'); if (!p) return; p.innerHTML = D.share.preview(c).replace('max-width:260px', 'max-width:min(250px,52vh)'); if (w.sample) return; const g = $('#wrGo'); g.disabled = false; g.onclick = async () => { const r = await D.share.send(c, 'dula-wrapped-' + w.year, `Il mio ${w.year} in Dulà: ${w.nights} serate. Tu? ${link('#/')}`); if (r !== 'cancel') bumpShares(); if (r === 'download') D.toast('Immagine scaricata'); }; });
        $('#wrAgain').onclick = () => show(0);
      } else {
        stage.innerHTML = bars + close + `<div class="wr-nav"><button type="button" aria-label="Indietro"></button><button type="button" aria-label="Avanti"></button></div><div class="wr-slide" style="pointer-events:none"><p class="k">${esc(s.k)}</p><div class="v${s.m ? ' m' : ''}">${esc(s.v)}</div>${s.d ? `<p class="d">${esc(s.d)}</p>` : ''}${s.extra || ''}</div>`;
        const [bk, fw] = $$('.wr-nav button', stage); bk.onclick = () => show(i - 1); fw.onclick = () => show(i + 1);
        if (!D.RM) { timer = setTimeout(() => show(i + 1), 6000); timers.push(timer); }
      }
      $('.wr-close', stage).onclick = () => { clearTimeout(timer); location.hash = '#/tu'; };
    };
    const key = e => { if (location.hash !== '#/wrapped') return document.removeEventListener('keydown', key); if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'Escape') location.hash = '#/tu'; };
    document.addEventListener('keydown', key);
    show(0);
  }

  /* ================= admin ================= */
  async function viewAdmin() {
    if (!S().admin) {
      main.innerHTML = `<div class="page">${SPIN}</div>`;
      const exists = await S().adminExists();
      main.innerHTML = `<div class="page"><h1 class="x" style="font-size:34px">Admin</h1>${exists ? '<p class="mu" style="margin-top:10px">Questa pagina è solo per chi gestisce Dulà.</p>' : '<p class="mu" style="margin:10px 0 18px">Non c\'è ancora nessun admin. Il primo account che preme il bottone lo diventa, e poi nessun altro può farlo.</p><button type="button" class="btn" id="claim">Diventa admin</button>'}</div>`;
      const c = $('#claim'); if (c) c.onclick = async () => { if (await S().claimAdmin()) { D.toast('Sei admin'); viewAdmin(); } else D.toast('Non riuscito: c\'è già un admin'); };
      return;
    }
    const draw = async () => {
      let s, mem = null, passi = null; try { [s, mem, passi] = await Promise.all([S().adminStats(), S().adminMembers().catch(() => null), S().adminPassi().catch(() => null)]); } catch (e) { main.innerHTML = `<div class="page"><h1 class="x">Admin</h1><p class="err">Non riesco a leggere i dati: ${esc(e.message || e)}</p></div>`; return; }
      if (location.hash !== '#/admin') return;
      const keepScroll = $('#memBox') ? $('#memBox').scrollTop : 0;
      const days = s.days || [], mxU = Math.max(1, ...days.map(d => d.users)), mxV = Math.max(1, ...days.map(d => d.visits));
      const kp = (n, l, live) => `<div class="kpi${live ? ' live' : ''}"><b>${n ?? 0}</b><span class="sm mu">${l}</span></div>`;
      main.innerHTML = `<div class="page" style="max-width:900px"><h1 class="x" style="font-size:34px">Admin</h1>
        <p class="mu" style="margin:6px 0 18px">${s.demo ? 'Versione di prova: qui vedi solo questo dispositivo. Con il database collegato vedi tutti.' : 'Si aggiorna da solo ogni 30 secondi.'}</p>
        ${gateBox(s, kp)}
        <div class="kpis">${kp(s.online, 'online adesso', 1)}${kp(s.online_users, 'di cui con account', 1)}${kp(s.visitors_today, 'visitatori oggi')}${kp(s.users, 'iscritti in totale')}${kp(s.users_today, 'nuovi iscritti oggi')}${kp(s.users_7d, 'nuovi in 7 giorni')}${kp(s.active_today, 'attivi oggi')}${kp(s.prs, 'PR')}${kp(s.checkins_month, 'check-in del mese')}${kp(s.events_upcoming, 'serate in arrivo')}</div>
        ${stepsBox(passi)}
        ${membersBox(mem)}
        ${days.length ? `<section class="sec"><h2 class="x" style="font-size:22px">Ultimi 30 giorni</h2><p class="sm mu">In lime i nuovi iscritti, in viola i visitatori.</p><div class="chart" aria-hidden="true">${days.map(d => `<i class="v" style="height:${d.visits / mxV * 100}%" title="${d.d}: ${d.visits} visitatori"></i><i style="height:${d.users / mxU * 100}%" title="${d.d}: ${d.users} iscritti"></i>`).join('')}</div></section>` : ''}
        <section class="sec"><h2 class="x" style="font-size:22px;margin-bottom:8px">Serate più scelte</h2>${(s.top_events || []).length ? `<table class="tbl"><tr><th>Serata</th><th>Locale</th><th>Quando</th><th>Ci vanno</th></tr>${s.top_events.map(t => `<tr><td>${esc(t.title)}</td><td>${esc(t.venue)}</td><td>${esc(D.fmtShort(t.night))}</td><td>${t.n}</td></tr>`).join('')}</table>` : '<p class="mu">Ancora nessuno.</p>'}</section>
        <section class="sec"><h2 class="x" style="font-size:22px;margin-bottom:8px">Ricerca automatica delle serate</h2>${(s.runs || []).length ? `<table class="tbl"><tr><th>Quando</th><th>Trovate</th><th>Nuove</th><th>Aggiornate</th><th>Errori</th></tr>${s.runs.map(r => `<tr><td>${esc(new Date(r.started_at).toLocaleString('it-IT'))}</td><td>${r.found}</td><td>${r.added}</td><td>${r.updated}</td><td>${esc(r.errors ? r.errors.slice(0, 80) : '')}</td></tr>`).join('')}</table>` : '<p class="mu">Non è ancora partita. Parte da sola due volte al giorno da GitHub.</p>'}</section>
        <section class="sec"><h2 class="x" style="font-size:22px;margin-bottom:8px">Segnalazioni</h2><div id="repBox">${(s.reports || []).length ? s.reports.map(r => `<div class="box"><p class="sm"><b>${r.kind === 'errore' ? 'Errore' : 'Serata nuova'}</b>${r.event_id && ev(r.event_id) ? ', ' + esc(ev(r.event_id).title) : ''}</p><p>${esc(r.body)}</p>${r.url ? `<p class="sm"><a href="${esc(/^https?:/.test(r.url) ? r.url : 'https://' + r.url)}" target="_blank" rel="noopener nofollow">${esc(r.url)}</a></p>` : ''}<div class="row"><button type="button" class="btn sm" data-rs="fatta" data-id="${r.id}">Fatto</button><button type="button" class="btn sm gh" data-rs="scartata" data-id="${r.id}">Scarta</button></div></div>`).join('') : '<p class="mu">Nessuna segnalazione da guardare.</p>'}</div></section></div>`;
      if ($('#memBox')) $('#memBox').scrollTop = keepScroll;
      $('#repBox').onclick = async e => { const b = e.target.closest('[data-rs]'); if (!b) return; await S().adminResolve(b.dataset.id, b.dataset.rs); draw(); };
      gateWire(draw);
    };
    main.innerHTML = `<div class="page">${SPIN}</div>`;
    await draw();
    timers.push(setInterval(() => { const a = document.activeElement; if (!document.hidden && location.hash === '#/admin' && !(a && a.closest && a.closest('.gate'))) draw(); }, 30000));
  }
  /* Dove si fermano le persone: da dove arrivano e cosa fanno, solo numeri. */
  function stepsBox(p) {
    if (!p) return '';
    const rows = (t, list) => `<table class="tbl"><tr><th>${t}</th><th>Oggi</th><th>7 giorni</th></tr>${list.map(([k, l]) => `<tr><td>${l}</td><td>${+(p[k] || {}).oggi || 0}</td><td>${+(p[k] || {}).sette || 0}</td></tr>`).join('')}</table>`;
    return `<section class="sec"><h2 class="x" style="font-size:22px;margin-bottom:4px">Cosa fa chi arriva</h2><p class="sm mu" style="margin-bottom:10px">Se tanti arrivano e pochi aprono una serata, il problema è la prima schermata. Se tanti premono Ci vado e pochi condividono, manca la spinta a portare gli amici.</p>
      ${rows('Passo', [['apre_serata', 'Apre una serata'], ['prova_ci_vado', 'Preme Ci vado senza account'], ['entra', 'Sceglie lo username'], ['ci_vado', 'Segna Ci vado'], ['condivide', 'Manda una serata o un invito']])}
      <div style="height:14px"></div>${rows('Da dove arriva', [['da_instagram', 'Instagram'], ['da_tiktok', 'TikTok'], ['da_google', 'Google'], ['da_amico', 'Link di un amico o di un PR'], ['da_altro', 'Altro o link diretto']])}</section>`;
  }
  function membersBox(m) {
    const head = n => `<h2 class="x" style="font-size:22px;margin-bottom:4px">Chi si è iscritto${n ? ` <span class="mu" style="font-size:16px">(${n})</span>` : ''}</h2>`;
    if (!m) return `<section class="sec">${head(0)}<p class="mu sm">Elenco non ancora attivo nel database.</p></section>`;
    if (!m.length) return `<section class="sec">${head(0)}<p class="mu">Ancora nessuno.</p></section>`;
    const when = d => d ? new Date(d).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    return `<section class="sec">${head(m.length)}<p class="sm mu" style="margin-bottom:10px">I più recenti in alto. Le email le vedi solo tu.</p>
      <div class="mem" id="memBox"><table class="tbl"><tr><th>Tessera</th><th>Username</th><th>Nome</th><th>Email</th><th>Con</th><th>Da dove</th><th>Quando</th></tr>${m.map(u => `<tr><td>${u.card_no ? 'N.' + esc(u.card_no) : ''}</td><td>${u.username ? '@' + esc(u.username) : '<span class="fa">non ancora scelto</span>'}</td><td>${esc(u.display_name || '')}</td><td>${esc(u.email || '')}</td><td>${u.provider === 'google' ? 'Google' : u.provider === 'username' ? 'Username' : 'Email'}</td><td>${esc(u.home_town || '')}</td><td>${esc(when(u.created_at))}${u.inviter ? `<br><span class="fa xs">da @${esc(u.inviter)}</span>` : ''}</td></tr>`).join('')}</table></div></section>`;
  }
  function gateBox(s, kp) {
    const g = s.gate; if (!g) return '';
    const top = (s.inviters || []).length ? `<h3 style="margin:18px 0 8px">Chi ha portato più amici</h3><table class="tbl"><tr><th>Persona</th><th>Amici</th></tr>${s.inviters.map(i => `<tr><td>@${esc(i.username)}</td><td>${+i.n}</td></tr>`).join('')}</table>` : '';
    return `<section class="box gate${g.open ? '' : ' shut'}"><h2 class="x" style="font-size:24px;margin-bottom:6px">${g.open ? 'Dulà è aperto' : 'Dulà è in pre-apertura'}</h2>
      <p class="sm mu">${g.open ? (g.opened_at ? 'Aperto ' + esc(fmtDT(g.opened_at)) + '. ' : '') + 'Tutti vedono serate, mappa e classifiche.' : 'Chi entra si iscrive, prenota lo username e riceve la tessera numerata, ma non vede ancora le serate. Tu le vedi perché sei admin.'}</p>
      <div class="kpis" style="margin:14px 0">${kp(s.members, 'tessere', 1)}${kp(s.invited, 'arrivati con un invito')}</div>
      ${g.open ? '<button type="button" class="btn gh sm" id="gClose">Richiudi in pre-apertura</button>' : `
        <label class="field"><span>Apertura programmata <small class="fa">Facoltativa: tutti vedono il conto alla rovescia e alle ore scelte si apre da solo.</small></span><input type="datetime-local" id="gAt" value="${g.opens_at ? toLocalInput(g.opens_at) : ''}"></label>
        <div class="row wrap"><button type="button" class="btn gh sm" id="gSave">${g.opens_at ? 'Cambia data' : 'Salva data'}</button><button type="button" class="btn sm" id="gOpen">Apri Dulà adesso</button></div>
        <p class="xs fa" style="margin-top:10px">Quando apri, chi ha la tessera prende il badge Fondatore e i 10 che hanno portato più amici il badge Apripista.</p>`}
      ${top}</section>`;
  }
  function gateWire(draw) {
    const twice = (b, label, act) => { if (!b) return; b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = label; return; } b.disabled = true; try { await act(); } catch (e) { D.toast('Non riuscito: ' + (e.message || e)); } draw(); }; };
    twice($('#gOpen'), 'Sicuro? Premi di nuovo per aprire a tutti', async () => { await S().adminOpen(true); D.toast('Dulà è aperto a tutti'); });
    twice($('#gClose'), 'Premi di nuovo per richiudere', async () => { await S().adminOpen(false, null); D.toast('Di nuovo in pre-apertura'); });
    const sv = $('#gSave'); if (sv) sv.onclick = async () => {
      const v = $('#gAt').value, iso = v ? new Date(v).toISOString() : null;
      try { await S().adminOpen(false, iso); D.toast(iso ? 'Apertura programmata' : 'Data tolta'); } catch (e) { D.toast('Non riuscito: ' + (e.message || e)); }
      draw();
    };
  }

  /* ================= privacy ================= */
  function viewPrivacy() {
    main.innerHTML = `<div class="page"><h1 class="x" style="font-size:34px;margin-bottom:16px">Privacy</h1>
      <p>Dulà serve a trovare serate in Friuli Venezia Giulia. Per farlo salviamo il minimo indispensabile.</p>
      <h2 class="x" style="font-size:20px;margin:22px 0 8px">Cosa salviamo</h2>
      <p class="mu">L'email con cui entri (o il tuo account Google), il nome e lo username che scegli, la fascia d'età, il paese da cui parti, la musica che ti piace, le serate dove premi Ci vado, i check-in fatti e i tuoi amici su Dulà.</p>
      <h2 class="x" style="font-size:20px;margin:22px 0 8px">La posizione</h2>
      <p class="mu">La chiediamo solo quando premi Fai check-in, per controllare che sei vicino al locale. Non la salviamo.</p>
      <h2 class="x" style="font-size:20px;margin:22px 0 8px">Chi vede cosa</h2>
      <p class="mu">Le serate dove vai le vedono solo i tuoi amici su Dulà. Gli altri vedono al massimo un numero, e solo da tre persone in su. Nelle classifiche compaiono nome, username e avatar. Se scegli un PR, quel PR vede il tuo nome nella sua lista. Chi gestisce Dulà vede email e username degli iscritti, solo per l'assistenza. Se entri solo con lo username non ci dai nessuna email: l'account resta sul telefono da cui sei entrato.</p>
      <h2 class="x" style="font-size:20px;margin:22px 0 8px">Niente pubblicità e niente tracciamento</h2>
      <p class="mu">Non vendiamo i tuoi dati e non usiamo cookie pubblicitari. Contiamo quante volte si apre una serata, si preme Ci vado o si condivide, senza segnare chi l'ha fatto. Il sito salva sul tuo dispositivo solo quello che serve a funzionare. Il carattere arriva da Google Fonts e una libreria da jsDelivr.</p>
      <h2 class="x" style="font-size:20px;margin:22px 0 8px">Cancellare tutto</h2>
      <p class="mu">Dal profilo, Elimina il mio account cancella subito l'account e tutti i dati collegati.</p>
      <h2 class="x" style="font-size:20px;margin:22px 0 8px">Età</h2>
      <p class="mu">Dulà è per chi ha almeno 14 anni. Le serate vietate ai minori non vengono mostrate a chi ha meno di 18 anni.</p>
      <p style="margin-top:26px"><a class="btn gh" href="#/">Torna alle serate</a></p></div>`;
  }

  /* ================= clic ovunque ================= */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-prev],[data-ev],[data-auth],[data-google],[data-going],[data-nope],[data-report],[data-share-ev],[data-checkin],[data-pick-pr],[data-become-pr],[data-href],[data-night],[data-nav-key=tu],#enterBtn');
    if (!t) return;
    if (t.dataset.navKey) { if (!S().me && !closed()) { e.preventDefault(); openAuth('choose'); } return; }
    if (t.dataset.night) { const big = t.classList.contains('big-n'); setNight(t.dataset.night); if (big) window.scrollTo({ top: 0, behavior: D.RM ? 'auto' : 'smooth' }); return; }
    if (t.id === 'enterBtn' || t.hasAttribute('data-auth')) return openAuth(t.dataset.auth || 'choose');
    if (t.hasAttribute('data-google')) return google(t);
    if (t.dataset.prev) { setAttr(t.dataset.prev, t.dataset.ev); S().prClick(t.dataset.prev, t.dataset.ev); return openEvent(t.dataset.ev); }
    if (t.dataset.ev) return openEvent(t.dataset.ev);
    if (t.dataset.going) return toggleGoing(t.dataset.going, t);
    if (t.dataset.nope) {
      const id = t.dataset.nope, p = $('#pick');
      S().dismiss(id); S().learn(ev(id), -1.5);
      if (p && !D.RM) { p.classList.add('out'); setTimeout(drawPick, 300); } else drawPick();
      return;
    }
    if (t.dataset.report) return openReport(t.dataset.report, t.dataset.eid);
    if (t.dataset.shareEv) return shareEvent(t.dataset.shareEv);
    if (t.dataset.checkin) return doCheckin(t.dataset.checkin, t);
    if (t.dataset.pickPr) return pickPr(t.dataset.pickPr, t.dataset.eid);
    if (t.hasAttribute('data-become-pr')) return openBecomePr();
    if (t.dataset.href) { location.hash = t.dataset.href; }
  });
  document.addEventListener('keydown', e => {
    const sh = $('#sheet');
    if (e.key === 'Escape' && !sh.hidden) { closeSheet(); return; }
    if (e.key === 'Enter' && e.target.matches && e.target.matches('.art[data-ev]')) { openEvent(e.target.dataset.ev); return; }
    if (e.key === 'Tab' && !sh.hidden) {
      const f = $$('button,a[href],input,select,textarea,[tabindex="0"]', sh).filter(x => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  $('#sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });

  /* ================= avvio ================= */
  /* Da dove arriva la persona: link di una serata, di una festa, di un amico o di un PR. */
  function arrive() {
    const q = new URLSearchParams(location.search), p = location.pathname, clean = v => String(v || '').toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 20);
    if (q.has('code') || q.has('error') || q.has('error_description')) return {};
    const m = p.match(/\/s\/([\w-]+)\/?$/), sl = !m && p.match(/\/([a-z-]+)\/?$/), da = clean(q.get('da')), pr = clean(q.get('pr'));
    if (da) { setInvite(da); st.from = { u: da, id: m && m[1] }; }
    if (m && pr) setAttr(pr, m[1]);
    if (sl) st.night = D.slugNight(sl[1]);
    if (m || sl || da || pr) history.replaceState(null, '', link(m ? '#/e/' + m[1] : location.hash || '#/'));
    return { friend: !!(da || pr), pr: m && pr ? [pr, m[1]] : null };
  }
  const source = friend => { const s = navigator.userAgent + ' ' + document.referrer; return friend ? 'da_amico' : /instagram/i.test(s) ? 'da_instagram' : /tiktok|musical_ly|bytedance/i.test(s) ? 'da_tiktok' : /\/\/(www\.)?google\./i.test(document.referrer) ? 'da_google' : 'da_altro'; };
  const sig = () => { const s = S(); return [s.me && s.me.id, s.me && s.me.username, s.admin, s.isOpen()].join('|'); };
  async function boot() {
    const a = arrive();
    await S().init();
    $('#demo').hidden = S().mode !== 'demo';
    window.addEventListener('hashchange', route);
    window.addEventListener('dula:auth', () => { S().ping(); route(); loadReqs(); });
    window.addEventListener('dula:recovery', openNewPw);
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); st.install = e; });
    if (S().waiting()) { main.innerHTML = SPIN; await Promise.race([S().up(), new Promise(r => setTimeout(r, 9000))]); }
    const before = sig();
    route();
    const ok = await S().up();
    if (!ok) { D.toast('Senza rete: vedi le serate salvate, il resto torna appena ti colleghi.'); return; }
    if (sig() !== before) route(); else soft();
    if (a.pr) S().prClick(a.pr[0], a.pr[1]);
    once('arrivo', () => S().track(source(a.friend)));
    S().ping(); loadReqs();
    setInterval(() => { if (!document.hidden) S().ping(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) S().ping(); });
  }
  boot();
})();
