# Sjøbua-kortet — Apple Wallet og Google Wallet

Lojalitetskortet er en del av nettstedet, men krever en liten backend fordi
passene skal kunne oppdateres etter at de er lagt i lommeboken. Koden ligger i
`api/` og `lib/`, og nettsiden bruker `js/wallet.js`.

Uten konfigurasjon er alt trygt avslått: `/api/wallet/status` svarer at
lagring/Apple/Google ikke er satt opp, «Legg i Apple Wallet»-knappen skjules, og
påmeldingsskjemaet sier fra at kortet ikke er aktivert. Nettsiden fungerer som
før.

## Hva kortet gjør

- **Påmelding** med fornavn, etternavn og e-post → medlemsnummer `SJB-XXXXXX`
  og 100 velkomstpoeng.
- **Poeng** i kassen: 1 poeng per 10 kr. 500 poeng = 50 kr. Nivåene Brygge (0),
  Seil (1000) og Kaptein (3000).
- **Apple Wallet**: ekte `.pkpass` med QR-kode (peker til medlemsvisningen på
  nettsiden), geofence ved Strandgata 8, og push når poeng eller sesongmeny
  endres.
- **Google Wallet**: lojalitetsobjekt via Google Wallet API. Google oppdaterer
  kortet når objektet endres — vi sender ingen egen FCM-melding.
- **Digital meny**: lenken på passet og QR-koden går til `/#kort`, der
  medlemmet ser poengene og kan åpne menyen (`/meny.html`). Menyversjonen ligger i
  passet og oppdateres med `/api/staff/menu`.

## Filer

```
api/
├── wallet/
│   ├── status.js     GET  hva som er konfigurert (ingen hemmeligheter)
│   ├── enroll.js     POST opprett medlem + wallet-lenker
│   ├── member.js     GET/DELETE medlemskort via korttoken
│   ├── pass.js       GET  last ned .pkpass (token i query)
│   ├── apple.js      Apple Wallet Web Service (registrering, oppdateringer, logg)
│   └── google/save.js  GET  redirect til pay.google.com/gp/v/save/…
├── staff/
│   ├── points.js     POST kjøp eller innløsning (x-staff-key)
│   └── menu.js       POST ny sesongmeny + push til alle (x-staff-key)
lib/
├── config.js         miljøvariabler, poengregler, geofence
├── store.js          Upstash Redis REST (eller minne i lokal utvikling)
├── members.js        medlemmer, tokens, poeng, nivåer, sletting
├── menu.js           menyversjon delt av alle pass
├── apple-pass.js     bygger/signer .pkpass, APNs-push
├── google-wallet.js  OAuth, klasse/objekt, save-JWT, PATCH
├── notify.js         varsler Apple- og Google-enheter etter endring
└── http.js           små hjelpere for Vercel-funksjonene
wallet/apple/model/   ikoner og strip-bilder til passet
scripts/
├── build-wallet-assets.py  lager passbildene fra assets/img/
└── test-wallet.mjs         integrasjonstest med selvsignerte sertifikater
```

`vercel.json` sørger for at `wallet/apple/model/**` følger med funksjonene, og
sender `/api/wallet/apple/v1/*` videre til `api/wallet/apple.js`.

## Miljøvariabler

Sett i Vercel (Project → Settings → Environment Variables). Aldri i repoet.

| Variabel | Påkrevd | Betydning |
| --- | --- | --- |
| `SITE_URL` | ja i drift | Offentlig origin, f.eks. `https://sjobualillesand.no`. Brukes i QR, pass-URL og Google-save. Må være samme adresse som `api/` kjører på. Standard er domenet over. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | ja i drift | Upstash Redis over REST. `KV_REST_API_URL` / `KV_REST_API_TOKEN` godtas også (Vercel KV-navn). |
| `STAFF_API_KEY` | ja | Lang, tilfeldig nøkkel til ansatt-endepunktene. |
| `APPLE_TEAM_ID` | for Apple | Apple Developer Team ID. |
| `APPLE_PASS_TYPE_ID` | for Apple | Pass Type ID, f.eks. `pass.com.sjobua.lillesand`. |
| `APPLE_PASS_CERT_PEM` | for Apple | Pass-sertifikatet som PEM (eller base64). |
| `APPLE_PASS_KEY_PEM` | for Apple | Privatnøkkelen som PEM (eller base64). |
| `APPLE_PASS_KEY_PASSPHRASE` | nei | Passfrase hvis nøkkelen er kryptert. |
| `APPLE_WWDR_CERT_PEM` | for Apple | Apples WWDR-sertifikat (G4) som PEM. |
| `APPLE_APNS_HOST` | nei | `api.push.apple.com` (standard) eller `api.sandbox.push.apple.com` ved utviklingssertifikat. |
| `GOOGLE_WALLET_ISSUER_ID` | for Google | Issuer ID fra Google Wallet Business Console. |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | for Google | Tjenestekontoens e-post. |
| `GOOGLE_PRIVATE_KEY` | for Google | Tjenestekontoens private nøkkel som PEM (eller base64). |
| `GOOGLE_CLASS_SUFFIX` | nei | Klasse-ID bak issuer, standard `sjobua_loyalty`. |
| `GOOGLE_CLASS_REVIEW_STATUS` | nei | `UNDER_REVIEW` (standard), `APPROVED` eller `REJECTED`. |
| `MENU_VERSION` / `MENU_LABEL` | nei | Startverdi for sesongmenyen, standard `2026-12` / `Desember 2026`. |
| `ALLOW_MEMORY_STORE` | nei | `1` gir midlertidig minnelager. Kun for lokal utvikling; på Vercel er det av som standard. |

PEM kan limes inn direkte med linjeskift, eller som base64 av hele filen. Begge
deler leses likt.

## Sette opp Apple Wallet

1. I Apple Developer → **Identifiers** → **Pass Type IDs**: opprett
   `pass.com.sjobua.lillesand` og last ned sertifikatet (`.cer`).
2. Konverter til PEM:

   ```sh
   openssl x509 -inform DER -in pass.cer -out pass.pem
   openssl pkcs12 -in pass.p12 -nocerts -nodes -out pass-key.pem   # hvis du har .p12
   ```

3. Last ned **WWDR G4** fra Apples PKI og konverter til PEM:

   ```sh
   openssl x509 -inform DER -in AppleWWDRCAG4.cer -out wwdr.pem
   ```

4. Legg `pass.pem`, `pass-key.pem` og `wwdr.pem` inn i miljøvariablene over.
   `APPLE_TEAM_ID` står i Apple Developer → Membership.

Passet peker til `${SITE_URL}/api/wallet/apple`. Apple krever HTTPS uten port,
så `SITE_URL` må være den faktiske produksjonsadressen.

**Push:** når poeng eller meny endres, sender `lib/apple-pass.js` et tomt
`{}`-varsel til hver registrerte enhet over APNs HTTP/2 med
`apns-topic: <passTypeId>`, `apns-push-type: background` og
`apns-priority: 5`. Apple henter deretter passet på nytt fra
`/v1/passes/{passTypeId}/{serial}`.

**Geofence:** `locations` i passet har `maxDistance: 250` (Apple ignorerer
`maxDistance` på toppnivå). Når telefonen er nær Strandgata 8, kan kortet vises
på låseskjermen med teksten «Du er ved Sjøbua. Menyen og poengene ligger i
kortet.»

## Sette opp Google Wallet

1. Søk om tilgang i Google Wallet Business Console og opprett en **issuer**.
   Noter issuer ID.
2. Opprett en tjenestekonto i Google Cloud, aktiver Google Wallet API, og gi
   tjenestekontoen tilgang i Business Console. Last ned JSON-nøkkelen.
3. Sett `GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL` og
   `GOOGLE_PRIVATE_KEY` (feltet `private_key` fra JSON-filen).
4. Klassen `{issuerId}.sjobua_loyalty` opprettes automatisk ved første
   påmelding. Google kan kreve godkjenning før kortet vises for ekte brukere;
   `reviewStatus` styres med `GOOGLE_CLASS_REVIEW_STATUS`.

Google henter oppdateringer selv når objektet endres. Vi bruker `PATCH` på
`loyaltyObject` og trenger derfor **ingen** FCM-oppsett eller
tjenestekonto-nøkkel for meldinger.

## Sette opp lagring

Upstash Redis (gratisnivået holder lenge):

1. Opprett en Redis-database i Upstash.
2. Kopier REST URL og token til `UPSTASH_REDIS_REST_URL` og
   `UPSTASH_REDIS_REST_TOKEN`.

Uten lagring nekter påmeldingen å kjøre på Vercel. Det er med vilje: et
minnelager ville mistet kortene ved hver ny funksjonsinstans. Lokalt kan du
bruke `ALLOW_MEMORY_STORE=1`, men alle data forsvinner når prosessen stopper.

## Endepunkter

| Metode | Sti | Formål |
| --- | --- | --- |
| `GET` | `/api/wallet/status` | Hva som er aktivert, poengregler og nivåer. |
| `POST` | `/api/wallet/enroll` | `{firstName,lastName,email,consent}` → medlem + wallet-lenker. |
| `GET` | `/api/wallet/member?token=…` | Poeng, nivå og wallet-lenker for eget kort. |
| `DELETE` | `/api/wallet/member?token=…` | Sletter kortet, indeksene og Google-objektet. |
| `GET` | `/api/wallet/pass?token=…` | Laster ned `.pkpass`. |
| `GET` | `/api/wallet/google/save?token=…` | Sender brukeren til Google Wallet. |
| `GET` | `/api/wallet/apple/v1/…` | Apples web service (devices, passes, log). |
| `POST` | `/api/staff/points` | Kjøp eller innløsning. Krever `x-staff-key`. |
| `POST` | `/api/staff/menu` | Ny menyversjon + push til alle. Krever `x-staff-key`. |

### Kasse: legge til poeng

```sh
curl -X POST "$SITE_URL/api/staff/points" \
  -H "x-staff-key: $STAFF_API_KEY" \
  -H "content-type: application/json" \
  -d '{"memberId":"SJB-ABC123","amountNok":845}'
```

Svarer med oppdatert kort og hva som ble sendt til Apple/Google. Innløsning:

```sh
curl -X POST "$SITE_URL/api/staff/points" \
  -H "x-staff-key: $STAFF_API_KEY" \
  -H "content-type: application/json" \
  -d '{"memberId":"SJB-ABC123","redeemPoints":500}'
```

### Ny sesongmeny

```sh
curl -X POST "$SITE_URL/api/staff/menu" \
  -H "x-staff-key: $STAFF_API_KEY" \
  -H "content-type: application/json" \
  -d '{"version":"2027-01","label":"Januar 2027"}'
```

Poengene og menyen ligger i passet, så kunden ser endringen uten ny app eller
nytt nettsidebesøk.

## Personvern

- Lagret per medlem: fornavn, etternavn, e-post, poeng, nivå, opprettelsesdato,
  to tokens og Apples enhets-/pushtokener. Ingen fødselsdato, adresse eller
  betalingsdata.
- Endepunktene har rate limit per IP, svarer med `Cache-Control: no-store` og
  `X-Robots-Tag: noindex`, og har ingen CORS-åpning. Ansatt-endepunktene bruker
  `x-staff-key` med tidskonstant sammenligning. `README.md`, `WALLET.md`,
  `scripts/` og `lib/` gjøres utilgjengelige fra nett via `.vercelignore` og
  rewrites i `vercel.json`; bare `/api/` er offentlig.
- Korttokenet i QR-koden og `?medlem=` er hemmeligheten som viser kortet. Det
  deles ikke med andre.
- `personvern.html` forklarer lagringen, og medlemmet kan slette kortet selv i
  `#kort`. Sletting fjerner medlemmet, tokenindeksene, enhetsregistreringene og
  Google-objektet.
- Ingen tredjeparts sporing i wallet-koden.

## Teste

```sh
npm install
npm test     # lager selvsignerte sertifikater og kjører hele flyten lokalt
npm run check
```

Testen dekker påmelding, e-postunikahet, poeng, innløsning, pass-signering
(zipp innhold og `pass.json`), Apples registrering/oppdatering, sletting og
Google-JWT-signering. APNs-kallet testes ikke mot Apple; det krever ekte
sertifikater.

Uten kontoer kan hele kortflyten prøves lokalt med minnelager:

```sh
npm run demo    # http://127.0.0.1:8000/ med API, påmelding og poeng
```

For å se nettsiden med backend lokalt via Vercel:

```sh
npx vercel dev    # krever Vercel CLI og .env med variablene over
```

Uten backend viser `#kort` en ærlig melding om at kortet ikke er aktivert ennå.

## Begrensninger

- Ekte Apple-/Google-pasninger kan ikke opprettes uten sertifikater og
  issuer-tilgang. Koden er testet med selvsignerte sertifikater.
- Google kan kreve manuell godkjenning av klassen før kortet fungerer i
  produksjon.
- `SITE_URL` må peke på der hvor `api/` faktisk kjører. Hvis nettstedet ligger
  på Vercel med denne mappen som rot, er det samme origin.
- Ingen e-postutsending: velkomst og kvittering skjer i grensesnittet.
- Ingen egen «glemt kort»-flyt. Mister man lenken, må butikken slå opp
  medlemmet på e-post.
