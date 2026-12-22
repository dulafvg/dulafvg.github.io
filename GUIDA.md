# Dulà: come metterlo online gratis

Tempo: circa 40 minuti, una volta sola. Dopo gira da solo, senza abbonamenti e senza Claude.

## Cosa fa da solo, ogni giorno

| Cosa | Dove gira | Quando |
|---|---|---|
| Il sito | GitHub Pages | sempre |
| Accesso con Google o email e password | Supabase | sempre |
| Ricerca delle serate nuove | GitHub Actions | ogni giorno alle 6 e alle 16 |
| Una pagina per ogni serata e per le feste grandi (`/capodanno/`), con la sua anteprima, e la mappa per Google | GitHub Actions | subito dopo la ricerca |
| Classifiche del mese, badge, vincitori PR | Supabase (lavoro notturno) | ogni notte; il 1° del mese chiude il mese prima |
| Wrapped dell'anno per ogni persona | Supabase (lavoro notturno) | dal 1° al 7 gennaio; si vede a dicembre e gennaio |
| Apertura programmata, badge Fondatore e Apripista | Supabase | controlla ogni 10 minuti |

Ti servono tre account gratuiti, senza carta di credito: **GitHub**, **Supabase** e **Google Cloud** (solo per il tasto "Continua con Google").

---

## 1. Il database (Supabase)

1. Vai su supabase.com, entra con GitHub e premi **New project**.
   - Nome: `dula`. Regione: **Frankfurt** (la più vicina). Scegli una password del database e salvala.
2. Apri **SQL Editor**, premi **New query**, incolla tutto il file `supabase/1-schema.sql` e premi **Run**.
3. Stessa cosa con `supabase/2-funzioni.sql`, poi con `supabase/3-dati.sql` (le serate e i locali di partenza).
   - Poi `supabase/5-admin-iscritti.sql` e `supabase/6-viralita.sql` (elenco iscritti, "Ci vanno in 12", contatori della pagina admin).
   - Se compare un errore su `pg_cron`: vai in **Database > Extensions**, attiva **pg_cron** e rilancia il file 2.
4. Vai in **Project Settings > API** (o **API Keys**) e tieni aperta la pagina: ti servono
   - **Project URL** (tipo `https://abcd.supabase.co`)
   - la chiave **anon / publishable** (si può mettere nel sito, è fatta per quello)
   - la chiave **service_role / secret** (segreta: va **solo** nei secrets di GitHub, mai nel sito)

## 2. Collega il sito al database

Apri `docs/config.js` e incolla URL e chiave anon:

```js
window.DULA_CONFIG = {
  supabaseUrl: 'https://abcd.supabase.co',
  supabaseKey: 'la-tua-chiave-anon'
};
```

Finché questi due campi sono vuoti il sito resta in versione di prova (dati solo sul telefono).

## 3. Il sito online (GitHub Pages)

Già fatto. L'account GitHub si chiama `dulafvg`, il repository `dulafvg.github.io` (pubblico: Pages gratis lo vuole, le chiavi segrete restano nei secrets e non nel codice) e Pages pubblica la cartella `/docs` del branch `main`.

**Il sito è su `https://dulafvg.github.io/`**: è l'indirizzo da mettere in bio su IG e TikTok.

Per cambiare un file: aprilo su github.com, premi la matita, incolla il nuovo contenuto e premi **Commit changes**. Dopo un minuto il sito si aggiorna.

## 4. La ricerca automatica delle serate

1. Nel repository: **Settings > Secrets and variables > Actions > New repository secret**. Creane due:
   - `SUPABASE_URL` con il Project URL
   - `SUPABASE_SERVICE_KEY` con la chiave service_role / secret
2. Vai in **Actions**, se serve premi il tasto verde per attivarle, apri **Cerca serate** e premi **Run workflow**.
   Dopo 2 o 3 minuti deve diventare verde. Da qui in poi parte da solo due volte al giorno.

Vuoi aggiungere un sito da cui prendere le serate? Scrivi il suo indirizzo in `scraper/fonti.txt` (una riga per sito). Funziona con i siti che pubblicano gli eventi in formato standard, come molti siti di locali, teatri e comuni.

## 5. Accesso con Google

1. Vai su console.cloud.google.com e crea un progetto `Dula`.
2. **APIs & Services > OAuth consent screen**: tipo **External**, nome app `Dulà`, la tua email, salva. Poi **Publish app** (così può entrare chiunque, non solo tu).
3. **APIs & Services > Credentials > Create credentials > OAuth client ID**:
   - Tipo **Web application**
   - In **Authorized redirect URIs** aggiungi `https://abcd.supabase.co/auth/v1/callback` (il tuo Project URL + `/auth/v1/callback`)
   - Premi **Create** e copia **Client ID** e **Client secret**.
4. In Supabase: **Authentication > Sign In / Providers > Google**: attivalo, incolla Client ID e secret, salva.
5. In Supabase: **Authentication > URL Configuration**:
   - **Site URL**: `https://dulafvg.github.io/`
   - **Redirect URLs**: aggiungi `https://dulafvg.github.io/**`

## 6. Accesso con email e password

Supabase gratis manda pochissime email, e senza un servizio email solo agli indirizzi del tuo team. Due scelte:

- **Più semplice**: **Authentication > Sign In / Providers > Email** e spegni **Confirm email**. Ci si registra e si entra subito.
- **Completo** (serve per "Password dimenticata?"): crea un account gratis su brevo.com (300 email al giorno), prendi i dati SMTP e mettili in **Project Settings > Authentication > SMTP Settings**. Mittente: `Dulà`.

## 7. Diventa admin

Apri il sito, entra con il tuo account e vai su `https://dulafvg.github.io/#/admin`. Premi **Diventa admin**: funziona solo per il primo che lo fa, quindi fallo subito.

Nella pagina admin vedi: le porte di Dulà (pre-apertura o aperto), persone online adesso, visitatori e nuovi iscritti di oggi, iscritti totali, il grafico degli ultimi 30 giorni, le serate più scelte, le ultime ricerche automatiche e le segnalazioni da controllare. Si aggiorna da sola ogni 30 secondi.

C'è anche **Cosa fa chi arriva**: da dove arrivano le persone (Instagram, TikTok, Google, link di un amico) e quante aprono una serata, premono Ci vado, scelgono lo username e condividono. Sono solo numeri, senza nomi.

## I link da usare sui social

- `https://dulafvg.github.io/` è quello per la bio.
- `https://dulafvg.github.io/capodanno/` apre direttamente la notte di Capodanno. Funzionano allo stesso modo `/vigilia/`, `/natale/`, `/santo-stefano/`, `/befana/`, `/san-valentino/`, `/ferragosto/` e `/halloween/`: la pagina compare da sola quando la festa è a meno di due mesi e ha almeno 5 serate.
- Ogni serata ha il suo indirizzo (`/s/codice/`): lo trovi con **Condividi > Copia il link**. Su WhatsApp e Instagram esce con titolo, giorno e locale.

## 8. Pre-apertura: si parte a porte chiuse

Appena lo metti online, Dulà è **in pre-apertura**. Serve a creare attesa sui social prima del lancio.

**Cosa vede chi entra adesso**
- Si iscrive con Google o email, sceglie lo username (così lo prenota) e riceve la **tessera da fondatore numerata**: il primo che entra è N.1, poi N.2 e così via. Il numero resta suo per sempre.
- Può mettere la tessera in storia con un tocco: la grafica è già pronta per IG e TikTok.
- Ha un **link di invito** personale (`.../?da=username`). Chi entra da quel link conta come suo amico portato.
- Chi fa il PR può già **prenotare il nome da PR** e mettere i prezzi sulle serate.
- Non vede ancora le serate, la mappa e le classifiche: vede quante serate ci sono stasera, e basta.

**Tu, da admin**, vedi già tutto il sito e una barra lime in alto che ti ricorda che sei in pre-apertura. Nella pagina admin, nel riquadro **Dulà è in pre-apertura**:
- vedi quante tessere ci sono, quanti sono arrivati con un invito e chi ha portato più amici;
- **Apertura programmata**: scegli giorno e ora e premi **Salva data**. Tutti vedono il conto alla rovescia e a quell'ora il sito si apre da solo;
- **Apri Dulà adesso**: apre subito a tutti (si preme due volte, per sicurezza). **Richiudi in pre-apertura** fa il contrario.

**All'apertura**, in automatico: chi si è iscritto prima prende il badge **Fondatore**, e i 10 che hanno portato più amici il badge **Apripista** (a parità, vince chi ha iniziato prima). Restano per sempre sul profilo.

Idea per il lancio: fissa la data dell'apertura un venerdì sera, pubblica il conto alla rovescia e chiedi a tutti di mettere la tessera in storia. Più il numero è basso, più si flexa.

---

## Come funzionano le classifiche

**Persone**: un punto per ogni serata con check-in verificato (dal telefono, entro 300 metri dal locale, da un'ora prima dell'inizio a un'ora dopo la fine). La classifica riparte il 1° di ogni mese. Al primo posto va il badge **N.1 del mese**, al secondo e terzo **Podio del mese**. Tutti possono condividere la propria posizione in una storia già pronta.

**PR**: ogni PR ha un link personale per ogni serata (`/s/serata/?pr=nome`). Punti:
- 1 per ogni persona diversa che apre il link (una volta al giorno per serata)
- 5 per chi si mette in lista con lui
- 15 per chi fa il check-in alla serata arrivando dalla sua lista

Il 1° del mese il sistema chiude la classifica: il primo prende il badge **PR del mese**, secondo e terzo **Podio PR**, e chi tra i primi 20 ha offerto il prezzo più basso (con almeno una persona entrata) prende **Miglior prezzo**. Ognuno scarica la sua grafica per storie IG e TikTok con un tocco.

Nella pagina admin, tra le segnalazioni, trovi anche le serate mancanti che le persone mandano con **Manca una serata? Segnalala**.

## Limiti da sapere

- **Supabase gratis** mette in pausa il progetto dopo 7 giorni senza attività. La ricerca automatica lo usa due volte al giorno, quindi resta sveglio. Se mai si fermasse: entra su supabase.com e premi **Restore**.
- **Instagram, Facebook e TikTok** non si possono leggere in automatico senza violare le loro regole. Per quelle serate: le persone usano **Manca una serata? Segnalala** nell'app e tu le trovi nella pagina admin; per aggiungerle a mano usa **Table Editor > events > Insert row** in Supabase.
- **GitHub Actions** su repository pubblico è gratis senza limiti di minuti.
- Un dominio tuo (tipo `dula.it`) costa circa 10 euro l'anno ed è facoltativo: si collega da **Settings > Pages > Custom domain**.

## Se qualcosa non va

- Sito bianco o in versione di prova: controlla `docs/config.js`.
- "Continua con Google" torna indietro senza entrare: controlla Site URL e Redirect URLs (punto 5.5).
- Le serate non si aggiornano: **Actions > Cerca serate**, apri l'ultimo giro rosso e leggi l'errore. Di solito mancano i secrets.
- Tu vedi le serate e i tuoi amici no: è la pre-apertura (punto 8). Apri dalla pagina admin.
- Hai già caricato i file SQL prima di questo aggiornamento: rilancia `1-schema.sql` e `2-funzioni.sql` nel SQL Editor. Non cancellano niente; chi aveva già lo username riceve la tessera in ordine di iscrizione.
