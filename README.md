# Sjøbua Lillesand — nettside

Nettsted for **Sjøbua**, restaurant, pub og uteservering på Strandgata 8 i Lillesand
(Agder, Norge). HTML/CSS/JS skrevet for hånd, uten byggesteg eller avhengigheter.

- Norsk bokmål, én side: `index.html`
- Digital meny med QR-kode: `meny.html` (QR i `assets/qr/`, utskriftsark `qr-meny.html`)
- Personvernerklæring: `personvern.html`
- Sjøbua-kortet: Apple/Google Wallet med poeng og digital meny — se `WALLET.md`
- Deler `css/style.css`, `js/main.js`, fonter og bilder i `assets/`

## Forhåndsvisning

Fra denne mappen:

```sh
python3 -m http.server 8000
# http://localhost:8000/
# http://localhost:8000/meny.html
# http://localhost:8000/qr-meny.html
# http://localhost:8000/personvern.html
```

Lokal demodrift av kortet uten kontoer eller oppsett (minnelager, data
forsvinner når serveren stoppes):

```sh
npm run demo
# http://127.0.0.1:8000/  – påmelding, poeng og sletting virker
```

Selve nettsiden har ingen bygg, pakkebehandler eller avhengigheter. Backenden for
kortet bruker `package.json` og har tester; se `WALLET.md`.

## Struktur

```
sjobua-lillesand/
├── index.html          # forside: hero, meny, opplevelser, galleri, vurderinger, besøk, kortet
├── meny.html           # egen digital menyside for QR-koden (samme retter, tabber og allergenfiltre)
├── qr-meny.html        # utskriftsark (A5) med QR-koden til menyen
├── 404.html            # egen feilside (noindex) med vei tilbake til forsiden og menyen
├── personvern.html     # personvern og informasjonskapsler
├── WALLET.md           # oppsett og drift av Apple/Google-kortet
├── partials/menu.html  # felles menymarkup for index.html og meny.html
├── css/style.css       # all stil; designtokens øverst, responsive regler nederst
├── js/boot.js          # setter .js-klassen før siden vises
├── js/main.js          # hero-tittel, meny, åpningstid, scroll-reveal, bestilling, lysbildeviser
├── js/wallet.js        # påmelding, poengvisning og wallet-lenker
├── api/                # Vercel-funksjoner for kortet (wallet + staff)
├── lib/                # delt logikk: config, lagring, medlemmer, pass, meny
├── wallet/apple/model/ # ikoner og strip-bilder til Apple-passet
├── scripts/            # test, lokal demodrift, QR-generering, menysynk og passbilder
├── package.json        # kun backend-avhengigheter (passkit-generator)
├── vercel.json         # sikkerhetshoder, cache, API-rewrite og sperrede interne stier
├── .vercelignore       # holder dokumentasjon, skript og originalbilder utenfor deploy
├── site.webmanifest
├── robots.txt
├── sitemap.xml
└── assets/
    ├── fonts/          # Fraunces + Manrope (WOFF2, latin subset)
    ├── img/            # optimaliserte WebP/PNG/JPG som brukes på siden
    ├── qr/             # QR-koden til menyen (SVG, PNG og ferdig A5-PDF)
    └── images/         # originalfiler (hero og logo) — ikke nødvendig i deploy
```

Sidene bruker ikke maler. Header, footer og skript er duplisert i HTML-filene;
endre alle sidene som skal ha endringen. `package.json` og `node_modules` brukes
bare av wallet-backenden; selve nettsiden har fortsatt ingen byggesteg.

## Design

- **Typografi:** Fraunces (overskrifter, selvhostet) og Manrope (brødtekst, selvhostet).
  Begge er lisensiert under SIL Open Font License 1.1; lisensfilene ligger i
  `assets/fonts/`.
- **Palette:** dyp sjøgrønn/natt, krem, sand, rav-oransje og korall — hentet fra
  solnedgangsbildet og logoen.
- **Uten rammeverk.** `js/main.js` er vanilla og alt er progressiv forbedring:
  uten JavaScript vises innholdet uten animasjoner. Mobilmenyen og bestillingsskjemaet
  krever JavaScript; telefon og e-post fungerer uten.
- **Bevegelse:** hero-tittelen glir på plass linje for linje (600 ms, 150 ms
  forsinkelse per linje), seksjoner avsløres ved scrolling, og bildene i menyen
  åpnes i lysbildeviser. Alt respekterer `prefers-reduced-motion`.
- **Tilgjengelighet:** «Hopp til innhold», synlig fokus, `prefers-reduced-motion`,
  semantiske seksjoner, skjulte tabellkilder og merkede skjemafelt.
- **Responsivt:** 1440 / 1024 / 900 / 680 / 420 px. På mobil vises en fast bunnlinje
  med «Ring oss» og «Book bord».

## Innhold: verifisert og antatt

Verifisert i offentlige kilder (Facebook, Google, Brønnøysundregistrene, Tripadvisor,
Gulesider) i desember 2026:

- Navn: **Sjøbua** / **Restaurant Sjøbua AS**
- Adresse: **Strandgata 8, 4790 Lillesand**
- Telefon: **405 65 550**
- E-post: **sjobua.lillesand@gmail.com**
- Org.nr. **971 234 091**, stiftet **12.03.1995**
- Facebook `facebook.com/bualillesand`, Instagram `@sjobua_lillesand`
- Åpningstider: man–ons 10–23, tor 10–00, fre–lør 10–02:30, søn 11–23
- Kjøkkenet åpner kl. 11; mandag stenger det kl. 21
- Prisnivå: 200–500 kr
- Vurderinger: Google 4,1 (379), Facebook 92 % anbefaler (202 anmeldelser),
  Tripadvisor nr. 3 av 13 restauranter i Lillesand
- Kjente retter: rekesmørbrød, fish & chips, burger, vegetarburger Mexi,
  club sandwich, juletallerken, juletoast, karamellpudding og riskrem
- Full meny implementert: lunsj & småretter (fiskesuppe, rekesmørbrød, scampi
  sagnaki, omelett, asparges med scampi, kyllingsalat), middag (Sjøbuas burger,
  fish & chips, club sandwich, bangers and mash, ørretfilet, griseglad, kalv
  entrecote), barnemeny (barneburger, blekksprutpølser), dessert (panna cotta,
  sjokoladefondant, eplekake)
- Arrangementer: quiz, fotballpub, standup, livemusikk, julebord og selskap

## Digital meny og QR-kode

`meny.html` er en egen, mobilvennlig menyside uten forsidens markedsinnhold.
Den har samme kategoritabs, allergenfilter, lysbildeviser og retter som
`#meny` i `index.html`. Selve menyinnholdet ligger ett sted: `partials/menu.html`.
Etter endringer i retter, priser eller allergener:

```sh
npm run menu:sync   # oppdaterer index.html og meny.html fra partials/menu.html
npm run menu:check  # feiler hvis sidene er ute av synk (inngår i npm run check)
```

På `meny.html` blir rettsnavnene `h2` (under `h1`), på forsiden `h3` (under `h2`).

QR-koden ligger i `assets/qr/meny-qr.svg` (vektor, til trykk),
`assets/qr/meny-qr.png` (984 × 984 px) og `assets/qr/meny-qr-plakat.pdf`
(ferdig A5-plakat). Den peker på `https://sj-bua.vercel.app/meny.html`, som er
adressen som virker nå. Når domenet `sjobualillesand.no` er koblet til,
genereres koden på nytt med:

```sh
python3 -m pip install "qrcode[pil]"
python3 scripts/generate-menu-qr.py https://sjobualillesand.no/meny.html
```

`qr-meny.html` er utskriftsarket bak PDF-en. Åpne det i nettleseren og velg
Skriv ut / Lagre som PDF, eller last ned `assets/qr/meny-qr-plakat.pdf`.

## Sikkerhet

- **Ingen hemmeligheter i nettleseren.** Nettstedet har ingen API-nøkler, kartnøkler
  eller tokens i HTML/CSS/JS. Google Maps er innebygd uten nøkkel, og all
  forretningslogikk og alle miljøvariabler ligger i Vercel-funksjonene.
- **Interne filer er ikke offentlige.** `.vercelignore` holder dokumentasjon,
  testskript og originalbilder utenfor deploy, `middleware.js` svarer 404 på
  `/lib/`, `/scripts/`, `/wallet/`, `/partials/`, `/assets/images/` og
  pakkefiler før filsystemet, og `vercel.json` har samme sperre som reserve.
  Ansatt-API-ene (`/api/staff/*`) krever `x-staff-key` og kalles aldri fra
  nettsiden.
- **API-et er begrenset og lukket.** Samme-origin-kall, `Cache-Control: no-store`,
  `X-Robots-Tag: noindex`, rate limit per IP på påmelding, medlemsoppslag,
  passnedlasting, Google-lenken og ansatt-endepunktene, og `timingSafeEqual` for
  ansattnøkkelen. Feilsvar skjuler interne detaljer.
- **Sikkerhetshoder og CSP.** `vercel.json` setter CSP (`default-src 'self'`,
  ingen eksterne skript), `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy` og HSTS. Kart-iframe er eneste
  tillatte tredjepartsramme.
- **Offentlige API-stier i nettleseren.** For at påmelding og medlemsvisning skal
  virke, må nettleseren kunne kalle samme-origin-endepunktene under `/api/wallet/`.
  Stiene er derfor synlige i utviklerverktøy, men de inneholder ingen nøkler og
  avviser uautoriserte og for mange kall. Selve korttokenet er en tilfeldig
  192-bits verdi og fungerer som hemmelig innlogging på eget kort.

## Interaktiv meny

Menyen i `index.html` og `meny.html` er bygget opp med kategoritabs (`role="tablist"` med
`role="tab"`/`role="tabpanel"`), tastaturnstyring (piltaster, Home, End), allergenfilter
fra dropdown (allergener 1–14) som skjuler retter, tomme paneller med «Vis alle
retter», og priser med «Enkel»/«Dobbel» der middelen hadde alternativet.

Legg til nye retter ved å matche mønsteret i de fire panlene. Allergene settes
via `data-allergens="x y"` på `.dish-card`; listen tolkes som «inneholder».

### Merknad om bilder

Matbildene er Gemini-genererte bilder levert av kunden og ligger i
`assets/img/meny/` som WebP (900 × 675, 4:3). De er bundet til hver
`.dish-card` via `data-full` og åpnes i lysbildeviseren. Kunden leverte bilder i
menyens rekkefølge, og alle 18 rettene har bilde.

Meny-seksjonen har i tillegg et bildeområde med brygga, terrassen og Lillesand
fra det tilsendte solnedgangsbildet, også med klikk for lysbilde.

### Hero-tittelen

Hver linje i hero-tittelen ligger i en maske (`.hero-line` med `overflow: hidden`)
og glir på plass fra `translateY(calc(110% + 0.28em)) rotate(5deg)` → `none` i 600 ms
(`cubic-bezier(.455, .03, .515, .955)`), med 150 ms forsinkelse på andre linje.
Masken har `padding-bottom`/negativ `margin-bottom` på `0.28em` slik at descendere
ikke klippes, og forskyvningen tar høyde for det samme tillegget.
`js/main.js` legger på `.is-settled` når fontene er klare (maks 900 ms ventetid).
Med `prefers-reduced-motion` vises tittelen uten bevegelse, og uten JavaScript er
den alltid synlig fordi starttilstanden er scopet til `.js`.

## Sjøbua-kortet (loyalty i Apple/Google Wallet)

Seksjonen `#kort` melder kunden på et digitalt lojalitetskort. Kortet legges i
Apple Wallet (`.pkpass`) eller Google Wallet (lojalitetsobjekt), uten app. Det
viser poeng, nivå, sesongmeny og en QR-kode som åpner medlemsvisningen
`/?medlem=<token>#kort`.

- **Poeng:** 100 velkomstpoeng, 1 poeng per 10 kr, 500 poeng = 50 kr.
  Nivåene Brygge (0), Seil (1000) og Kaptein (3000).
- **Digital meny:** menyversjonen ligger i passet. `/api/staff/menu` bytter
  versjon og sender push til alle, uten ny deploy.
- **Geofence:** passet har Strandgata 8 med 250 m radius, så kortet kan dukke
  opp på låseskjermen ved brygga.
- **Uten JavaScript/backend:** skjemaet viser en ærlig melding om at kortet ikke
  er aktivert, og resten av siden virker som før.

Drift, miljøvariabler, Apple-/Google-oppsett og ansatt-endepunkter er beskrevet i
[`WALLET.md`](WALLET.md). Backenden er Vercel-funksjoner i `api/` med delt
logikk i `lib/` og Upstash Redis som lager. `npm test` kjører hele flyten med
selvsignerte sertifikater.

### Placeholders — må bekreftes før publisering

| Felt | Status |
| --- | --- |
| Domene `sjobualillesand.no` | **Antatt.** `sjobua.no` svarte ikke. Brukes i canonical, Open Graph, JSON-LD, `sitemap.xml` og `robots.txt`. Bytt til det faktiske domenet før lansering. |
| Bordbestilling | Skjemaet åpner e-postklienten med `mailto:`. Det finnes ingen server, kalender eller bekreftelse. Koble til et bestillingssystem eller en mottaker (Formspree, Vercel-funksjon, PHP) hvis det er ønskelig. |
| Meny og priser | Implementert med priser og allergener fra kunden (lunsj 189/299, småretter 189, middag 289–495, barne 169, dessert 189). Bekreft at tallene og allergenes nummerering (1–14) samsvarer med den reelle menyen. |
| Åpningstider | Hentet fra Google Maps. Bekreft helligdager, sommer-/vintertider og kjøkkenets faktiske tider. |
| Vurderingstall | Øyeblikksbilde fra desember 2026. Tallene endrer seg; oppdater teksten eller fjern seksjonen. |
| Bilder | Hero, logo og havnebåt-bilde (brygge, terrasse, kveldslys) er beskjæringer av det tilsendte solnedgangsbildet. Matbildene er Gemini-genererte og levert av kunden. |
| Logotypen | Tilsendt PNG fra kunden. Favicon og app-ikoner er laget fra logoen. |
| Wallet-oppsett | **Må gjøres.** Apple Pass Type ID + sertifikater og Google Wallet-issuer er ikke satt opp. Uten dem vises ingen wallet-knapper. |
| Lagring | **Må gjøres.** Upstash Redis (eller Vercel KV) må kobles til før påmelding virker i drift. |
| `STAFF_API_KEY` | **Må settes.** Tilfeldig nøkkel for kasse-endepunktene. |

## Skjema

`#booking-form` validerer navn, telefon, e-post, dato, tid og antall personer i
`js/main.js`. Ved gyldig skjema åpnes e-postprogrammet med en ferdig utfylt melding til
`sjobua.lillesand@gmail.com`. Datofeltet kan ikke settes før dagens dato. Ingenting
sendes eller lagres av nettstedet selv.

`personvern.html` forklarer dette, i tillegg til at Google Maps-kartet kan sette
informasjonskapsler fra Google.

## Bilder

| Fil | Kilde | Merknad |
| --- | --- | --- |
| `hero-*.webp`, `intro.webp`, `terrace.webp`, `harbour.webp`, `houses.webp`, `og-image.jpg` | Tilsendt foto | Beskjæringer i ulike formater. Hero finnes i 900/1400/2000 px. |
| `logo-white.webp` | Tilsendt logo | Full hvit logo, brukt i footer og i kortforhåndsvisningen. Med transparent bakgrunn. |
| `logo-mark.webp` | Tilsendt logo | Illustrasjonen, brukt i kortforhåndsvisningen og i Google-kortet. Med transparent bakgrunn. |
| `logo.webp` | Tilsendt logo | Full svart logo (illustrasjon + «SJØBUA Restaurant & Bar»), brukt i header og JSON-LD. Med transparent bakgrunn. |
| `icon-*.png`, `favicon.ico` | Laget fra logoen | Krembakgrunn, illustrasjonen sentrert. |
| `wallet/apple/model/*.png` | Laget fra logoen | Ikon, logo og strip til Apple-passet. Genereres med `scripts/build-wallet-assets.py`. |
| `meny/brygge.webp`, `meny/terrasse.webp`, `meny/kveldslys.webp` | Tilsend foto | WebP-kropp laget av hero-bildet. Brygga/terrasse brukes som klikkbare menybilder via lightboxen. |
| `meny/fiskesuppe.webp`, `meny/rekesmorrbrod.webp`, `meny/scampi-sagnaki.webp`, `meny/omelett.webp`, `meny/asparges.webp`, `meny/kyllingsalat.webp`, `meny/burger.webp`, `meny/fish-chips.webp`, `meny/club-sandwich.webp`, `meny/bangers.webp`, `meny/orretfilet.webp`, `meny/griseglad.webp`, `meny/kalv-entrecote.webp`, `meny/barneburger.webp`, `meny/blekksprutpolser.webp`, `meny/panna-cotta.webp`, `meny/sjokoladefondant.webp`, `meny/eplekake.webp` | Gemini-genererte bilder fra kunden | Rettsbilder på 900 × 675 (4:3), WebP kvalitet 82. Vises øverst i hvert dish-kort og i lysbildeviseren. |

Originalene ligger i `assets/images/`. De brukes ikke direkte av sidene og kan holdes
utenfor deploy hvis plassen er viktig.

## SEO og deling

- `canonical`, Open Graph og Twitter-kort med `og-image.jpg` (1200 × 630).
- JSON-LD `Restaurant` med adresse, telefon, åpningstider, vurdering og `sameAs`.
- `sitemap.xml`, `robots.txt` og `site.webmanifest`.
- Semantiske overskrifter, `lang="nb"` og beskrivende alt-tekster.

## Før publisering

1. Bytt domenet i `index.html`, `personvern.html`, `sitemap.xml` og `robots.txt`,
   og sett `SITE_URL` til samme origin.
2. Bekreft meny, priser og åpningstider; menyen med priser og allergener er implementert,
   men gjøres endelig. Matbildene er på plass for alle 18 rettene.
3. Bestem om bestillingen skal gå på e-post eller via et ekte bestillingssystem.
4. Oppdater vurderingstallene eller fjern dem hvis de ikke skal vedlikeholdes.
5. Test på iPhone/Safari, med tastatur og med skjermleser.
6. Sett opp Apple-/Google Wallet og Redis, og prøv kortet på en ekte telefon
   (se `WALLET.md`).
7. Vurder personvernvennlig statistikk (f.eks. Plausible) hvis det er ønskelig —
   det krever en oppdatering av `personvern.html`.

## Deploy

Nettsiden er statisk og kan ligge på Vercel, Netlify eller GitHub Pages.
Kortet krever i tillegg Vercel-funksjonene og `vercel.json`.

Vercel: pek prosjektet mot denne mappen som rot, slik at `index.html` og `api/`
ligger på samme origin. Legg inn miljøvariablene fra `WALLET.md` (Redis,
`STAFF_API_KEY` og eventuelt Apple/Google). Uten Redis nekter påmeldingen å
kjøre — det er med vilje.

Repositoriet har ingen CI eller byggesteg. `package.json` brukes bare til
backend-avhengighetene og testene.
