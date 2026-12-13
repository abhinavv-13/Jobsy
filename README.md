<div align="center">

<img src="./dashboard/src/assets/jobsy-logo.jpg" width="88" height="88" alt="Jobsy Mascot" />

# Jobsy

**Real-Time Job Extraction Workbench for LinkedIn and Indeed**

Convert structured search filters into platform-accurate search URLs, drive Puppeteer browser extraction over Server-Sent Events (SSE), monitor proxy rotations and block signals in real time, and export clean job datasets to CSV or JSON.

![Node.js](https://img.shields.io/badge/node-20%2B-339933)
![Express](https://img.shields.io/badge/backend-Express-000000)
![React](https://img.shields.io/badge/frontend-React_19-61DAFB)
![Vite](https://img.shields.io/badge/build-Vite_6-646CFF)
![Puppeteer](https://img.shields.io/badge/automation-Puppeteer_24-40B5A4)
![License](https://img.shields.io/badge/license-MIT-blue)

[Overview](#overview) · [Architecture](#architecture) · [Filter Mapping](#filter-to-query-parameter-matrix) · [Workbench UI](#workbench-interface) · [Getting Started](#getting-started) · [API & SSE](#api-and-sse-reference) · [CLI Tools](#cli-scripts-and-diagnostics)

</div>

---

## Overview

Collecting structured job listings across multiple boards typically means hand-crafting encoded query strings, scrolling infinite result feeds, handling pagination offsets, and inspecting raw HTML or logs when a board blocks automated requests.

**Jobsy** unifies filter synthesis, Puppeteer execution, block diagnostics, NodeMaven proxy rotation, offline run replay, and CSV/JSON export behind a single Express + React workspace:

* **Dual-Platform URL Synthesis**: Compiles unified filters (`keywords`, shared or per-platform `location`, time window, sort order) and platform-specific facets (`f_WT`, `f_E`, `fromage`, `explvl`, `jt`, `sc`) into exact LinkedIn and Indeed search URLs without double-encoding query attributes.
* **Live SSE Execution Pipeline**: Streams extracted listings, running totals, Puppeteer viewport screenshots, egress IP checks, and timestamped log entries to the UI as pages are scraped (`1–1000` target jobs per site).
* **Pagination & Plateau Detection**: Combines container scrolling with automatic page-offset navigation (`start=25, 50, ...` on LinkedIn and `start=10, 20, ...` on Indeed), halting cleanly when a board plateaus or hits an anti-bot gate.
* **NodeMaven Residential Proxy Integration**: Resolves credentials automatically from `NODEMAVEN_API_KEY` (`/api/v2/base/users/me`) or manual proxy credentials, derives country codes from search locations, rotates sticky `-sid-` sessions per site, and verifies egress IPs before scraping.
* **Automatic Indeed Local Fallback**: When Proxy mode receives `HTTP 403` from Indeed, the orchestrator automatically retries Indeed directly on the local connection while preserving telemetry for both attempts.
* **Progressive Research Mode**: Displays clean plain-language platform labels by default and toggles inline URL query parameter hints (`f_TPR`, `f_WT`, `sortBy`, `fromage`, `sc`) plus multi-line run diagnosis on demand.

---

## Architecture

```mermaid
flowchart LR
    UI["Jobsy React Workbench<br/>Filters · Mode · Research Toggle"] --> URL["/api/build-urls<br/>Filter -> Query Mapper"]
    UI --> SSE["/api/extract/stream<br/>Express SSE Orchestrator"]
    SSE --> PRX{Network Mode}
    PRX -->|Local System| BR["Puppeteer Chromium<br/>Webdriver Mask & UA"]
    PRX -->|Proxy Mode| NM["NodeMaven Session Manager<br/>Country Geo · Sticky SID · IP Check"]
    NM --> BR
    BR --> COL["Site Collector<br/>Scroll & Offset Paginator"]
    COL --> BLK["Block Detector<br/>HTTP 403/429 · Authwall · CAPTCHA"]
    COL --> EXT["DOM Job Extractor<br/>LinkedIn & Indeed Selectors"]
    BLK --> STR["Live SSE Events + History Store"]
    EXT --> STR
    STR --> OUT["Cards / Sortable Table · Snapshots · CSV / JSON Export"]
```

### Under the hood

1. **Filter Parsing & URL Generation**: `parseExtractFilters()` validates target quantities (`1–1000`), resolves custom hour windows (`1–720h`) into LinkedIn `r<seconds>` (`f_TPR`) and Indeed day counts (`fromage`), and passes single-encoded attributes (`0kf:attr(DSQF7);`) via `URLSearchParams`.
2. **Proxy & Geo Session Rotation**: When **Proxy** mode is enabled, `resolveNodeMavenCredentials()` fetches base proxy credentials via `x-api-key` (cached for 5 minutes) and `createProxySessionManager()` constructs per-site usernames (`-country-XX-sid-<id>-filter-medium`) routed through `gate.nodemaven.com:8080`.
3. **Egress IP Telemetry**: Before opening the job board, Puppeteer checks `ipinfo.io/json` through the active tunnel and emits latency, resolved egress IP, city, region, country, and ASN org.
4. **Extraction, Scrolling & Deduplication**: Each loop extracts card DOM metadata (`{ id, site, title, company, location, url, collectedAt }`), deduplicates by normalized URL or `title|company`, scrolls the results pane, and paginates offsets when stagnant rounds reach threshold (`maxPaginateWithoutGrowth = 6`).
5. **Run Persistence & Diagnostics**: Every completed, partial, blocked, plateaued, cancelled, or errored run writes its complete payload (`filters`, `urls`, `siteResults`, `summary`, `proxyReport`, `activityLog`, `jobs`) to `output/history/<runId>.json` for reload inside the dashboard.

---

## Workbench Interface

* **Top Application Header**: Houses the Jobsy emblem, `LinkedIn | Indeed | Both` platform segmented toggle, `Local system | Proxy` network mode switch (with live credential status indicator), `Research mode` toggle, `History` jump badge, `Activity` log jump badge with warning/error counters, and `Export` (`CSV` / `JSON`) menu.
* **Collapsible Search & Filter Rail**: Fixed desktop rail / `Escape`-dismissible mobile & tablet drawer (`#sidebar-filters`) containing keyword input, keyboard-accessible `SearchableSelect` location combobox (grouped across Remote, Countries, US, India, and Europe presets), separate per-platform location toggle, posted-within pills, sort toggle, platform-specific facets, raw URL editor, run settings (`1–1000` slider + numeric input + headless switch), saved Extraction History list, and live Generated URL preview.
* **Overview & KPI Strip**: Real-time progress bar paired with tabular monospace metrics (`Extracted`, `LinkedIn`, `Indeed`, `Visible`, `Elapsed · Mode`) and one-line run diagnosis banners on completion or block.
* **Results Workspace**: Sticky client-side search filter bar with dismissible search chip, `Cards | Table` view switcher, sortable accessible table headers (`aria-sort` + screen-reader live announcements), external job links, and live Puppeteer viewport snapshots.
* **NodeMaven Telemetry & Activity Panel**: Expandable per-rotation proxy breakdown (masked session user, gateway, egress IP/org, IP-check latency) and filterable monospace Activity feed (`All | Info | Warn | Error` + Copy & Clear).

---

## Filter-to-Query Parameter Matrix

When **Research mode** is enabled in the top bar, Jobsy displays how structured UI controls compile down to native URL parameters:

| Workbench Control | Options / Range | LinkedIn Parameter | Indeed Parameter |
|---|---|---|---|
| **Keywords** | Free-text query | `keywords=<query>` | `q=<query>` |
| **Location** | Preset or custom location *(shared or per-platform)* | `location=<loc>` | `l=<loc>` |
| **Posted within** | `any`, `1h`, `24h`, `3d`, `7d`, `14d`, `30d`, `custom` (`1–720h`) | `f_TPR=r<seconds>` | `fromage=<days>` *(1–14)* |
| **Sort order** | `Newest` (`date`) / `Relevance` (`relevance`) | `sortBy=DD` *(for Newest)* | `sort=date` *(for Newest)* |
| **Work type** | `any`, `remote`, `hybrid`, `onsite` *(per-platform)* | `f_WT=1` (on-site), `2` (remote), `3` (hybrid) | `sc=0kf:attr(DSQF7);` (remote), `0kf:attr(PAXZC);` (hybrid) |
| **Experience level** | LinkedIn: `intern`..`executive` · Indeed: `entry`, `mid`, `senior` | `f_E=1..6` | `explvl=entry_level`, `mid_level`, `senior_level` |
| **Job type** | `fulltime`, `parttime`, `contract`, `internship`, `temporary` | — | `jt=<type>` |

---

## Output Schema

### Extracted Job Record (`jobs[]`)

Every listing emitted over SSE, saved to `output/history/<runId>.json`, or exported via `.json` / `.csv` uses a normalized record shape:

```json
{
  "id": 1,
  "site": "linkedin",
  "title": "Software Engineer",
  "company": "Example Corp",
  "location": "San Francisco, CA",
  "url": "https://www.linkedin.com/jobs/view/1234567890",
  "collectedAt": "2026-12-13T13:00:46.862Z"
}
```

### Run History Payload (`output/history/<runId>.json`)

Each saved extraction stores `id`, `startedAt`, `finishedAt`, `sites`, `quantity`, `filters`, `urls`, `headless`, `status` (`completed`, `partial`, `plateau`, `blocked`, `empty`, `cancelled`, `error`), `siteResults`, `summary`, `proxyMode`, `proxyReport`, `activityLog`, and `jobs`.

---

## Getting Started

### Prerequisites

* **Node.js `20+`** and `npm` (Puppeteer downloads compatible Chromium during `npm install`).

### Installation

```bash
git clone https://github.com/abhinavv-13/Jobsy.git
cd Jobsy
npm install
```

### Running the Application

* **Production build + API server (`http://localhost:3847`):**

```bash
npm start
```

* **Development mode (Express API `:3847` + Vite HMR UI `:5173`):**

```bash
npm run dev
```

* **Build dashboard bundle only:**

```bash
npm run build:dashboard
```

### Environment Variables (`.env`)

Copy `.env.example` to `.env` when configuring NodeMaven proxy routing, custom ports, or CLI scraper behavior:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3847` | Express HTTP + SSE server port |
| `HOST` | `127.0.0.1` *(or `0.0.0.0` in `production`)* | Server bind host interface |
| `NODE_ENV` | — | Set `production` to trust proxy headers & bind `0.0.0.0` |
| `NODEMAVEN_API_KEY` | — | NodeMaven REST API key (`x-api-key`) used to fetch proxy credentials automatically |
| `NODEMAVEN_PROXY_USER` / `PASSWORD` | — | Optional manual Proxy Setup credentials (skips `/users/me` API call) |
| `NODEMAVEN_PROXY_HOST` / `PORT` / `PROTOCOL` | `gate.nodemaven.com` / `8080` / `http` | Override NodeMaven proxy gateway settings |
| `NODEMAVEN_PROXY_FILTER` | `medium` | NodeMaven IP quality filter appended as `-filter-<value>` |
| `NODEMAVEN_PROXY_COUNTRY` | *derived from location* | Fallback 2-letter ISO country target (`us`, `in`, `gb`, `de`, etc.) |
| `NODEMAVEN_ROTATE_PER_SITE` | `true` | Toggle per-site session rotation |
| `HEADLESS` | `true` | Default Chromium mode for CLI test runner (`src/run-tests.js`) |
| `REQUEST_DELAY_MS` | `5000` | Delay in ms between requests in CLI test runner |
| `MAX_JOBS_FROM_SEARCH` | `5` | Max sample jobs per test URL in `npm test` |

---

## API and SSE Reference

### HTTP Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/config` | Returns default URLs from `test-urls.json`, filter preset lists, UI defaults, and public proxy configuration. |
| `GET` | `/api/proxy/status` | Returns NodeMaven configuration status, auth mode, gateway host/port, and docs links without exposing secrets. |
| `GET` | `/api/build-urls` | Builds encoded `linkedin` and `indeed` search URLs from query filter params. |
| `GET` | `/api/extract/stream` | Opens an `EventSource` SSE stream executing the extraction run. Returns `409` if another run is active. |
| `POST` | `/api/extract/cancel` | Sends an abort signal to stop the active extraction gracefully. |
| `POST` | `/api/extract/reset` | Force-clears `activeRun` if a previous stream disconnected mid-execution. |
| `GET` | `/api/status` | Reports active lock state (`running`, `runId`, `startedAt`). |
| `GET` | `/api/history` | Lists metadata for all saved runs sorted newest first. |
| `GET` | `/api/history/:id` | Returns the complete run JSON for history replay in the workbench. |

### Live SSE Event Stream (`/api/extract/stream`)

| Event Name | Payload Purpose |
|---|---|
| `run-start` | Initialized run ID, target sites, resolved URLs, and proxy config report |
| `site-start` | Signals navigation start for `linkedin` or `indeed` |
| `proxy-rotation` / `proxy-ip` / `proxy-rotation-complete` | Emits sticky session metadata, `ipinfo.io` egress verification, and final per-site rotation outcome |
| `status` | Phase telemetry (`init`, `proxy-check`, `proxy-ready`, `navigate`, `loaded`, `scroll`, `paginate`, `indeed-page`) |
| `screenshot` | Relative path to captured Puppeteer search page snapshot (`/api/screenshots/*.jpg`) |
| `progress` | Streams each newly extracted & deduplicated job record (`current`, `total`, `job`) |
| `block` / `plateau` | Reports early stop reasons (`http_403`, `http_429`, `loginWall`, `captcha`, `rateLimit`, or pagination exhaustion) |
| `site-complete` | Per-site final count, block details, and whether Indeed fell back to local IP |
| `run-complete` / `history-saved` | Final status (`completed`, `partial`, `plateau`, `blocked`, `empty`, `cancelled`), summary diagnosis, and saved path |

---

## CLI Scripts and Diagnostics

In addition to the web workbench, the repository ships standalone scripts under `scripts/` and `src/run-tests.js`:

| Command | Purpose |
|---|---|
| `npm test` | Runs research smoke tests across both LinkedIn and Indeed seed URLs (`test-urls.json`) and writes `output/results-*.json`. |
| `npm run test:linkedin` | Runs CLI verification specifically for LinkedIn URLs (`--site linkedin`). |
| `npm run test:indeed` | Runs CLI verification specifically for Indeed URLs (`--site indeed`). |
| `node scripts/test-nodemaven-api.js` | Tests NodeMaven REST API authentication (`x-api-key`) without printing raw secrets. |
| `node scripts/test-proxy.js` | Resolves NodeMaven proxy credentials and launches headless Chromium via tunnel to verify egress IP via `ipinfo.io/json`. |
| `node scripts/run-extract-cli.js` | Executes a headless multi-site CLI extraction without launching the UI dashboard. |
| `node scripts/diagnose-indeed.js` | Diagnostic utility testing Indeed URL variants, local vs. proxy routing, and proxy quality filters. |
| `node scripts/backfill-history-summaries.js` | Backfills missing `summary` objects into older `output/history/*.json` files. |

---

## Block Detection and Troubleshooting

Jobsy detects anti-bot gates before reporting silent failures via [`src/detect-block.js`](./src/detect-block.js):

* **HTTP Status Gates**: Flags `HTTP 403` (`http_403`) and `HTTP 429` (`http_429`) immediately on navigation.
* **DOM Signal Checks**: Scans for `/login`, `authwall`, `uas/login`, `Sign in` / `Join LinkedIn` (`loginWall`), CAPTCHA iframes/selectors (`captcha`), rate-limit messages (`rateLimit`), and missing main containers (`emptyResults`).

| Symptom | Likely Cause | Recommended Action |
|---|---|---|
| `Blocked on indeed: http_403` | Indeed uses Cloudflare bot protection that blocks headless/datacenter requests. | Configure clean **NodeMaven** residential proxies (`NODEMAVEN_API_KEY`) in `.env`, or extract **LinkedIn** only. |
| `Blocked on linkedin: captcha` or `HTTP 999` | Too many unauthenticated requests from one IP triggered LinkedIn's rate limit or authwall. | Wait for IP cooldown or refresh connection, keep batch targets smaller (`10–25`), or use residential proxy rotation. |
| Proxy badge reports credentials missing | `.env` is missing `NODEMAVEN_API_KEY` (or proxy user/password) or API wasn't restarted after editing `.env`. | Update `.env` and restart `node server/index.js`. |
| `Server busy` blocks new extractions | A prior SSE connection dropped while a run was active. | Click **Reset lock** in the sidebar footer or send `POST /api/extract/reset`. |
| Port `3847` already in use | Another process is already listening on port `3847`. | Change `PORT` in `.env` (e.g., `PORT=3850`) or stop the existing process. |

---

## Project Structure

```text
Jobsy/
├── server/
│   └── index.js                     # Express server, SSE orchestrator, history & static routes
├── src/
│   ├── scrapers/
│   │   ├── indeed.js                # CLI Indeed diagnostic scraper
│   │   └── linkedin.js              # CLI LinkedIn diagnostic scraper
│   ├── browser.js                   # Puppeteer launch, headers & webdriver masking
│   ├── collect-jobs.js              # Search loop, scroll/offset pagination & snapshots
│   ├── config.js                    # CLI config & test-urls.json loader
│   ├── detect-block.js              # Authwall, CAPTCHA & HTTP block detector
│   ├── extractors.js                # LinkedIn & Indeed DOM job card extractors
│   ├── history-store.js             # JSON run persistence under output/history/
│   ├── nodemaven-proxy.js           # NodeMaven API auth, location geo-mapping & egress check
│   ├── run-summary.js               # Run outcome & diagnostic summary builder
│   ├── run-tests.js                 # CLI test runner entrypoint
│   └── search-url-builder.js        # Structured filters -> encoded LinkedIn/Indeed URLs
├── dashboard/
│   ├── src/
│   │   ├── assets/jobsy-logo.jpg    # Jobsy mascot asset
│   │   ├── components/
│   │   │   ├── Icons.jsx            # Line icon components
│   │   │   ├── ProxyPanel.jsx       # NodeMaven proxy telemetry & rotation panel
│   │   │   └── SearchableSelect.jsx # Accessible searchable location combobox
│   │   ├── lib/
│   │   │   ├── filters.js           # Filter option definitions & URL builder client
│   │   │   └── locations.js         # Grouped global/remote/city presets
│   │   ├── styles/tokens.css        # Surface, typography, border & status tokens
│   │   ├── App.jsx                  # Main React workbench, SSE handler & export logic
│   │   ├── index.css                # Component, responsive (`>= 320px`) & hover styles
│   │   └── main.jsx                 # React entrypoint
│   ├── index.html                   # Document metadata, fonts & favicon
│   └── vite.config.js               # Vite build & `/api` dev proxy
├── scripts/                         # Standalone CLI extract, proxy & diagnostic tools
├── output/                          # Saved history runs & browser snapshots (gitignored)
├── .env.example                     # Sample NodeMaven & server environment variables
├── .gitignore
├── LICENSE
├── package.json
├── test-urls.json                   # Default seed search URLs
└── README.md
```

---

## Author

**Abhinav** ([@abhinavv-13](https://github.com/abhinavv-13))

## License

MIT. See [LICENSE](LICENSE).
