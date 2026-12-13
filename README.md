# HHIP — Health Insurance Integration Platform (demo)

A working front-end demo of a platform that connects hospitals, a health coverage
authority and a ministry of health: beneficiary registry, eligibility checks,
pre-authorisation, claims and adjudication, settlements, fraud signals, ministry
reporting and an audit trail.

Every institution, patient and record in it is fictional. It is a demonstration
slice of a documented system, not a product.

## Stack

Plain HTML, CSS and JavaScript. No build step, no framework, no dependencies, no
network calls. Open `index.html` through any static server.

## Run it locally

    python3 -m http.server 8080

Then open http://localhost:8080/

(Opening `index.html` straight from the filesystem also works in most browsers,
but local storage is scoped per origin, so a server is the reliable way.)

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Hospital | hospital@demo.hhip.eg | demo1234 |
| Insurer | insurer@demo.hhip.eg | demo1234 |
| Ministry | ministry@demo.hhip.eg | demo1234 |

These are hard-coded demo credentials, deliberately visible on the sign-in screen.
There is no real authentication: anyone who can open the page can pick any role.

## Where the data lives

In the browser's local storage, seeded deterministically on first open. There is no
server and no database, so the demo is per device: two devices each start from the
same seeded records and then drift. The footer has "Reset demo data".

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page shell, app chrome, script order |
| `app.css` | Design system and phone-first layout |
| `app.js` | Hash router, session, tab bar, event plumbing |
| `i18n.js` | Every interface string in one place, with a locale switch stub |
| `seed.js` | Reference data (packages, tariff, providers, beneficiaries) and the demo dataset generator |
| `rules.js` | Coverage rules, claim validation, adjudication, fraud signals |
| `store.js` | State, persistence, mutations, audit log, dashboard numbers |
| `ui.js` | Formatting, cards, tables, pills, charts, sheet, toast |
| `screens-auth.js` | Sign-in |
| `screens-hospital.js` | Provider side: home, eligibility, pre-authorisation, claims, payments |
| `screens-insurer.js` | Insurer side, plus the shared registry and audit views |
| `screens-ministry.js` | Ministry dashboard and provider table |

The seeded history is produced by the same rules module that decides a live claim,
so the ministry numbers reconcile with the individual claims behind them.

## What is not built

No real authentication or permissions, no server or shared database, no HL7/FHIR
interfaces, no medical coding or DRG grouping, no document uploads, no contract or
tariff administration, no finance ledger, no notifications, no exports, no
pagination. Coverage rules and tariffs are simplified demo values, not a real
benefit package. The interface is English only.

The app says this itself: footer link "What this demo does not do".

## Provenance

Built to match a BRD, FRD and SRS written for the same system: business rules and
objectives in the BRD, functional requirements FR-001..FR-100 in the FRD, and the
technical specification in the SRS.
