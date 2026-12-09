# Sjøbua Lillesand — nettside

Nettsted for **Sjøbua**, restaurant, pub og uteservering på Strandgata 8 i Lillesand
(Agder, Norge). HTML/CSS/JS skrevet for hånd, uten byggesteg eller avhengigheter.

- Norsk bokmål, én side: `index.html`
- Personvernerklæring: `personvern.html`
- Deler `css/style.css`, `js/main.js`, fonter og bilder i `assets/`

## Forhåndsvisning

Fra denne mappen:

```sh
python3 -m http.server 8000
# http://localhost:8000/
# http://localhost:8000/personvern.html
```

Ingen bygg, pakkebehandler eller tester. Endringer kontrolleres i nettleseren.

## Struktur

```
sjobua-lillesand/
├── index.html          # forside: hero, meny, opplevelser, galleri, vurderinger, besøk
├── personvern.html     # personvern og informasjonskapsler
├── css/style.css       # all stil; designtokens øverst, responsive regler nederst
├── js/main.js          # hero-tittel, meny, åpningstid, scroll-reveal, bestilling, lysbildeviser
├── site.webmanifest
├── robots.txt
├── sitemap.xml
└── assets/
    ├── fonts/          # Fraunces + Manrope (WOFF2, latin subset)
    ├── img/            # optimaliserte WebP/PNG/JPG som brukes på siden
    └── images/         # originalfiler (hero og logo) — ikke nødvendig i deploy
```

Sidene bruker ikke maler. Header, footer og skript er duplisert i de to HTML-filene;
endre begge hvis noe skal gjelde hele nettstedet.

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

## Interaktiv meny

Menyen i `index.html` er bygget opp med kategoritabs (`role="tablist"` med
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
| `logo-mark.webp` | Tilsendt logo | Illustrasjonen, brukt i header og footer. Med transparent bakgrunn. |
| `logo.webp` | Tilsendt logo | Full logo (illustrasjon + «SJØBUA Restaurant & Bar»), brukt i JSON-LD. Med transparent bakgrunn. |
| `icon-*.png`, `favicon.ico` | Laget fra logoen | Krembakgrunn, illustrasjonen sentrert. |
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

1. Bytt domenet i `index.html`, `personvern.html`, `sitemap.xml` og `robots.txt`.
2. Bekreft meny, priser og åpningstider; menyen med priser og allergener er implementert,
   men gjøres endelig. Matbildene er på plass for alle 18 rettene.
3. Bestem om bestillingen skal gå på e-post eller via et ekte bestillingssystem.
4. Oppdater vurderingstallene eller fjern dem hvis de ikke skal vedlikeholdes.
5. Test på iPhone/Safari, med tastatur og med skjermleser.
6. Vurder personvernvennlig statistikk (f.eks. Plausible) hvis det er ønskelig —
   det krever en oppdatering av `personvern.html`.

## Deploy

Statisk hosting er nok (Vercel, Netlify, GitHub Pages). Repositoriet har ingen
`vercel.json`, CI eller byggesteg: pek verten mot denne mappen og la den servere
`index.html`.
# sj-bua
