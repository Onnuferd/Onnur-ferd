# Önnur ferð

Markaður fyrir notaðan skíða-, hlaupa- og útivistarbúnað. Einföld vefsíða (HTML, CSS og JavaScript) sem notar Supabase fyrir innskráningu, gögn, myndir og skilaboð og er hýst á Netlify.

## Skrárnar

| Skrá | Hvað hún gerir |
| --- | --- |
| `index.html` | Útlit og uppsetning síðunnar |
| `app.js` | Öll virkni: auglýsingar, leit, flokkar, skilaboð, prófíll, innskráning |
| `config.js` | Tengingin við Supabase (slóð og anon-lykill) |
| `supabase/schema.sql` | Gagnagrunnurinn: töflur, aðgangsreglur og myndageymsla |
| `manifest.webmanifest`, `icon-*.png`, `icon.svg` | Svo hægt sé að setja síðuna á heimaskjá í síma |
| `netlify.toml` | Stillingar fyrir Netlify |

## Uppsetning, skref fyrir skref

### 1. GitHub
1. Stofnaðu aðgang á github.com.
2. Búðu til nýtt repository, t.d. `onnur-ferd` (Private er í lagi).
3. Hladdu öllum skránum upp (Add file > Upload files), eða leyfðu Claude að tengjast repoinu og setja þær inn.

### 2. Supabase
1. Stofnaðu aðgang á supabase.com (hægt að nota GitHub).
2. Búðu til nýtt verkefni (New project). Veldu svæði í Evrópu, t.d. Frankfurt eða London.
3. Farðu í **SQL Editor > New query**, límdu inn allt úr `supabase/schema.sql` og ýttu á **Run**.
4. Farðu í **Project Settings > API** og afritaðu **Project URL** og **anon public** lykilinn.
5. Settu þau inn í `config.js`. Anon-lykillinn má vera opinber, aðgangsreglurnar í gagnagrunninum vernda gögnin. **Aldrei** setja `service_role` lykilinn í kóðann.
6. Í **Authentication > URL Configuration** seturðu **Site URL** á slóð síðunnar (t.d. `https://onnurferd.is`, eða Netlify-slóðina fyrst).

### 3. Netlify
1. Stofnaðu aðgang á netlify.com (hægt að nota GitHub).
2. **Add new site > Import an existing project > GitHub** og veldu `onnur-ferd` repoið.
3. Ekkert build-skref þarf. Ýttu á **Deploy**. Síðan fær slóð eins og `onnur-ferd.netlify.app`.
4. Eftir þetta uppfærist síðan sjálfkrafa í hvert sinn sem breyting fer í GitHub.

### 4. Lénið onnurferd.is
1. Kauptu lénið á isnic.is.
2. Í Netlify: **Domain management > Add a domain** og skrifaðu `onnurferd.is`. Netlify segir þér hvaða nafnaþjóna (DNS) á að setja inn hjá ISNIC.
3. Settu nafnaþjónana inn hjá ISNIC. Það getur tekið nokkrar klukkustundir að virka. Netlify setur sjálft upp HTTPS.
4. Uppfærðu **Site URL** í Supabase í `https://onnurferd.is`.

## Hvað er verndað
- Allir geta skoðað auglýsingar og prófíla.
- Aðeins seljandinn getur breytt eða eytt eigin auglýsingum.
- Skilaboð sjá **aðeins** sendandi og viðtakandi.
- Hver notandi getur aðeins hlaðið upp myndum í eigin möppu.
- Netfang og sími birtast á prófíl aðeins ef notandinn fyllir þau inn sjálfur.
