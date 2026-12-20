/* Dulà: collegamento al database.
   Project URL e Publishable key da Supabase (Project Settings, API Keys).
   La publishable key è fatta per stare nel sito: i dati sono protetti dalle regole RLS del database.
   Se svuoti i due campi il sito torna in versione di prova, con i dati salvati solo sul dispositivo. */
window.DULA_CONFIG = {
  supabaseUrl: 'https://hmwakyfijteypoclukwf.supabase.co',
  supabaseKey: 'sb_publishable_f1--9kk1TKeEjF7oYn9pNw_HiUHuau6'
};

/* Accesso con Google.
   Il pulsante "Entra con Google" si vede solo quando Google è acceso su Supabase.
   Dentro le app (Instagram, TikTok, Facebook...) Google blocca l'accesso: lì il pulsante apre Dulà
   nel browser del telefono (Chrome su Android, Safari su iPhone) e appena la pagina si apre
   parte da sola l'entrata con Google. L'invito di un amico viaggia nel link, così non si perde.
   Se il telefono non lascia aprire il browser, compare come farlo a mano. */
(function () {
  var c = window.DULA_CONFIG, h = document.documentElement, ua = navigator.userAgent;
  if (!c.supabaseUrl || !c.supabaseKey) return;
  var inApp = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|musical_ly|BytedanceWebview|TikTok|trill|Snapchat|LinkedInApp|Barcelona|; wv\)/i.test(ua);
  var android = /Android/i.test(ua), ios = /iPhone|iPad|iPod/i.test(ua);
  var INV = 'dula-invito', SESSION = 'sb-' + c.supabaseUrl.split('//')[1].split('.')[0] + '-auth-token';
  c.apri = function (u) { location.href = u; };

  h.classList.add('no-google');
  if (inApp) h.classList.add('in-app');
  var st = document.createElement('style');
  st.textContent = '.no-google [data-google],.no-google .or{display:none!important}' +
    '.no-google .cta [data-auth=email]{background:var(--lime);color:var(--on-lime);box-shadow:none}' +
    '.fuori{position:fixed;inset:0;z-index:200;display:flex;align-items:flex-end;justify-content:center;padding:16px;background:rgba(15,3,11,.72)}' +
    '.fuori>div{width:100%;max-width:440px;background:var(--s1);color:var(--ink);border-radius:24px;padding:24px 22px 18px;box-shadow:0 20px 60px rgba(0,0,0,.5)}' +
    '.fuori h2{margin:0 0 10px;font-size:22px;line-height:1.15;font-weight:800}' +
    '.fuori p{margin:0 0 18px;color:var(--mute);line-height:1.45}' +
    '.fuori b{color:var(--ink)}' +
    '.fuori .btn{margin-top:8px}';
  document.head.appendChild(st);

  function invito() {
    try { var a = JSON.parse(localStorage.getItem(INV) || 'null'); if (a && a.u && Date.now() - a.at < 30 * 864e5) return a.u; } catch (e) {}
    return '';
  }
  function link() {
    var u = invito();
    return location.host + location.pathname + '?apri=google' + (u ? '&inv=' + encodeURIComponent(u) : '');
  }

  /* Il link arriva da un pulsante Google premuto dentro un'app */
  var q = new URLSearchParams(location.search), daApp = q.get('apri') === 'google', inv = q.get('inv');
  if (inv && /^[\w.]{1,40}$/.test(inv) && !invito()) { try { localStorage.setItem(INV, JSON.stringify({ u: inv.toLowerCase(), at: Date.now() })); } catch (e) {} }
  if (daApp || inv) history.replaceState(null, '', location.pathname + location.hash);

  function aiuto() {
    if (document.querySelector('.fuori')) return;
    var app = /musical_ly|BytedanceWebview|TikTok|trill/i.test(ua) ? 'TikTok' : /FBAN|FBAV|FB_IAB|FBIOS/i.test(ua) ? 'Facebook' : 'Instagram';
    var box = document.createElement('div');
    box.className = 'fuori';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.innerHTML = '<div><h2>Con Google si entra dal browser</h2>' +
      '<p>Dentro ' + app + ', Google non fa entrare. Tocca <b>i tre puntini in alto a destra</b> e scegli <b>Apri nel browser</b>: lì Google parte da solo.</p>' +
      '<button class="btn wide" type="button" data-f="copia">Copia il link</button>' +
      '<button class="btn gh wide" type="button" data-f="email">Entra con email</button>' +
      '<button class="btn gh wide" type="button" data-f="chiudi">Chiudi</button></div>';
    box.addEventListener('click', function (e) {
      var f = e.target.closest('[data-f]');
      if (e.target === box || (f && f.dataset.f === 'chiudi')) return box.remove();
      if (!f) return;
      if (f.dataset.f === 'copia') {
        var t = 'https://' + link();
        (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () {
          f.textContent = 'Copiato: incollalo nel browser';
        }, function () { f.outerHTML = '<p style="margin:12px 0 0;word-break:break-all;user-select:all;color:var(--ink)">' + t + '</p>'; });
      }
      if (f.dataset.f === 'email') { box.remove(); var b = document.querySelector('[data-auth=email]'); if (b) b.click(); }
    });
    document.body.appendChild(box);
    var first = box.querySelector('button'); if (first) first.focus();
  }

  if (inApp) {
    /* Il tocco su Google non arriva al sito: apre il browser del telefono */
    window.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('[data-google]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      var l = link();
      if (android) c.apri('intent://' + l + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent('https://' + l) + ';end');
      else if (ios) c.apri('x-safari-https://' + l);
      setTimeout(function () { if (!document.hidden) aiuto(); }, android || ios ? 1800 : 0);
    }, true);
    /* il telefono non ha aperto il browser e ha ricaricato la pagina qui dentro */
    if (daApp) document.addEventListener('DOMContentLoaded', aiuto);
  }

  fetch(c.supabaseUrl + '/auth/v1/settings', { headers: { apikey: c.supabaseKey } })
    .then(function (r) { return r.json(); })
    .then(function (s) {
      if (!(s && s.external && s.external.google)) return;
      h.classList.remove('no-google');
      if (!daApp || inApp) return;
      try { if (localStorage.getItem(SESSION)) return; } catch (e) {}
      var n = 0, t = setInterval(function () {
        var b = document.querySelector('[data-google]');
        if ((b && b.offsetParent) || ++n > 50) { clearInterval(t); if (b && b.offsetParent) b.click(); }
      }, 150);
    })
    .catch(function () {});
})();
