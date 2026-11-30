# System architecture (as released on 29–30 November 2026)

The diagram is generated from the project's architecture record (04_ARCHITECTURE.json in the private presentation package). It shows components and data paths; it is not a claim that every archived dataset is served publicly.

```mermaid
flowchart LR
  subgraph backend[backend]
    api["Local regional API"]
    android["Android companion"]
  end
  subgraph build[build]
    repo["Private GitHub"]
    ci["CI"]
    workersbuild["Workers Builds"]
    qa["Evidence and review"]
  end
  subgraph client[client]
    visitor["Public visitor"]
    globe["FireHarmonicsWorld"]
    earth2d["Earth2D"]
    earth3d["Earth3D"]
    adapter["Atlas layer adapter"]
    ui["Shared UI"]
  end
  subgraph data[data]
    gateway["Resource gateway"]
    kaggle["Kaggle workers"]
    packet["Packet.ai"]
    drive["Private Drive vault"]
  end
  subgraph edge[edge]
    edge["Public Cloudflare Worker"]
    stage["Protected staging Worker"]
    sessions["Preview sessions"]
    catalog["Admission catalog"]
  end
  subgraph sources[sources]
    ofm["OpenFreeMap"]
    planet["Protomaps planet"]
    overture["Overture Maps"]
    mapterhorn["Mapterhorn"]
    national["National 3D/DEM sources"]
    geoid["EGM2008"]
  end
  visitor -->|HTTPS| edge
  edge -->|assets and app| globe
  edge -->|opaque preview session state| sessions
  globe -->|centre/scale handover| earth2d
  globe -->|independent camera handover| earth3d
  earth2d -->|style/schema| adapter
  earth2d -->|live MVT| ofm
  earth2d -->|optional range mirror (not hosted)| planet
  earth2d -->|approved visual relief only| mapterhorn
  earth3d -->|fail-closed admission| catalog
  earth3d -->|local QA conversion| geoid
  catalog -->|private local candidate only| api
  android -->|consented local protocol| api
  ui -->|theme and accessibility| globe
  repo -->|branch push| ci
  ci -->|test evidence| qa
  repo -->|pinned trigger| workersbuild
  workersbuild -->|protected exact build| stage
  qa -->|producer acceptance; independent verdict pending| workersbuild
  workersbuild -->|guarded public promotion| edge
  gateway -->|isolated workload| kaggle
  gateway -->|budget-controlled optional lease| packet
  kaggle -->|resumable exact-size upload| drive
  planet -->|pinned range download| kaggle
  overture -->|release objects| kaggle
  mapterhorn -->|pinned source| kaggle
  national -->|licensed bulk archive| kaggle
  drive -->|metadata/checksum/restore| qa
  qa -->|receipts only| repo
```

| Component | Layer | Technology | Role |
|---|---|---|---|
| Public visitor | client | browser | No-login synthetic demo |
| FireHarmonicsWorld | client | React/Three.js/R3F | One shared far-globe kernel, pinned original, credits |
| Earth2D | client | MapLibre GL/PMTiles | Independent camera, handoff, public streets |
| Earth3D | client | Cesium/WebGL | Independent camera, near view, catalog checks |
| Atlas layer adapter | client | @blackstar/atlas-layers | Normalize source layers/styles |
| Shared UI | client | @blackstar/ui/design-tokens/atlas-geo | Reusable accessible UI/geo packages |
| Public Cloudflare Worker | edge | Next.js/OpenNext/Workers Static Assets | Guarded synthetic demo |
| Protected staging Worker | edge | Basic-auth gate | Exact-build tests, not public QA assets |
| Preview sessions | edge | Durable Object SQLite | Shared session state and revocation |
| Admission catalog | edge | JSON / API gate | Production catalog empty until approved |
| Local regional API | backend | FastAPI/Python/PostgreSQL/PostGIS | Regional intelligence, device and recovery endpoints; not hosted in public demo |
| Android companion | backend | Kotlin/Gradle | Consent/eligibility gates; local/emulator tests, not public control service |
| Private GitHub | build | Git/worktrees | Contracts, code, source manifests and receipts |
| CI | build | GitHub Actions | Pinned build, lint, typecheck and tests |
| Workers Builds | build | Wrangler/OpenNext | Branch-pinned staging and guarded public deploy |
| Resource gateway | data | CLI/OAuth/API | Isolated agent auth, budget and job receipts |
| Kaggle workers | data | CPU batch jobs | Pinned source ranges and resumable uploads |
| Packet.ai | data | API/CLI/SSH | Optional paid compute; B/C archive unused |
| Private Drive vault | data | Resumable Drive API | Large archive; not public tile CDN |
| OpenFreeMap | sources | MVT XYZ | Public live vector streets |
| Protomaps planet | sources | PMTiles | Archived canonical full source; mirror not hosted |
| Overture Maps | sources | GeoParquet | Pinned enrichment data |
| Mapterhorn | sources | Terrarium PMTiles/WebP | 2D visual relief conditional; 3D admission held |
| National 3D/DEM sources | sources | 3DBAG, Copernicus, PLATEAU, swisstopo | Local/archive; source-specific permissions |
| EGM2008 | sources | Geoid grid | Orthometric to approximate ellipsoidal conversion |
| Evidence and review | build | Playwright, Vitest, pytest, manifests | Environment-specific gates, independent review and rollback |

Important distinctions:
- Archived data (for example the 139.82 GB Protomaps planet copy) is stored privately and is not served by the public demo. Public street maps come from OpenFreeMap.
- The public Earth3D catalogue admits no terrain or building products (fail-closed); 3D buildings shown near the ground are extruded from street-map data, with estimated heights.
- The public site is a synthetic demo. It does not track real devices.
