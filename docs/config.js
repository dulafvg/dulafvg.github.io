/* Dulà: collegamento al database.
   Project URL e Publishable key da Supabase (Project Settings, API Keys).
   La publishable key è fatta per stare nel sito: i dati sono protetti dalle regole RLS del database.
   Se svuoti i due campi il sito torna in versione di prova, con i dati salvati solo sul dispositivo. */
window.DULA_CONFIG = {
  supabaseUrl: 'https://hmwakyfijteypoclukwf.supabase.co',
  supabaseKey: 'sb_publishable_f1--9kk1TKeEjF7oYn9pNw_HiUHuau6'
};

/* Il pulsante "Entra con Google" si vede solo quando Google è acceso su Supabase
   (Authentication > Sign In / Providers > Google). Prima si entra con l'email. */
(function () {
  var c = window.DULA_CONFIG, h = document.documentElement;
  if (!c.supabaseUrl || !c.supabaseKey) return;
  h.classList.add('no-google');
  var st = document.createElement('style');
  st.textContent = '.no-google [data-google],.no-google .or{display:none!important}' +
    '.no-google .cta [data-auth=email]{background:var(--lime);color:var(--on-lime);box-shadow:none}';
  document.head.appendChild(st);
  fetch(c.supabaseUrl + '/auth/v1/settings', { headers: { apikey: c.supabaseKey } })
    .then(function (r) { return r.json(); })
    .then(function (s) { if (s && s.external && s.external.google) h.classList.remove('no-google'); })
    .catch(function () {});
})();
