# BLACKSTAR ATLAS — Tutor evidence dossier
Prepared 30 November 2026 | Independent AI-assisted engineering project | Evidence, not an assessed reflection.

## A. Activity and dates
This project explored a consent-based device-recovery interface and a global map experience. The student directed AI-assisted development, specified requirements, coordinated specialised agents, evaluated outputs and authorised deployment. AI agents implemented and tested most code. This dossier does not claim personal authorship of their code.
Week 9 (16–20 November): multi-agent routing discussions began around 18 November; the earlier media project is separate from Atlas. Do not assume Atlas implementation took place throughout Week 9.
22 November (weekend): documented website-first Device Recovery pivot.
Week 10 (23–27 November): integrated demo, design iteration, V3/V4/V5, ML evaluation, OMEGA local release, TITAN resource and data planning.
28–29 November (weekend): prepared-source strategy, cloud archival, final staging and public Atlas deployment.
30 November (Week 11): private interactive presentation created and opened successfully by the student, according to the student's confirmation. Later the same day the Atlas map engine was integrated into the Locate page (/app/map) and released; see section G. These are outcomes after Weeks 9 and 10, not work carried out in those weeks.

## B. Demonstrable output
Public demo: https://blackstar-atlas-preview.opirverdi.workers.dev/global-atlas
Release record dated 2026-11-29T19:12:40Z. Recorded source revision d16bcba7276d7332b945e7690b4a420550fd9f07. Producer browser acceptance, not a fresh independent test by this dossier's author.
Public route changed from 404 to 200. The demo shows the original FireHarmonics globe, a street-level Earth2D transition and an Earth3D near-view/return. No terrain/buildings were admitted to the public Earth3D catalog. This is a synthetic demo, not a real device tracking service. The private planet archive is not publicly served.
Presentation: a unified 12-chapter Three.js/GSAP artifact, with explanatory 3D scenes and presenter controls. Its private link is not tutor-accessible until a separately reviewed share/export is made. Do not claim it is publicly available yet.

## C. Evidence records and what they demonstrate
E01 — Engineering design and modularity: six roles, shared contracts, isolated Git worktrees, A/B/C/D/E/F handoffs. Evidence: timeline and architecture extracts in evidence.json; source PCP 03_TIMELINE.json, 04_ARCHITECTURE.json and 07_TEAM.json. Student specified coordination; agents implemented code.
E02 — Experimental judgement: 540 completed V5 research trials; all ten learned/hybrid candidates rejected. Adaptive+ offline results did not meet browser deployment gates; median calibration increased by approximately 1.07 seconds. Existing Adaptive stayed default. Evidence: PCP metrics and OMEGA ML_FINAL_DISPOSITION.md. This is an agent experiment the student reviewed, not a student-written ML model.
E03 — Debugging and reliability: two concurrent map extraction runners shared a fixed temporary directory, resulting in missing paths. F reproduced the race and introduced isolated staging, locks and atomic receipts. OMEGA also corrected 41 shared-edge terrain failures. Evidence: OMEGA GLOBAL_2D_COMPLETION_REPORT.md and V3_INTEGRATION_REPORT.md. Credit agent F for investigation and implementation.
E04 — Data engineering: 38 canonical Protomaps parts totalling 139,816,078,848 bytes; coverage complete, no gaps/overlaps and all recorded SHA-256 checks matched. B archived 11 cell tars and 2,389 members. Recorded B/C archive subtotal 317.25 GB, not globally deduplicated unique data. Evidence: allowlisted B/C receipt fields and metrics in evidence.json. Private files are deliberately not shared.
E05 — Verification and deployment: release producer reported 0° centre offset and <=0.004% instantaneous handoff scale error on staging; 147/147 web unit tests in earlier CI candidate. Public desktop/mobile browser checks passed in the release record. Independent E verdict was pending. See release acceptance extract and QA records in evidence.json. Do not conflate local, CI, staging and public.
E06 — Responsible engineering: use of source-specific legal admission; no fabricated missing ground; protected staging separate from public demo; scoped credentials and privacy-preserving archives. 40,510 local QA dynamic building instances in three cities are not public coverage or surveyed heights. Evidence: C final receipt and public release limitations.
E07 — Communication: the student requested and reviewed an interactive presentation as a way to explain an otherwise complex project. Presentation illustrations must remain distinct from real website captures. Add shareable presentation link and two or three student-provided screenshots after verification.

## D. Suggested reflection prompts (student answers required)
What did you actually decide or do? What did you believe before the incident? Which observation challenged that belief? Which alternative explanation or trade-off did you consider? What did you learn about your own practice? What will you do differently next time? Distinguish human collaboration from agent coordination; do not claim AI agents are classmates.

## E. Course references and scope
Official course: https://opencourse.inf.ed.ac.uk/inf1-crisp
Weekly blogs: https://opencourse.inf.ed.ac.uk/inf1-crisp/blogs
Assessment: https://opencourse.inf.ed.ac.uk/inf1-crisp/assessment
Post-strike FAQ: https://opencourse.inf.ed.ac.uk/inf1-crisp/faq
Schedule: https://opencourse.inf.ed.ac.uk/inf1-crisp/schedule
Blog evidence should describe a relevant activity early, be posted before submission and be visible to EASE users. The post-strike FAQ says one blog per reflective question, with reuse across questions possible. LO reflections are separate from this evidence pack. Confirm the current Learn AI instructions; the student reports seminar permission but its precise assessment-writing scope is not verified here. Acknowledge AI assistance and personally verify all reflection statements.

## F. Evidence provenance and sharing
Sanitised extracts of private engineering records; not a complete source-code export. The original repository remains private. Exact source records and commit locators are in evidence.json; they point to the private repository and are listed for provenance only. The tutor-facing copy must not contain account emails, credentials, private archive links, personal feedback, or unrestricted source history. Source rights must be respected before any public code or media export. The public demo can be used immediately; the new evidence repository and Drive sharing must be verified without owner login before submission. Screenshots and public presentation are pending.

## G. Later outcome: Atlas in the Locate page (30 November 2026, Week 11)
On 30 November the Global Atlas map engine (FireHarmonics globe, Earth2D street hand-over, Earth3D near view) replaced the map renderer inside the existing Locate page, https://blackstar-atlas-preview.opirverdi.workers.dev/app/map (demo sign-in, synthetic data). The page layout, device selector, report panel and controls were kept; the device marker, its accuracy radius and Recenter were connected to the new engine.
- Scope: synthetic DEMO reports only. Real device reports would keep the earlier map, because the worldwide street tiles come from a third-party host (OpenFreeMap) that was not privacy-reviewed for real locations. Street tiles load only after the user zooms in.
- Verification: the releasing agent's live browser test passed 9 of 9 checks on desktop and mobile (marker and radius, Recenter, Earth2D hand-over, Earth3D mode, device switching, no third-party request on opening, /global-atlas still served, no page errors). Producer testing, not an independent review.
- Process note: the owner waived the protected-staging acceptance step for this release; it was replaced by the live checks above with a rollback version recorded.
- Record: evidence/APP_MAP_RELEASE_2026-11-30.json (deployed revision c4eb710; record commit 58dadca in the private repository).
