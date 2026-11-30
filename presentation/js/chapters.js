// The twelve chapters of the canonical story arc (01_STORY_ARC.md). Each chapter declares a camera view, a scene
// mode and an instrument panel bound to PCP data. Explanatory 3D scenes are labelled as illustrations; every image
// carries its provenance (public capture vs historical local QA vs design concept).
import { esc, statusBadge, fmtBytes, STATUS_LABEL } from './content.js';

const LIVE_URL = 'https://blackstar-atlas-preview.opirverdi.workers.dev/global-atlas';
const isNarrow = () => window.matchMedia('(max-width: 960px)').matches;
const gsap = () => window.gsap;

/** Earth framing: desktop pushes the globe right of the editorial column; phone lifts it above the sheet. */
function earthView({ dist = 4.4, lat = 20, lng = 10, shift = 1, lift = 0, split = false }) {
  if (isNarrow()) { const z = Math.min(Math.max(dist, 4.2), 7.5) * 1.75; return { x: 0, y: -0.105 * z, z, tx: 0, ty: -0.105 * z, tz: 0, lat, lng }; }
  if (split) return { x: 0, y: lift, z: dist, tx: 0, ty: lift, tz: 0, lat, lng };
  const sx = -0.235 * dist * shift; return { x: sx, y: lift, z: dist, tx: sx, ty: lift, tz: 0, lat, lng };
}
function labView({ close = false } = {}) {
  if (isNarrow()) return close ? { x: 40.3, y: 11.5, z: 25, tx: 40, ty: -3.0, tz: 0 } : { x: 40, y: 13, z: 29, tx: 40, ty: -3.4, tz: 0 };
  return close ? { x: 40.5, y: 7.0, z: 15.5, tx: 40, ty: -0.1, tz: 0 } : { x: 40, y: 8.4, z: 18.5, tx: 40, ty: -0.3, tz: 0 };
}

const fig = (m, extra = '') => m ? `<figure class="evidence ${extra}"><img src="${esc(m.src)}" alt="${esc(m.caption)}" width="${m.w}" height="${m.h}" loading="lazy" decoding="async"><figcaption><span>${esc(m.caption)}</span><span class="prov ${m.public ? 'public' : ''}">${esc(m.provenance)}</span></figcaption></figure>` : '';
const stat = (metric, override) => metric ? `<div class="stat"><span class="v">${esc(override ?? metric.display_value)}</span><span class="l">${esc(metric.label)}</span>${statusBadge(metric.status)}</div>` : '';

export function buildChapters(model, scene, ui) {
  const M = model.metrics, media = model.media;
  const C = model.chapters;

  const defs = [
    // 01 ─────────────────────────────────────────────────────────────── Vision
    {
      layout: 'split', hero: 'public_http',
      enter: async () => { scene.setMode('earth'); scene.setMarkers([]); scene.setAutoSpin(2.2); return scene.flyTo(earthView({ dist: 6.0, lat: 18, lng: 14, split: true }), ui.firstEntry ? 4.2 : 1.8); },
      module: () => `
        <h3>What a visitor can use today</h3>
        <div class="scroll" style="max-height:330px"><table class="data"><thead><tr><th>Capability</th><th>Status</th></tr></thead><tbody>
        ${model.features.map((f) => `<tr><td><strong style="color:var(--ivory-warm);font-weight:600">${esc(f.name)}</strong><br><span style="color:var(--slate-400)">${esc(f.description)}</span></td><td>${statusBadge(f.status)}</td></tr>`).join('')}
        </tbody></table></div>
        <p>The public site is a synthetic demonstration. Private device data, real remote device control and held 3D datasets are not public capabilities.</p>
        <div class="row"><a class="btn" href="${LIVE_URL}" target="_blank" rel="noopener">Open the live Atlas ↗</a><button class="btn ghost" data-act="next">Begin the story</button></div>`,
      mount: (root) => on(root, '[data-act="next"]', 'click', () => ui.next()),
    },
    // 02 ─────────────────────────────────────────────────────────────── Earth2D
    {
      layout: 'split', hero: '2d_offset', heroLabel: 'Centre offset and maximum measured scale error at the hand-over instant',
      enter: async () => {
        scene.setMarkers([]); scene.setAutoSpin(0);
        const a = ui.anchor ?? 'london'; const [la, lo] = scene.cities[a];
        await scene.flyTo({ ...earthView({ dist: 5.2, lat: la, lng: lo, split: true }) }, 1.8);
        if (ui.current !== 1) return;
        scene.setMorphAnchor(la, lo); scene.setMode('morph'); scene.morphTo(0, 0);
      },
      leave: () => { scene.setMode('earth'); },
      module: () => `
        <div class="row" style="justify-content:space-between"><h3>Hand-over, rendered live</h3><span class="illustration-tag">Explanatory reconstruction</span></div>
        <p>The sphere unrolls into Web Mercator around a fixed anchor. At the anchor the map scale is matched to the globe by R·cos φ, the same relation the Earth2D controller uses to choose the map zoom.</p>
        <div class="mono" style="color:var(--ice-300);font-size:0.85rem">z = log₂(2π · R<sub>px</sub> · cos φ / 512)</div>
        <div class="row"><button class="btn" data-act="dive">Dive to the map</button><button class="btn ghost" data-act="return">Return to globe</button><button class="btn ghost" data-act="reverse">Rapid reversal ×5</button></div>
        <label class="row" style="gap:12px;font-size:var(--fs-xs);color:var(--muted)" for="morph-t">Hand-over<input id="morph-t" type="range" min="0" max="1000" value="0" style="flex:1;accent-color:#B9E2FF"></label>
        <div class="row" role="group" aria-label="Anchor city">${['london', 'sydney', 'lagos'].map((c) => `<button class="chip" data-anchor="${c}" aria-pressed="${(ui.anchor ?? 'london') === c}">${c[0].toUpperCase() + c.slice(1)}</button>`).join('')}</div>
        <div class="grid3">${stat(M['2d_offset'])}${stat(M['2d_scale'])}${stat(M['2d_error'])}</div>
        <div class="grid3">${fig(media['pub-globe'])}${fig(media['pub-handoff'])}${fig(media['pub-mobile'])}</div>`,
      mount: (root) => {
        const range = root.querySelector('#morph-t');
        let poll = 0;
        const sync = () => { range.value = Math.round(scene.getMorph() * 1000); poll = requestAnimationFrame(sync); }; sync();
        const offs = [
          on(root, '[data-act="dive"]', 'click', () => scene.morphTo(1)),
          on(root, '[data-act="return"]', 'click', () => scene.morphTo(0)),
          on(root, '[data-act="reverse"]', 'click', () => {
            const tl = gsap().timeline();
            for (let i = 0; i < 5; i++) { tl.add(() => scene.morphTo(1, 0.55), i * 0.7); tl.add(() => scene.morphTo(0, 0.55), i * 0.7 + 0.35); }
          }),
          on(root, '#morph-t', 'input', (e) => scene.morphTo(e.target.value / 1000, 0)),
          on(root, '[data-anchor]', 'click', (e) => {
            const c = e.currentTarget.dataset.anchor; ui.anchor = c; root.querySelectorAll('[data-anchor]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.anchor === c)));
            const [la, lo] = scene.cities[c]; scene.morphTo(0, 0.4); setTimeout(() => scene.setMorphAnchor(la, lo), reducedDelay(420));
          }),
        ];
        return () => { cancelAnimationFrame(poll); offs.forEach((f) => f()); };
      },
    },
    // 03 ─────────────────────────────────────────────────────────────── Evolution
    {
      hero: 'agents', heroLabel: 'Engineering roles: five at bootstrap, six once the geospatial and ML stream joined',
      enter: async () => { scene.setMode('earth'); scene.setMarkers([]); scene.setAutoSpin(1.2); return scene.flyTo(earthView({ dist: 7.6, lat: 10, lng: -20, shift: 1.25 }), 1.8); },
      module: () => {
        const ev = model.timeline;
        return `
        <div class="row" style="justify-content:space-between"><h3>21 recorded events · 18 → 30 Nov 2026</h3><span class="mono" style="color:var(--faint);font-size:0.7rem">03_TIMELINE.json</span></div>
        <div class="scroll" style="max-height:none;overflow-x:auto;padding-bottom:6px" role="listbox" aria-label="Timeline events" id="tl-rail">
          <div style="display:flex;gap:6px;min-width:max-content">
          ${ev.map((e, i) => `<button class="chip" role="option" data-ev="${i}" aria-selected="false" aria-pressed="false" title="${esc(e.title)}"><span class="num" style="color:var(--faint)">${esc(String(i + 1).padStart(2, '0'))}</span> ${esc(e.phase)}</button>`).join('')}
          </div></div>
        <div id="ev-detail" aria-live="polite"></div>
        <div>
          <h3 style="margin-bottom:8px">Before → after</h3>
          <div id="compare" style="position:relative;aspect-ratio:1440/900;max-width:100%;overflow:hidden;border:1px solid var(--line);border-radius:4px;touch-action:none;cursor:ew-resize">
            <img src="${esc(media['pub-globe'].src)}" alt="${esc(media['pub-globe'].caption)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
            <div id="cmp-a" style="position:absolute;inset:0;clip-path:inset(0 50% 0 0)"><img src="${esc(media['evo-dplus'].src)}" alt="${esc(media['evo-dplus'].caption)}" style="width:100%;height:100%;object-fit:cover"></div>
            <div id="cmp-h" style="position:absolute;top:0;bottom:0;left:50%;width:2px;background:#B9E2FF"></div>
            <input id="cmp-r" type="range" min="0" max="100" value="50" aria-label="Compare the first premium direction with the public Atlas" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize">
          </div>
          <p class="mono" style="font-size:0.7rem;color:var(--faint);margin-top:6px">Left: ${esc(media['evo-dplus'].provenance)} · Right: ${esc(media['pub-globe'].provenance)}</p>
        </div>`;
      },
      mount: (root) => {
        const MAP = [
          [/Signal Atlas/i, ['evo-atelier', 'evo-signal', 'evo-dplus', 'evo-cinematic']], [/^V3$/, ['evo-city3d']], [/Mega V4/i, ['evo-handset']],
          [/Global Data|global-v2/i, ['omega-edinburgh']], [/OMEGA/i, ['omega-globe', 'omega-zurich']], [/Public release/i, ['pub-globe', 'pub-london']],
          [/OVERDRIVE|Final consolidation/i, ['pub-handoff']], [/Staging/i, ['pub-earth3d']],
        ];
        const show = (i) => {
          const e = model.timeline[i]; const ids = (MAP.find(([re]) => re.test(e.phase)) || [null, []])[1];
          root.querySelectorAll('[data-ev]').forEach((b) => { const s = Number(b.dataset.ev) === i; b.setAttribute('aria-pressed', String(s)); b.setAttribute('aria-selected', String(s)); });
          root.querySelector('#ev-detail').innerHTML = `
            <div style="display:grid;gap:8px;border-left:2px solid var(--ice-300);padding-left:14px">
              <div class="mono" style="color:var(--ice-300);font-size:0.75rem">${esc(e.date)} · ${esc(e.phase)}</div>
              <div style="font-size:var(--fs-xl);font-stretch:112%;font-weight:600">${esc(e.title)}</div>
              <p>${esc(e.description)}</p>
              <div class="row" style="font-size:var(--fs-xs);color:var(--muted)">${(e.agents || []).map((a) => `<span class="chip" style="cursor:default">${esc(a)}</span>`).join('')}${(e.commits || []).slice(0, 4).map((c) => `<span class="mono">${esc(c)}</span>`).join(' ')}</div>
              ${ids.length ? `<div class="grid2">${ids.slice(0, 2).map((id) => fig(media[id])).join('')}</div>` : '<p style="color:var(--faint)">No image evidence is attached to this event in the selected media set.</p>'}
            </div>`;
          gsap().fromTo('#ev-detail > div', { autoAlpha: 0, x: ui.reduced ? 0 : 12 }, { autoAlpha: 1, x: 0, duration: ui.reduced ? 0 : 0.4, ease: 'power2.out' });
        };
        show(ui.event ?? 3);
        const cmp = () => { const v = root.querySelector('#cmp-r').value; root.querySelector('#cmp-a').style.clipPath = `inset(0 ${100 - v}% 0 0)`; root.querySelector('#cmp-h').style.left = `${v}%`; };
        const offs = [on(root, '[data-ev]', 'click', (e) => { ui.event = Number(e.currentTarget.dataset.ev); show(ui.event); }), on(root, '#cmp-r', 'input', cmp)];
        return () => offs.forEach((f) => f());
      },
    },
    // 04 ─────────────────────────────────────────────────────────────── Data
    {
      hero: 'planet_bytes', heroLabel: 'Pinned Protomaps 20261126 planet, rebuilt from 38 verified parts',
      enter: async () => { scene.setMarkers([]); scene.setAutoSpin(1.5); scene.setMode('ring'); scene.reconstructRing(); return scene.flyTo({ ...earthView({ dist: 6.0, lat: 24, lng: 20 }), y: isNarrow() ? -1.2 : 1.1 }, 1.8); },
      leave: () => scene.onRingHover(null),
      module: () => {
        const ds = model.datasets.filter((d) => d.bytes);
        const max = Math.log10(Math.max(...ds.map((d) => d.bytes)));
        const min = Math.log10(Math.min(...ds.map((d) => d.bytes)));
        return `
        <div class="grid3">${stat(M.bc_subtotal)}${stat(M.overture_objects)}${stat(M.cell_members)}</div>
        <p>${esc(model.dataTotals.reason)}</p>
        <div class="row" style="justify-content:space-between"><h3>22 dataset records · byte scale is logarithmic</h3><button class="btn ghost" data-act="replay">Replay reconstruction</button></div>
        <div class="scroll" style="max-height:250px"><table class="data"><thead><tr><th>Dataset</th><th style="width:40%">Bytes (log)</th><th>Status</th></tr></thead><tbody>
          ${model.datasets.map((d, i) => { const w = d.bytes ? 8 + 92 * (Math.log10(d.bytes) - min) / (max - min) : 0; return `<tr tabindex="0" data-ds="${i}"><td>${esc(d.name)}</td><td><div style="display:flex;align-items:center;gap:8px"><div style="height:6px;width:${w.toFixed(1)}%;background:${d.status === 'ARCHIVED_VERIFIED' ? '#9AD4FF' : d.status === 'PENDING' ? '#FFD07A' : '#67738B'};border-radius:3px"></div><span class="num" style="white-space:nowrap">${d.bytes ? fmtBytes(d.bytes) : '—'}</span></div></td><td>${statusBadge(d.status)}</td></tr>`; }).join('')}
        </tbody></table></div>
        <div id="ds-detail" aria-live="polite"></div>
        <p style="color:var(--faint);font-size:0.75rem">Ring: hover a part. Amber = 22 parts reused from an earlier verified transfer (256 MiB each); blue = 16 parts transferred in the final window. Arc length is proportional to bytes.</p>
        <div id="ring-tip" class="mono" style="font-size:0.72rem;color:var(--ice-300);min-height:1.2em"></div>`;
      },
      mount: (root) => {
        const detail = (i) => {
          const d = model.datasets[i]; root.querySelectorAll('[data-ds]').forEach((r) => r.classList.toggle('sel', Number(r.dataset.ds) === i));
          root.querySelector('#ds-detail').innerHTML = `<div style="display:grid;gap:6px;border-left:2px solid var(--ice-300);padding-left:12px;font-size:var(--fs-xs);color:var(--slate-200)">
            <strong style="font-size:var(--fs-md);color:var(--ivory-warm)">${esc(d.name)}</strong>
            <span><span style="color:var(--muted)">Version</span> ${esc(d.version)}</span><span><span style="color:var(--muted)">Licence</span> ${esc(d.licence)}</span>
            <span><span style="color:var(--muted)">Attribution</span> ${esc(d.attribution)}</span><span><span style="color:var(--muted)">Format</span> ${esc(d.format)}</span>
            <span><span style="color:var(--muted)">Verification</span> ${esc(d.verification)}</span></div>`;
        };
        scene.onRingHover((h) => { const el = root.querySelector('#ring-tip'); if (!el) return; el.textContent = h ? `Part ${h.index + 1}/38 · offset ${h.part.offset.toLocaleString('en-GB')} · ${fmtBytes(h.part.bytes)} · ${h.part.owner === 'D' ? 'reused verified part' : 'final-window transfer'}` : ''; });
        const offs = [on(root, '[data-ds]', 'click', (e) => detail(Number(e.currentTarget.dataset.ds))), on(root, '[data-ds]', 'keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); detail(Number(e.currentTarget.dataset.ds)); } }), on(root, '[data-act="replay"]', 'click', () => scene.reconstructRing())];
        return () => offs.forEach((f) => f());
      },
    },
    // 05 ─────────────────────────────────────────────────────────────── FireHarmonics
    {
      layout: 'split',
      enter: async () => { scene.setMode('earth'); scene.setMarkers([]); scene.setAutoSpin(0); await scene.flyTo(earthView({ dist: 5.6, lat: 8, lng: 18, split: true }), 1.8); if (ui.current === 4) scene.enableOrbit(true, 1.6, 9); },
      leave: () => { scene.enableOrbit(false); scene.explode(false); ['surface', 'atmosphere', 'borders', 'stars', 'lighting'].forEach((l) => scene.setLayer(l, true, 0.3)); scene.setLayer('graticule', false, 0.3); },
      module: () => `
        <div class="row" style="justify-content:space-between"><h3>Anatomy of the globe</h3><span class="illustration-tag">This presentation's own WebGL globe</span></div>
        <p>Toggle the layers and separate them. Drag the globe to orbit it. This scene reuses the same public-domain surface, water and relief textures and Natural Earth borders as the Atlas; the image below is the original kernel on the public site.</p>
        <div class="row" role="group" aria-label="Globe layers">
          ${[['surface', 'Surface'], ['atmosphere', 'Atmosphere'], ['borders', 'Borders'], ['stars', 'Starfield'], ['lighting', 'Sunlight'], ['graticule', 'Graticule 15°']].map(([k, l]) => `<button class="chip" data-layer="${k}" aria-pressed="${k !== 'graticule'}">${l}</button>`).join('')}
          <button class="chip" data-act="explode" aria-pressed="false">Exploded view</button>
        </div>
        <div class="grid2">
          <div class="stat"><span class="v mono" style="font-size:1rem">00422a98</span><span class="l">Pinned FireHarmonics source commit; imported files and every adaptation recorded in the kernel manifest</span></div>
          <div class="stat"><span class="v">1 → 2</span><span class="l">One shared globe kernel driving two independent controllers: Earth2D (B) and Earth3D (C)</span></div>
        </div>
        ${fig(media['pub-globe'])}
        <p style="font-size:0.75rem;color:var(--muted)">Earth imagery: NASA Blue Marble (public domain) · Borders: Natural Earth 1:110m via world-atlas (public domain) · Globe: FireHarmonics</p>`,
      mount: (root) => {
        const offs = [
          on(root, '[data-layer]', 'click', (e) => { const b = e.currentTarget; const now = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(now)); scene.setLayer(b.dataset.layer, now); }),
          on(root, '[data-act="explode"]', 'click', (e) => { const b = e.currentTarget; const now = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(now)); if (now) { scene.setLayer('graticule', true); root.querySelector('[data-layer="graticule"]').setAttribute('aria-pressed', 'true'); } scene.explode(now); }),
        ];
        return () => offs.forEach((f) => f());
      },
    },
    // 06 ─────────────────────────────────────────────────────────────── Streets
    {
      layout: 'split', heroLabel: 'Close views tested at z15 on desktop and 390 × 844 mobile',
      enter: async () => { scene.setMode('earth'); scene.setAutoSpin(0); scene.setMarkers(['london', 'sydney', 'lagos']); const c = ui.city ?? 'london'; const [la, lo] = scene.cities[c]; return scene.flyTo(earthView({ dist: 4.6, lat: la, lng: lo, split: true }), 1.8); },
      module: () => `
        <div class="row" role="group" aria-label="City">${['london', 'sydney', 'lagos'].map((c) => `<button class="chip" data-city="${c}" aria-pressed="${(ui.city ?? 'london') === c}">${c[0].toUpperCase() + c.slice(1)} · z15</button>`).join('')}</div>
        <div id="city-fig">${fig(media[`pub-${ui.city ?? 'london'}`])}</div>
        <div class="grid2">
          <div><h3 style="margin-bottom:6px">Styled vector roles</h3><p>Roads with casings, road names, paths, rail, parks, water and water names, buildings, places, points of interest, boundaries and land use, all from one layer adapter and one theme.</p></div>
          <div><h3 style="margin-bottom:6px">Source and limits</h3><p>Streets come from OpenFreeMap's worldwide vector tiles, native to z14 and overzoomed beyond; overzoom adds no new geometry. The private Protomaps planet mirror is opt-in and not hosted publicly.</p></div>
        </div>
        <p style="font-size:0.75rem;color:var(--muted)">OpenFreeMap © OpenMapTiles Data from OpenStreetMap · Protomaps © OpenStreetMap contributors</p>`,
      mount: (root) => {
        const offs = [on(root, '[data-city]', 'click', (e) => {
          const c = e.currentTarget.dataset.city; ui.city = c;
          root.querySelectorAll('[data-city]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.city === c)));
          root.querySelector('#city-fig').innerHTML = fig(media[`pub-${c}`]);
          const [la, lo] = scene.cities[c]; scene.flyTo(earthView({ dist: 4.6, lat: la, lng: lo, split: true }), 1.6);
        })];
        return () => offs.forEach((f) => f());
      },
    },
    // 07 ─────────────────────────────────────────────────────────────── Earth3D
    {
      layout: 'split', hero: 'dynamic_buildings',
      enter: async () => { scene.setAutoSpin(0); scene.setMarkers([]); scene.setLab('seam', 0, 0); scene.setLab('foundation', ui.foundation ?? 0, 0); scene.setLab('withhold', ui.withhold ?? 0, 0); scene.setMode('lab'); await scene.flyTo(labView(), 2.2); if (ui.current === 6) scene.enableOrbit(true, 4, 36); },
      leave: () => scene.enableOrbit(false),
      module: () => `
        <div class="row" style="justify-content:space-between"><h3>Foundations on terrain</h3><span class="illustration-tag">Illustration · not public coverage</span></div>
        <p>A source can group many buildings into one MultiPolygon feature. One foundation height for the whole feature leaves buildings floating or buried on slopes. The fix samples terrain per exterior ring. Where ground samples are missing, the foundation is withheld instead of invented.</p>
        <div class="row" role="group" aria-label="Foundation method"><button class="chip" data-f="0" aria-pressed="${(ui.foundation ?? 0) === 0}">Per feature · defect</button><button class="chip" data-f="1" aria-pressed="${(ui.foundation ?? 0) === 1}">Per ring · fixed</button></div>
        <div class="row" role="group" aria-label="Missing ground"><button class="chip" data-w="0" aria-pressed="${(ui.withhold ?? 0) === 0}">Missing ground: fabricate</button><button class="chip" data-w="1" aria-pressed="${(ui.withhold ?? 0) === 1}">Missing ground: withhold</button></div>
        <div class="row" style="font-size:0.75rem;color:var(--muted);gap:16px"><span><span style="display:inline-block;width:10px;height:10px;background:#F6F1E6;margin-right:6px"></span>source height</span><span><span style="display:inline-block;width:10px;height:10px;background:#CCB8FF;margin-right:6px"></span>estimated height (never presented as surveyed LoD2)</span><span><span style="display:inline-block;width:10px;height:10px;background:#FFD07A;opacity:.6;margin-right:6px"></span>no ground samples</span></div>
        <div class="grid3">${stat(M.dynamic_buildings)}${stat(M.terrain_p50)}${stat(M['3d_admitted'])}</div>
        <p class="mono" style="font-size:0.75rem;color:var(--slate-300)">Nicosia ${esc(M.nicosia.display_value)} · Zürich ${esc(M.zurich.display_value)} · Hobart ${esc(M.hobart.display_value)} · terrain p95 ${esc(M.terrain_p95.display_value)} over ${esc(M.terrain_samples.display_value)} samples · h = H + N (EGM2008)</p>
        <div class="grid2">${fig(media['omega-zurich'])}${fig(media['pub-earth3d'])}</div>`,
      mount: (root) => {
        const offs = [
          on(root, '[data-f]', 'click', (e) => { ui.foundation = Number(e.currentTarget.dataset.f); root.querySelectorAll('[data-f]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.f) === ui.foundation))); scene.setLab('foundation', ui.foundation); }),
          on(root, '[data-w]', 'click', (e) => { ui.withhold = Number(e.currentTarget.dataset.w); root.querySelectorAll('[data-w]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.w) === ui.withhold))); scene.setLab('withhold', ui.withhold); }),
        ];
        return () => offs.forEach((f) => f());
      },
    },
    // 08 ─────────────────────────────────────────────────────────────── Trust
    {
      layout: 'split', hero: 'terrain_seams', heroLabel: 'Shared-edge failures found in V2/V3.0 terrain (17 north/south, 24 antimeridian) and corrected',
      enter: async () => { scene.setAutoSpin(0); scene.setMarkers([]); scene.setLab('foundation', 1, 0); scene.setLab('withhold', 1, 0); scene.setLab('seam', ui.seam ?? 1, 0); scene.setMode('lab'); return scene.flyTo(labView({ close: true }), 2.0); },
      module: () => `
        <div class="tabs" role="tablist" aria-label="Failure and fix">${[['race', 'Writer race'], ['seam', 'Terrain seam'], ['chain', 'Integrity chain']].map(([k, l], i) => `<button class="chip" role="tab" data-tab="${k}" aria-selected="${(ui.trustTab ?? 'seam') === k}" aria-pressed="${(ui.trustTab ?? 'seam') === k}">${l}</button>`).join('')}</div>
        <div id="trust-body"></div>`,
      mount: (root) => {
        const body = root.querySelector('#trust-body'); let kill = null;
        const render = (k) => {
          kill?.(); kill = null; ui.trustTab = k;
          root.querySelectorAll('[data-tab]').forEach((b) => { b.setAttribute('aria-selected', String(b.dataset.tab === k)); b.setAttribute('aria-pressed', String(b.dataset.tab === k)); });
          if (k === 'seam') {
            body.innerHTML = `<p>Missing samples near the antimeridian and poles were filled with each tile's own mean, so neighbouring tiles disagreed along their shared edge. The fix samples periodically in longitude and clamps latitude. The validator was fixed too: it had not propagated shared-edge failures into its verdict.</p>
              <div class="row"><button class="chip" data-seam="1" aria-pressed="${(ui.seam ?? 1) === 1}">Per-tile mean fill · defect</button><button class="chip" data-seam="0" aria-pressed="${(ui.seam ?? 1) === 0}">Periodic lon + clamped lat · fixed</button></div>
              <div class="grid3">${stat(M.terrain_seams)}${stat(M.terrain_reencoded)}${stat(M.terrain_preserved)}</div><span class="illustration-tag">The 3D scene is an illustration of the defect</span>`;
            const offs = [on(body, '[data-seam]', 'click', (e) => { ui.seam = Number(e.currentTarget.dataset.seam); body.querySelectorAll('[data-seam]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.seam) === ui.seam))); scene.setLab('seam', ui.seam); })];
            kill = () => offs.forEach((f) => f());
          } else if (k === 'race') {
            body.innerHTML = `<p>Two 2D extraction runners shared one fixed temporary folder. The second writer could delete the first writer's files mid-extraction. Agent F reproduced the failure before changing the design.</p>
              <svg viewBox="0 0 640 250" role="img" aria-label="Writer race before and after" style="width:100%;height:auto">${raceSVG()}</svg>
              <div class="row"><button class="btn ghost" data-race="bug">Play the defect</button><button class="btn ghost" data-race="fix">Play the fix</button></div>
              <p style="font-size:0.75rem;color:var(--muted)">Fix: unique staging per unit, per-unit and batch locks, atomic receipts, preserved outputs, and a refusal to install while legacy writers were active.</p>`;
            const offs = [on(body, '[data-race]', 'click', (e) => playRace(body.querySelector('svg'), e.currentTarget.dataset.race, ui.reduced))];
            playRace(body.querySelector('svg'), 'bug', true);
            kill = () => offs.forEach((f) => f());
          } else {
            body.innerHTML = `<p>Every archive part passed through the same chain. Each check answers a different question: the ETag pins the source version, the range pins the bytes, SHA-256 proves content, and the restore proves the archive can be read back.</p>
              <svg viewBox="0 0 640 210" role="img" aria-label="Archive integrity chain" style="width:100%;height:auto">${chainSVG()}</svg>
              <div id="chain-tip" style="font-size:var(--fs-sm);color:var(--slate-200);min-height:3em"></div>`;
            const tips = ['Pinned source: the request carries If-Match with the release ETag, so a changed upstream object aborts instead of mixing versions.', 'Range GET: the response must be HTTP 206 with the exact Content-Range and length before any byte is forwarded.', 'SHA-256 is computed while streaming, never by re-downloading to a laptop.', 'Resumable session: on HTTP 308 the uploader continues from the server-confirmed range, not a local guess.', 'The provider’s stored sha256Checksum must equal the streamed digest, read back with an independent credential.', 'Independent restore: C streamed parts back from Drive and from the pinned source and compared hashes in memory.'];
            const nodes = body.querySelectorAll('[data-node]');
            const pick = (i) => { nodes.forEach((n, j) => n.querySelector('rect').setAttribute('stroke', j === i ? '#B9E2FF' : 'rgba(169,179,196,0.4)')); body.querySelector('#chain-tip').textContent = tips[i]; };
            nodes.forEach((n, i) => { n.addEventListener('click', () => pick(i)); n.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(i); } }); });
            pick(0);
            const dot = body.querySelector('#packet');
            const tween = ui.reduced ? null : gsap().to(dot, { attr: { cx: 600 }, duration: 5, ease: 'none', repeat: -1 });
            kill = () => tween?.kill();
          }
        };
        render(ui.trustTab ?? 'seam');
        const off = on(root, '[data-tab]', 'click', (e) => render(e.currentTarget.dataset.tab));
        return () => { off(); kill?.(); };
      },
    },
    // 09 ─────────────────────────────────────────────────────────────── Cloud & agents
    {
      hero: 'b_transfer', heroLabel: 'Moved cloud-to-Drive by B in the final window, with $0 Packet spend and 0 GPU hours for the B/C archives',
      enter: async () => { scene.setMode('earth'); scene.setMarkers([]); scene.setAutoSpin(1.6); return scene.flyTo(earthView({ dist: 9.5, lat: 15, lng: -40, shift: 1.35 }), 1.8); },
      module: () => `
        <div class="row" style="justify-content:space-between;gap:8px"><h3>System architecture · 26 nodes · 29 edges</h3>
          <div class="row" role="group" aria-label="Highlight path"><button class="chip" data-path="code" aria-pressed="true">Code to public site</button><button class="chip" data-path="data" aria-pressed="false">Data to private archive</button><button class="chip" data-path="visitor" aria-pressed="false">Visitor runtime</button></div></div>
        <div style="overflow-x:auto"><svg id="arch" viewBox="0 0 980 470" role="img" aria-label="Architecture graph" style="width:100%;min-width:620px;height:auto">${archSVG(model.architecture)}</svg></div>
        <div id="arch-tip" style="font-size:var(--fs-sm);color:var(--slate-200);min-height:2.6em"></div>
        <h3>Who did what</h3>
        <div class="row" role="group" aria-label="Team">${['Owner', ...model.team.map((t) => t.agent)].map((a, i) => `<button class="chip" data-agent="${esc(a)}" aria-pressed="${i === 0}">${a === 'Owner' ? 'Owner' : 'Agent ' + esc(a)}</button>`).join('')}</div>
        <div id="agent-detail"></div>
        <div class="grid3">${stat(M.b_transfer)}${stat(M.packet_b, '$0 · $0')}${stat(M.gpu_b, '0 h · 0 h')}</div>
        <p style="font-size:0.75rem;color:var(--muted)">${esc(model.cost.note)}</p>`,
      mount: (root) => {
        const svg = root.querySelector('#arch');
        const PATHS = {
          code: ['repo>ci', 'ci>qa', 'qa>workersbuild', 'repo>workersbuild', 'workersbuild>stage', 'workersbuild>edge', 'visitor>edge', 'edge>globe'],
          data: ['planet>kaggle', 'overture>kaggle', 'mapterhorn>kaggle', 'national>kaggle', 'gateway>kaggle', 'kaggle>drive', 'drive>qa', 'qa>repo'],
          visitor: ['visitor>edge', 'edge>globe', 'globe>earth2d', 'globe>earth3d', 'earth2d>ofm', 'earth2d>adapter', 'earth2d>mapterhorn', 'earth3d>catalog', 'edge>sessions'],
        };
        let flow = null;
        const hl = (k) => {
          root.querySelectorAll('[data-path]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.path === k)));
          const set = new Set(PATHS[k]);
          svg.querySelectorAll('[data-edge]').forEach((p) => { const on = set.has(p.dataset.edge); p.setAttribute('stroke', on ? '#B9E2FF' : 'rgba(169,179,196,0.18)'); p.setAttribute('stroke-width', on ? 1.8 : 1); p.setAttribute('stroke-dasharray', on ? '5 6' : ''); });
          flow?.kill(); flow = ui.reduced ? null : gsap().to(svg.querySelectorAll('[data-edge][stroke="#B9E2FF"]'), { attr: { 'stroke-dashoffset': -44 }, duration: 1.6, ease: 'none', repeat: -1 });
        };
        const nodeTip = (id) => { const n = model.architecture.nodes.find((x) => x.id === id); root.querySelector('#arch-tip').innerHTML = n ? `<strong style="color:var(--ivory-warm)">${esc(n.label)}</strong> <span class="mono" style="color:var(--faint)">${esc(n.tech)}</span><br>${esc(n.description)}` : ''; svg.querySelectorAll('[data-node]').forEach((g) => g.querySelector('rect').setAttribute('stroke', g.dataset.node === id ? '#FFD07A' : 'rgba(169,179,196,0.45)')); };
        const agent = (a) => {
          root.querySelectorAll('[data-agent]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.agent === a)));
          const el = root.querySelector('#agent-detail');
          if (a === 'Owner') { el.innerHTML = `<div style="border-left:2px solid var(--ivory-warm);padding-left:12px;display:grid;gap:6px"><strong>${esc(model.owner.role)}</strong><ul class="points">${model.owner.actions.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p style="color:var(--caution);font-size:0.75rem">${esc(model.owner.authorship_caveat)}</p></div>`; return; }
          const t = model.team.find((x) => x.agent === a);
          el.innerHTML = `<div style="border-left:2px solid var(--ice-300);padding-left:12px;display:grid;gap:6px;font-size:var(--fs-sm)"><strong>Agent ${esc(t.agent)} · ${esc(t.role)}</strong><span style="color:var(--muted)">${esc(t.environment)}</span><span>${esc(t.signature)}</span><span style="color:var(--slate-300)">${esc(t.deliverables)}</span></div>`;
        };
        hl('code'); agent('Owner'); nodeTip('workersbuild');
        const offs = [on(root, '[data-path]', 'click', (e) => hl(e.currentTarget.dataset.path)), on(root, '[data-agent]', 'click', (e) => agent(e.currentTarget.dataset.agent))];
        svg.querySelectorAll('[data-node]').forEach((g) => { g.addEventListener('click', () => nodeTip(g.dataset.node)); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nodeTip(g.dataset.node); } }); });
        return () => { flow?.kill(); offs.forEach((f) => f()); };
      },
    },
    // 10 ─────────────────────────────────────────────────────────────── Release
    {
      layout: 'split', hero: 'public_http',
      enter: async () => { scene.setMode('earth'); scene.setMarkers([]); scene.setAutoSpin(1.4); return scene.flyTo(earthView({ dist: 6.4, lat: 30, lng: 5, split: true }), 1.8); },
      module: () => {
        const stages = [
          ['Integrated candidate', 'VERIFIED_LOCAL', 'A, B, C, D and E work merged on one branch; tsc clean, Vitest 147/147, ESLint clean.'],
          ['Cloud release build', 'VERIFIED_CI', 'First GitHub Actions run exposed a webpack resolution need, an unconfigured mirror request and a QA timeout. All fixed; run 46292406395 succeeded.'],
          ['Workers Builds access', 'VERIFIED_STAGING', 'Existing access returned HTTP 403. The owner authorised a scoped Builds credential; build and deploy commands were configured.'],
          ['Protected staging', 'VERIFIED_STAGING', 'Version 13ab4ea4 built from the exact release commit; Basic authentication and session binding preserved.'],
          ['Acceptance on staging', 'VERIFIED_STAGING', 'The owner signed in; Earth2D, street and Earth3D checks passed. A false-positive 3D assertion (2D relief tiles) was diagnosed and scoped.'],
          ['Public promotion', 'LIVE_PUBLIC', 'Guarded public build 0d8b14ba from d16bcba. The route moved from 404 to 200; rollback target d6ad7817 retained.'],
          ['Independent verdict', 'PENDING', 'Agent E’s independent acceptance of the exact public revision is still outstanding. Disclosed, not hidden.'],
        ];
        return `
        <div style="display:flex;align-items:center;gap:20px;flex-wrap:wrap"><div class="mono num" id="http" style="font-size:clamp(2.4rem,1.6rem + 3vw,4rem);color:var(--fault);font-weight:500">404</div><div style="flex:1;min-width:200px"><h3>/global-atlas</h3><p>Public route status before and after the release.</p></div><a class="btn" href="${LIVE_URL}" target="_blank" rel="noopener">Open the live Atlas ↗</a></div>
        <ol style="list-style:none;margin:0;padding:0;display:grid;gap:0" id="rail-stages">
          ${stages.map(([t, s, d], i) => `<li style="display:grid;grid-template-columns:22px 1fr;gap:12px;padding-block:8px;border-top:1px solid var(--line)"><span class="num" style="color:var(--faint);font-size:0.75rem;padding-top:2px">${i + 1}</span><div style="display:grid;gap:4px"><div class="row" style="justify-content:space-between"><strong style="font-weight:600">${t}</strong>${statusBadge(s)}</div><span style="font-size:var(--fs-xs);color:var(--slate-300)">${d}</span></div></li>`).join('')}
        </ol>
        <div class="grid3">${stat(M.worker_files)}${stat(M.worker_gzip)}${stat(M.build_tar)}</div>`;
      },
      mount: (root) => {
        const http = root.querySelector('#http'); const items = root.querySelectorAll('#rail-stages li');
        const tl = gsap().timeline({ delay: ui.reduced ? 0 : 0.4 });
        if (!ui.reduced) tl.from(items, { autoAlpha: 0, x: 14, stagger: 0.12, duration: 0.45, ease: 'power2.out' });
        tl.add(() => { http.textContent = '200'; http.style.color = '#7FE3B3'; }, ui.reduced ? 0 : '>-0.2');
        if (!ui.reduced) tl.fromTo(http, { scale: 0.86 }, { scale: 1, duration: 0.5, ease: 'back.out(2)' }, '<');
        return () => tl.kill();
      },
    },
    // 11 ─────────────────────────────────────────────────────────────── Experiments
    {
      hero: 'ml_trials', heroLabel: 'Completed V5 research trials; all ten learned and hybrid candidates were rejected',
      enter: async () => { scene.setMode('earth'); scene.setMarkers([]); scene.setAutoSpin(0.8); return scene.flyTo(earthView({ dist: 11, lat: -10, lng: 60, shift: 1.45 }), 1.8); },
      module: () => `
        <div class="row" style="justify-content:space-between"><h3>Budget-violation rate · lower is better</h3><span class="mono" style="font-size:0.7rem;color:var(--faint)">13_ENGINEERING_HISTORY.md §8</span></div>
        <svg viewBox="0 0 640 230" role="img" aria-label="Frame-budget violation rate at 16.7, 33.3 and 50 milliseconds: adaptive baseline 0.330, 0.233, 0.155; best hybrid 0.333, 0.243, 0.175" style="width:100%;height:auto">${mlChart()}</svg>
        <div class="grid2">
          <div><h3 style="margin-bottom:6px">Why nothing shipped</h3><p>Five model families (LightGBM, XGBoost, CatBoost, HistGradientBoosting, MLP), each learned and hybrid, failed the pre-registered violation and hardware-robustness gates. Adaptive+ passed offline on 798 cases but added browser calibration delay and no quality gain on the software renderer. No threshold was shortened to force a pass; the adaptive policy remained the default.</p></div>
          <div><h3 style="margin-bottom:6px">Browser calibration, median</h3><svg viewBox="0 0 300 96" role="img" aria-label="Median calibration: adaptive 1,967 ms, adaptive plus 3,035 ms" style="width:100%;height:auto">${calibChart()}</svg></div>
        </div>
        <div class="row" style="justify-content:space-between"><h3>Quality evidence · 23 records</h3><div class="row" role="group" aria-label="Environment filter">${['all', 'local', 'CI', 'staging', 'public'].map((k, i) => `<button class="chip" data-env="${k}" aria-pressed="${i === 0}">${k}</button>`).join('')}</div></div>
        <div class="scroll" style="max-height:220px"><table class="data"><thead><tr><th>Suite</th><th>Environment</th><th>Commit</th><th>Result</th><th>Status</th></tr></thead><tbody id="qa-body"></tbody></table></div>`,
      mount: (root) => {
        const fill = (k) => {
          root.querySelectorAll('[data-env]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.env === k)));
          const rows = model.qa.filter((q) => k === 'all' || String(q.environment).toLowerCase().includes(k.toLowerCase()));
          root.querySelector('#qa-body').innerHTML = rows.map((q) => `<tr><td>${esc(q.suite)}</td><td>${esc(q.environment)}</td><td class="mono">${esc(q.commit)}</td><td>${esc(q.result)}${q.numbers ? `<br><span class="num" style="color:var(--faint)">${esc(Object.entries(q.numbers).map(([a, b]) => `${a} ${b}`).join(' · '))}</span>` : ''}</td><td>${statusBadge(q.status)}</td></tr>`).join('') || '<tr><td colspan="5">No records for this environment.</td></tr>';
        };
        fill('all');
        if (!ui.reduced) gsap().from(root.querySelectorAll('[data-bar]'), { attr: { width: 0 }, duration: 0.9, stagger: 0.06, ease: 'power3.out' });
        const off = on(root, '[data-env]', 'click', (e) => fill(e.currentTarget.dataset.env));
        return off;
      },
    },
    // 12 ─────────────────────────────────────────────────────────────── Roadmap
    {
      layout: 'split', hero: '3d_admitted', heroLabel: 'Production-admitted Earth3D products today; the next gates are listed, not claimed',
      enter: async () => { scene.setMode('earth'); scene.setMarkers([]); scene.setAutoSpin(2.4); return scene.flyTo(earthView({ dist: 6.0, lat: 18, lng: 14, split: true }), 2.4); },
      module: () => `
        <h3>Next gates</h3>
        <div class="scroll" style="max-height:300px"><table class="data"><thead><tr><th>Item</th><th>Status</th><th>Owner / next gate</th></tr></thead><tbody>
          ${model.roadmap.map((r) => { const s = (r.Status || '').split(' ')[0]; return `<tr><td>${esc(r.Item)}</td><td>${STATUS_LABEL[s] ? statusBadge(s) : esc(r.Status)}</td><td>${esc(r['Owner / next gate'])}</td></tr>`; }).join('')}
        </tbody></table></div>
        <div class="grid2">
          <div><h3 style="margin-bottom:6px">What the owner learned</h3><p>Specifying and coordinating modular engineering across six agents; Git worktrees and branch reconciliation; secure, scoped cloud authorisation; data lineage and verification; adapting the plan to evidence; quality gates; and working within real resource limits.</p></div>
          <div><h3 style="margin-bottom:6px">Honest authorship</h3><p>${esc(model.owner.authorship_caveat)} Confirm course rules before using this work for assessment.</p></div>
        </div>
        <div class="row"><a class="btn" href="${LIVE_URL}" target="_blank" rel="noopener">Open the live Atlas ↗</a><button class="btn ghost" data-act="restart">Restart presentation</button></div>`,
      mount: (root) => on(root, '[data-act="restart"]', 'click', () => ui.goto(0)),
    },
  ];

  return defs.map((d, i) => ({ ...d, index: i, story: C[i] }));
}

// ---------- helpers ----------
function on(root, sel, type, fn) {
  const els = [...root.querySelectorAll(sel)]; els.forEach((el) => el.addEventListener(type, fn));
  return () => els.forEach((el) => el.removeEventListener(type, fn));
}
const reducedDelay = (ms) => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms);

function raceSVG() {
  const box = (x, y, w, h, t, id, fill = 'rgba(15,25,44,0.9)') => `<g id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${fill}" stroke="rgba(169,179,196,0.45)"/><text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" fill="#F6F1E6" font-size="12" font-family="Archivo, sans-serif">${t}</text></g>`;
  return `
    ${box(20, 30, 120, 40, 'Writer A', 'wa')}${box(20, 170, 120, 40, 'Writer B', 'wb')}
    <g id="shared">${box(260, 95, 140, 50, '/tmp/titan (shared)', 'tmp')}</g>
    <g id="iso" opacity="0">${box(250, 20, 160, 40, 'stage/A-unit-0412 + lock', 'sa')}${box(250, 180, 160, 40, 'stage/B-unit-0977 + lock', 'sb')}</g>
    ${box(500, 95, 120, 50, 'Archive', 'arc')}
    <line id="la" x1="140" y1="50" x2="260" y2="110" stroke="#9AD4FF" stroke-width="1.5"/><line id="lb" x1="140" y1="190" x2="260" y2="130" stroke="#9AD4FF" stroke-width="1.5"/>
    <line x1="400" y1="120" x2="500" y2="120" stroke="#9AD4FF" stroke-width="1.5"/>
    <circle id="fa" cx="140" cy="50" r="6" fill="#F6F1E6"/><circle id="fb" cx="140" cy="190" r="6" fill="#CCB8FF"/>
    <text id="race-msg" x="320" y="78" text-anchor="middle" fill="#FF9F96" font-size="12" font-family="JetBrains Mono, monospace" opacity="0">B deletes A's partial files</text>
    <text id="race-ok" x="560" y="170" text-anchor="middle" fill="#7FE3B3" font-size="11" font-family="JetBrains Mono, monospace" opacity="0">atomic receipt ✓</text>`;
}
function playRace(svg, mode, instant) {
  if (!svg) return; const g = window.gsap; const q = (s) => svg.querySelector(s); const d = instant ? 0 : 1;
  g.killTweensOf(svg.querySelectorAll('*'));
  g.set([q('#fa'), q('#fb')], { attr: { cx: 140 } }); g.set(q('#fa'), { attr: { cy: 50 } }); g.set(q('#fb'), { attr: { cy: 190 } });
  g.set([q('#race-msg'), q('#race-ok')], { opacity: 0 });
  if (mode === 'bug') {
    g.set(q('#iso'), { opacity: 0 }); g.set(q('#shared'), { opacity: 1 }); g.set(q('#la'), { attr: { x2: 260, y2: 110 } }); g.set(q('#lb'), { attr: { x2: 260, y2: 130 } });
    const tl = g.timeline();
    tl.to(q('#fa'), { attr: { cx: 300, cy: 120 }, duration: 1.0 * d }).to(q('#fb'), { attr: { cx: 330, cy: 120 }, duration: 1.0 * d }, '<0.4')
      .to(q('#fa'), { opacity: 0, duration: 0.3 * d }).to(q('#race-msg'), { opacity: 1, duration: 0.3 * d }, '<')
      .to(q('#tmp rect'), { attr: { stroke: '#FF9F96' }, duration: 0.2 * d }, '<');
    if (instant) tl.progress(1);
  } else {
    g.set(q('#shared'), { opacity: 0.15 }); g.to(q('#iso'), { opacity: 1, duration: 0.4 * d }); g.set(q('#tmp rect'), { attr: { stroke: 'rgba(169,179,196,0.45)' } });
    g.set(q('#la'), { attr: { x2: 250, y2: 40 } }); g.set(q('#lb'), { attr: { x2: 250, y2: 200 } }); g.set([q('#fa'), q('#fb')], { opacity: 1 });
    const tl = g.timeline();
    tl.to(q('#fa'), { attr: { cx: 330, cy: 40 }, duration: 1.0 * d }).to(q('#fb'), { attr: { cx: 330, cy: 200 }, duration: 1.0 * d }, '<0.2')
      .to(q('#fa'), { attr: { cx: 560, cy: 120 }, duration: 0.8 * d }).to(q('#fb'), { attr: { cx: 560, cy: 120 }, duration: 0.8 * d }, '<0.3')
      .to(q('#race-ok'), { opacity: 1, duration: 0.3 * d });
  }
}
function chainSVG() {
  const steps = ['Pinned ETag', 'Range 206', 'SHA-256', 'Resumable 308', 'Provider checksum', 'Restore'];
  const w = 92, gap = 13.6;
  return `<line x1="40" y1="110" x2="600" y2="110" stroke="rgba(185,226,255,0.35)" stroke-width="1.5"/>
    ${steps.map((s, i) => { const x = 10 + i * (w + gap); return `<g data-node="${i}" tabindex="0" role="button" aria-label="${s}" style="cursor:pointer"><rect x="${x}" y="84" width="${w}" height="52" rx="4" fill="rgba(15,25,44,0.95)" stroke="rgba(169,179,196,0.4)"/><text x="${x + w / 2}" y="114" text-anchor="middle" fill="#F6F1E6" font-size="11.5" font-family="Archivo, sans-serif">${s}</text><text x="${x + w / 2}" y="160" text-anchor="middle" fill="#67738B" font-size="10" font-family="JetBrains Mono, monospace">${String(i + 1).padStart(2, '0')}</text></g>`; }).join('')}
    <circle id="packet" cx="40" cy="70" r="5" fill="#B9E2FF"/>
    <text x="40" y="40" fill="#A9B3C4" font-size="11" font-family="Archivo, sans-serif">source byte range → private archive</text>`;
}
function archSVG(a) {
  const cols = { sources: 70, data: 230, build: 400, edge: 570, client: 750, backend: 910 };
  const titles = { sources: 'Sources', data: 'Data & compute', build: 'Build & review', edge: 'Cloudflare edge', client: 'Browser', backend: 'Local backend' };
  const byLayer = {}; a.nodes.forEach((n) => (byLayer[n.layer] ||= []).push(n));
  const pos = {};
  for (const [layer, ns] of Object.entries(byLayer)) { const top = 70, span = 360; ns.forEach((n, i) => { pos[n.id] = { x: cols[layer] ?? 500, y: top + (ns.length === 1 ? span / 2 : (i * span) / (ns.length - 1)) }; }); }
  const W = 120, H = 30;
  const edges = a.edges.map((e) => { const p = pos[e.from], q = pos[e.to]; if (!p || !q) return '';
    const dx = (q.x - p.x) * 0.5; const d = `M${p.x},${p.y} C${p.x + dx},${p.y} ${q.x - dx},${q.y} ${q.x},${q.y}`;
    return `<path data-edge="${e.from}>${e.to}" d="${d}" fill="none" stroke="rgba(169,179,196,0.18)" stroke-width="1"><title>${esc(e.label)}</title></path>`; }).join('');
  const heads = Object.entries(titles).map(([k, t]) => `<text x="${cols[k]}" y="30" text-anchor="middle" fill="#67738B" font-size="10.5" letter-spacing="1.4" font-family="Archivo, sans-serif">${t.toUpperCase()}</text>`).join('');
  const nodes = a.nodes.map((n) => { const p = pos[n.id]; return `<g data-node="${n.id}" tabindex="0" role="button" aria-label="${esc(n.label)}" style="cursor:pointer"><rect x="${p.x - W / 2}" y="${p.y - H / 2}" width="${W}" height="${H}" rx="4" fill="rgba(10,18,34,0.96)" stroke="rgba(169,179,196,0.45)"/><text x="${p.x}" y="${p.y + 4}" text-anchor="middle" fill="#F6F1E6" font-size="11" font-family="Archivo, sans-serif">${esc(n.label.length > 19 ? n.label.slice(0, 18) + '…' : n.label)}</text></g>`; }).join('');
  return heads + edges + nodes;
}
function mlChart() {
  const budgets = ['16.7 ms', '33.3 ms', '50 ms']; const base = [0.330, 0.233, 0.155]; const hyb = [0.333, 0.243, 0.175];
  const x0 = 60, y0 = 190, h = 160, max = 0.4; const sx = (i) => x0 + 40 + i * 190; const sy = (v) => y0 - (v / max) * h;
  const grid = [0, 0.1, 0.2, 0.3, 0.4].map((v) => `<line x1="${x0}" x2="620" y1="${sy(v)}" y2="${sy(v)}" stroke="rgba(169,179,196,0.14)"/><text x="${x0 - 8}" y="${sy(v) + 4}" text-anchor="end" fill="#8893A8" font-size="10" font-family="JetBrains Mono, monospace">${v.toFixed(1)}</text>`).join('');
  const bars = budgets.map((b, i) => `
    <rect data-bar x="${sx(i)}" y="${sy(base[i])}" width="56" height="${y0 - sy(base[i])}" fill="#9AD4FF" rx="2"/>
    <rect data-bar x="${sx(i) + 62}" y="${sy(hyb[i])}" width="56" height="${y0 - sy(hyb[i])}" fill="#CCB8FF" rx="2"/>
    <text x="${sx(i) + 28}" y="${sy(base[i]) - 6}" text-anchor="middle" fill="#F6F1E6" font-size="10.5" font-family="JetBrains Mono, monospace">${base[i].toFixed(3)}</text>
    <text x="${sx(i) + 90}" y="${sy(hyb[i]) - 6}" text-anchor="middle" fill="#F6F1E6" font-size="10.5" font-family="JetBrains Mono, monospace">${hyb[i].toFixed(3)}</text>
    <text x="${sx(i) + 59}" y="${y0 + 18}" text-anchor="middle" fill="#A9B3C4" font-size="11" font-family="Archivo, sans-serif">${b} budget</text>`).join('');
  const legend = `<rect x="${x0}" y="8" width="10" height="10" fill="#9AD4FF"/><text x="${x0 + 16}" y="17" fill="#C7CEDA" font-size="11" font-family="Archivo, sans-serif">Adaptive baseline (kept)</text><rect x="${x0 + 190}" y="8" width="10" height="10" fill="#CCB8FF"/><text x="${x0 + 206}" y="17" fill="#C7CEDA" font-size="11" font-family="Archivo, sans-serif">Best hybrid candidate (rejected)</text>`;
  return grid + bars + legend;
}
function calibChart() {
  const v = [['Adaptive', 1967, '#9AD4FF'], ['Adaptive+', 3035, '#CCB8FF']]; const max = 3200;
  return v.map(([l, n, c], i) => `<text x="0" y="${24 + i * 40}" fill="#C7CEDA" font-size="11" font-family="Archivo, sans-serif">${l}</text><rect data-bar x="78" y="${12 + i * 40}" width="${(n / max) * 180}" height="16" fill="${c}" rx="2"/><text x="${84 + (n / max) * 180}" y="${24 + i * 40}" fill="#F6F1E6" font-size="11" font-family="JetBrains Mono, monospace">${n.toLocaleString('en-GB')} ms</text>`).join('');
}
