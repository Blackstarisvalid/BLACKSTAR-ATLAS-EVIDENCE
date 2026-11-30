// Presentation engine: loads the PCP content model, owns navigation state, chapter transitions, presenter sync,
// drawers and accessibility. One persistent WebGL scene (scene.js) is created once and never recreated.
import { buildModel, CHAPTER_META, esc, statusBadge } from './content.js';
import { buildChapters } from './chapters.js';
import { createScene, autoTier } from './scene.js';

const $ = (s, r = document) => r.querySelector(s);
const stage = $('#stage');
const layerRoot = $('#layer-root');
const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* optional */ } } };

const [pcp, mediaList] = await Promise.all([fetch('data/pcp.json').then((r) => r.json()), fetch('data/media.json').then((r) => r.json())]);
const model = buildModel(pcp, mediaList);
const slugs = CHAPTER_META.map((c) => c.slug);
const presenterMode = location.hash === '#presenter';

const ui = {
  current: -1, firstEntry: true, reduced: store.get('bs-reduced') === '1' || reducedQuery.matches,
  next: () => goto(ui.current + 1), prev: () => goto(ui.current - 1), goto: (i) => goto(i),
};

// ---------- Scene (with a no-WebGL fallback that keeps the whole narrative) ----------
let scene;
const tierPref = store.get('bs-tier') || 'auto';
try {
  if (presenterMode) throw new Error('presenter console renders no scene');
  scene = createScene($('#gl'), { tier: tierPref === 'auto' ? autoTier() : tierPref, reduced: ui.reduced });
} catch (err) {
  if (!presenterMode) document.body.classList.add('no-webgl');
  const noop = () => {}; const p = () => Promise.resolve();
  scene = { flyTo: p, enableOrbit: noop, setLayer: noop, explode: noop, setMode: noop, setMorphAnchor: noop, morphTo: () => ({ kill: noop }), getMorph: () => 0, setMarkers: noop, setLab: noop,
    reconstructRing: noop, setAutoSpin: noop, setReduced: noop, setTier: noop, getTier: () => 'none', perf: { fps: 0 }, onRingHover: noop, onTierAuto: noop,
    cities: { london: [51.5, -0.13], sydney: [-33.9, 151.2], lagos: [6.5, 3.4] }, rig: {} };
}
const chapters = buildChapters(model, scene, ui);

// ---------- Rail ----------
const ticks = $('#ticks');
ticks.innerHTML = chapters.map((c, i) => `<button data-i="${i}" aria-label="Chapter ${i + 1}: ${esc(c.story.title)}"><span class="n">${String(i + 1).padStart(2, '0')} ${esc(shortTitle(c.story.title))}</span><span class="t"></span></button>`).join('');
ticks.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) goto(Number(b.dataset.i)); });
$('#prev').addEventListener('click', () => ui.prev());
$('#next').addEventListener('click', () => ui.next());
function shortTitle(t) { return t.split(':')[0].replace(/^Earth2D street detail$/, 'Streets').replace(/^Original /, ''); }

// ---------- Chapter rendering ----------
function storyHTML(c) {
  const s = c.story; const m = c.hero ? model.metrics[c.hero] : null;
  const label = c.heroLabel || (m ? m.label : '');
  return `
  <div class="story interactive" data-anim>
    <div class="eyebrow" data-a><span class="idx">${String(c.index + 1).padStart(2, '0')}</span><span class="bar"></span><span>${esc(shortTitle(s.title))}</span></div>
    <h1 class="title" data-a>${esc(s.title.includes(':') ? s.title.split(':').slice(1).join(':').trim().replace(/^./, (x) => x.toUpperCase()) : s.title)}</h1>
    <p class="key" data-a>${esc(s.key)}</p>
    <div class="hero-metric" data-a><span class="value">${esc(s.heroValue)}</span><span class="label">${esc(label)} ${m ? statusBadge(m.status) : ''}</span></div>
    <ul class="points" data-a>${s.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    <div class="actions" data-a><button class="btn ghost" data-open="evidence">Evidence for this chapter</button></div>
  </div>
  <section class="instrument interactive" aria-label="${esc(s.title)} interactive panel" data-a>${c.module()}</section>`;
}

let cleanup = null; let busy = false; let pending = null; let outTl = null;
async function goto(i, { instant = false } = {}) {
  if (i < 0 || i >= chapters.length) return;
  if (i === ui.current && !instant) return;
  if (busy) { pending = i; outTl?.progress(1); return; }
  busy = true;
  const prevIdx = ui.current; const prev = chapters[prevIdx];
  ui.current = i; broadcast();
  try { cleanup?.(); } catch { /* ignore */ } cleanup = null;
  prev?.leave?.();
  const d = ui.reduced || instant ? 0 : 0.32;
  if (stage.children.length) {
    outTl = gsap.timeline(); outTl.to(stage.querySelectorAll('[data-a]'), { autoAlpha: 0, y: ui.reduced ? 0 : -10, duration: d, stagger: d ? 0.02 : 0, ease: 'power2.in' });
    await outTl.then(); outTl = null;
  }
  const c = chapters[i];
  stage.dataset.layout = c.layout || 'wide';
  stage.innerHTML = storyHTML(c);
  stage.scrollTop = 0;
  updateRail(); updateHash();
  const enter = c.enter?.() ?? Promise.resolve();
  gsap.fromTo(stage.querySelectorAll('[data-a]'), { autoAlpha: 0, y: ui.reduced ? 0 : 16 }, { autoAlpha: 1, y: 0, duration: ui.reduced ? 0 : 0.56, stagger: ui.reduced ? 0 : 0.07, ease: 'power3.out', delay: ui.firstEntry && !ui.reduced ? 1.6 : 0.05 });
  try { cleanup = c.mount?.(stage) ?? null; } catch (err) { console.error(err); }
  stage.querySelector('[data-open="evidence"]')?.addEventListener('click', () => openDrawer('evidence'));
  ui.firstEntry = false;
  busy = false;
  if (pending !== null && pending !== i) { const n = pending; pending = null; goto(n); } else pending = null;
  await enter;
}
function updateRail() {
  ticks.querySelectorAll('[data-i]').forEach((b) => { const k = Number(b.dataset.i); b.toggleAttribute('aria-current', false); if (k === ui.current) b.setAttribute('aria-current', 'step'); b.classList.toggle('done', k < ui.current); });
  $('#counter').textContent = `${String(ui.current + 1).padStart(2, '0')} / ${chapters.length}`;
  $('#prev').disabled = ui.current === 0; $('#next').disabled = ui.current === chapters.length - 1;
  document.title = `${String(ui.current + 1).padStart(2, '0')} · ${shortTitle(chapters[ui.current].story.title)} — BLACKSTAR ATLAS · Project TITAN`;
}
// Our own route writes use replaceState, which never fires hashchange, so the listener only sees real
// address-bar or history navigation. (A flag-based guard raced under rapid input and ping-ponged two chapters.)
function updateHash() {
  if (presenterMode) return; const h = '#' + slugs[ui.current]; if (location.hash === h) return;
  try { history.replaceState(history.state, '', h); } catch { /* sandboxed history: skip, deep links still work on load */ }
}
window.addEventListener('hashchange', () => { if (presenterMode) return; const i = slugs.indexOf(location.hash.slice(1)); if (i >= 0 && i !== ui.current) goto(i); });

// ---------- Keyboard, swipe ----------
window.addEventListener('keydown', (e) => {
  if (presenterMode || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return; // presenter console has its own handler
  const t = e.target; const typing = t.closest?.('input, textarea, select, [contenteditable="true"]');
  if (e.key === 'Escape') { closeDrawer(); return; }
  if (layerRoot.childElementCount && !['?'].includes(e.key)) return;
  if (typing && t.type !== 'range') return;
  if (typing && t.type === 'range' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
  const go = { ArrowRight: 'next', PageDown: 'next', ' ': 'next', ArrowLeft: 'prev', PageUp: 'prev' }[e.key];
  if (go) { if (e.key === ' ' && t.closest?.('button, a, [role="button"]')) return; e.preventDefault(); ui[go](); return; }
  if (e.key === 'Home') { e.preventDefault(); goto(0); } else if (e.key === 'End') { e.preventDefault(); goto(chapters.length - 1); }
  else if (e.key === 'f') toggleFullscreen(); else if (e.key === 'p') togglePresenterOverlay(); else if (e.key === 'e') openDrawer('evidence');
  else if (e.key === 'g') openDrawer('glossary'); else if (e.key === 'c') openDrawer('chapters'); else if (e.key === 'm') toggleMotion(); else if (e.key === '?') openDrawer('help');
});
let tStart = null;
window.addEventListener('touchstart', (e) => { if (e.touches.length !== 1 || e.target.closest('.instrument, .drawer, input, #gl')) { tStart = null; return; } tStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() }; }, { passive: true });
window.addEventListener('touchend', (e) => {
  if (!tStart) return; const dx = e.changedTouches[0].clientX - tStart.x, dy = e.changedTouches[0].clientY - tStart.y;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - tStart.t < 700) (dx < 0 ? ui.next : ui.prev)(); tStart = null;
}, { passive: true });

// ---------- Tools ----------
$('#t-chapters').addEventListener('click', () => openDrawer('chapters'));
$('#t-evidence').addEventListener('click', () => openDrawer('evidence'));
$('#t-glossary').addEventListener('click', () => openDrawer('glossary'));
$('#t-help').addEventListener('click', () => openDrawer('help'));
$('#t-full').addEventListener('click', toggleFullscreen);
$('#t-motion').addEventListener('click', toggleMotion);
$('#t-presenter').addEventListener('click', togglePresenterOverlay);
const qBtn = $('#t-quality'); const tiers = ['auto', 'high', 'balanced', 'low']; let tierIdx = tiers.indexOf(tierPref);
const showTier = () => { if (document.body.classList.contains('no-webgl')) { qBtn.textContent = 'Static mode · no WebGL'; qBtn.disabled = true; return; } qBtn.textContent = `Quality: ${tiers[tierIdx]}${tiers[tierIdx] === 'auto' ? ` (${scene.getTier()})` : ''}`; };
qBtn.addEventListener('click', () => { tierIdx = (tierIdx + 1) % tiers.length; const t = tiers[tierIdx]; store.set('bs-tier', t); scene.setTier(t === 'auto' ? autoTier() : t); showTier(); toast(`Rendering quality: ${t}`); });
scene.onTierAuto(() => { if (tiers[tierIdx] === 'auto') showTier(); });
showTier();
function syncMotionBtn() { $('#t-motion').setAttribute('aria-pressed', String(ui.reduced)); }
function toggleMotion() { ui.reduced = !ui.reduced; store.set('bs-reduced', ui.reduced ? '1' : '0'); scene.setReduced(ui.reduced); syncMotionBtn(); toast(ui.reduced ? 'Reduced motion on: camera moves and fades are instant' : 'Full motion on'); }
syncMotionBtn();
reducedQuery.addEventListener('change', (e) => { if (store.get('bs-reduced') === null) { ui.reduced = e.matches; scene.setReduced(ui.reduced); syncMotionBtn(); } });
function toggleFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement) (el.requestFullscreen?.() ?? Promise.reject()).catch(() => toast('Fullscreen is not available in this view'));
  else document.exitFullscreen?.();
}
document.addEventListener('fullscreenchange', () => { $('#t-full').textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen'; });

let toastTimer = 0;
function toast(msg) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
}

// ---------- Drawers ----------
let lastFocus = null;
function openDrawer(kind) {
  closeDrawer(true); lastFocus = document.activeElement;
  const c = chapters[ui.current];
  let title = '', body = '';
  if (kind === 'evidence') {
    const meta = CHAPTER_META[ui.current];
    title = `Evidence · ${String(ui.current + 1).padStart(2, '0')} ${shortTitle(c.story.title)}`;
    body = `<p class="src">Canonical source: ${esc(model.source.repo)} · ${esc(model.source.branch)} @ ${esc(model.source.commit.slice(0, 12))} · manifest ${esc(model.source.manifest_verified)}</p>
      <div><h3 style="font-size:var(--fs-xs);letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:0 0 6px">Hero metric</h3><p style="margin:0">${esc(c.story.heroValue)}</p><p class="src">${esc(c.story.heroSource)}</p></div>
      <div><h3 style="font-size:var(--fs-xs);letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:0 0 6px">Chapter evidence</h3><p class="src">${esc(c.story.evidence)}</p></div>
      <dl>${meta.metrics.map((id) => model.metrics[id]).filter(Boolean).map((m) => `<div><dt><span class="num" style="color:var(--ice-300)">${esc(m.display_value)}</span> · ${esc(m.label)} ${statusBadge(m.status)}</dt><dd class="src">${esc(m.source)}</dd></div>`).join('')}</dl>
      <p style="font-size:var(--fs-xs);color:var(--muted)">${model.metricList.length} structured metrics, ${model.timeline.length} timeline events, ${model.datasets.length} dataset records, ${model.qa.length} QA records and ${model.mediaCount} repository media references are in the package.</p>`;
  } else if (kind === 'chapters') {
    title = 'Chapters';
    body = `<ol style="margin:0;padding:0;list-style:none;display:grid;gap:4px">${chapters.map((ch, i) => `<li><button class="chip" style="width:100%;justify-content:flex-start;border-radius:6px;padding:10px 12px" data-go="${i}" ${i === ui.current ? 'aria-current="step"' : ''}><span class="num" style="color:var(--faint)">${String(i + 1).padStart(2, '0')}</span> ${esc(ch.story.title)}</button></li>`).join('')}</ol>`;
  } else if (kind === 'glossary') {
    title = 'Reference';
    body = `<div class="tabs" role="tablist"><button class="chip" data-gt="g" aria-pressed="true">Glossary</button><button class="chip" data-gt="s" aria-pressed="false">Sources</button><button class="chip" data-gt="l" aria-pressed="false">Limitations</button></div><div id="gl-body"></div>`;
  } else if (kind === 'help') {
    title = 'Keyboard and presenting';
    const k = [['→  Space  Page Down', 'Next chapter'], ['←  Page Up', 'Previous chapter'], ['Home / End', 'First / last chapter'], ['F', 'Fullscreen'], ['P', 'Speaker notes on this screen'], ['C', 'Chapter list'], ['E', 'Evidence for this chapter'], ['G', 'Glossary, sources, limitations'], ['M', 'Reduce motion'], ['Esc', 'Close panel']];
    body = `<dl>${k.map(([a, b]) => `<div style="display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line);padding-bottom:6px"><dt class="mono">${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <p style="font-size:var(--fs-sm);color:var(--slate-200)">Separate presenter window: open this page's link again in a second window and add <span class="mono">#presenter</span> to the end of the address. Both windows stay in step, and only the presenter window shows speaker notes. On touch screens, swipe left or right outside the panels.</p>
      <p style="font-size:var(--fs-xs);color:var(--muted)">Rendering: ${esc(scene.getTier())} tier · ${Math.round(scene.perf.fps || 0)} fps measured now.</p>`;
  }
  layerRoot.innerHTML = `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="Close"><svg viewBox="0 0 16 16"><path d="M3 3l10 10M13 3 3 13" stroke="currentColor" stroke-width="1.6"/></svg></button></header>${body}</aside>`;
  layerRoot.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeDrawer()));
  layerRoot.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { closeDrawer(); goto(Number(b.dataset.go)); }));
  if (kind === 'glossary') {
    const render = (k) => {
      layerRoot.querySelectorAll('[data-gt]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.gt === k)));
      const el = layerRoot.querySelector('#gl-body');
      if (k === 'g') el.innerHTML = `<dl>${model.glossary.map((g) => `<div><dt>${esc(g.term)}</dt><dd>${esc(g.def)}</dd></div>`).join('')}</dl>`;
      else el.innerHTML = `<pre style="white-space:pre-wrap;font-family:var(--font-mono);font-size:0.72rem;color:var(--slate-300);margin:0">${esc((k === 's' ? model.sources : model.limitations).replace(/\b1[A-Za-z0-9_-]{24,}\b/g, '[private Drive id]'))}</pre>`;
    };
    layerRoot.querySelectorAll('[data-gt]').forEach((b) => b.addEventListener('click', () => render(b.dataset.gt))); render('g');
  }
  const d = layerRoot.querySelector('.drawer');
  gsap.fromTo(d, { x: ui.reduced ? 0 : 40, opacity: 0 }, { x: 0, opacity: 1, duration: ui.reduced ? 0 : 0.32, ease: 'power3.out' }); // opacity, not autoAlpha: a hidden dialog cannot take focus
  d.querySelector('[data-close]').focus();
  d.addEventListener('keydown', (e) => { if (e.key !== 'Tab') return; const f = [...d.querySelectorAll('button, a, [tabindex="0"]')]; if (!f.length) return; const first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } });
}
function closeDrawer(silent) { if (!layerRoot.childElementCount) return; layerRoot.innerHTML = ''; if (!silent) lastFocus?.focus?.(); }

// ---------- Presenter ----------
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('blackstar-atlas-deck') : null;
function broadcast() { channel?.postMessage({ type: 'state', index: ui.current }); }
let overlayOn = false;
function togglePresenterOverlay() {
  overlayOn = !overlayOn; $('#t-presenter').setAttribute('aria-pressed', String(overlayOn));
  if (!overlayOn) { $('#presenter')?.remove(); return; }
  renderPresenter(true);
}
const t0 = Date.now();
function renderPresenter(overlay) {
  let el = $('#presenter'); if (!el) { el = document.createElement('div'); el.id = 'presenter'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Presenter console'); document.body.appendChild(el); }
  const i = Math.max(0, ui.current); const c = chapters[i]; const n = chapters[i + 1];
  el.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:18px;min-width:0">
      <div class="eyebrow"><span class="idx">${String(i + 1).padStart(2, '0')} / 12</span><span class="bar"></span><span>Speaker notes</span></div>
      <h1>${esc(c.story.title)}</h1>
      <p class="notes">${esc(c.story.notes)}</p>
      <p style="color:var(--muted);font-size:var(--fs-sm)"><strong style="color:var(--ivory-warm)">Interaction:</strong> ${esc(c.story.concept)}</p>
    </div>
    <div style="display:flex;flex-direction:column;gap:18px">
      <div class="timer" id="p-timer">00:00</div>
      <div class="row"><button class="btn ghost" id="p-prev">Previous</button><button class="btn" id="p-next">Next</button>${overlay ? '<button class="btn ghost" id="p-close">Close notes</button>' : ''}</div>
      <div><h3 style="font-size:var(--fs-xs);letter-spacing:.14em;text-transform:uppercase;color:var(--muted)">Up next</h3><p style="font-size:var(--fs-lg);margin:4px 0 0">${n ? esc(n.story.title) : 'End of presentation'}</p></div>
      <div><h3 style="font-size:var(--fs-xs);letter-spacing:.14em;text-transform:uppercase;color:var(--muted)">Chapters</h3><ol style="padding-left:20px;margin:6px 0 0;color:var(--slate-300);font-size:var(--fs-sm)">${chapters.map((ch, k) => `<li style="${k === i ? 'color:var(--ice-300)' : ''}">${esc(shortTitle(ch.story.title))}</li>`).join('')}</ol></div>
    </div>`;
  const send = (d) => { if (presenterMode) channel?.postMessage({ type: 'goto', index: Math.min(11, Math.max(0, i + d)) }); else goto(i + d); };
  $('#p-prev', el).addEventListener('click', () => send(-1)); $('#p-next', el).addEventListener('click', () => send(1));
  $('#p-close', el)?.addEventListener('click', togglePresenterOverlay);
}
setInterval(() => { const el = $('#p-timer'); if (!el) return; const s = Math.floor((Date.now() - t0) / 1000); el.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }, 1000);

if (channel) channel.onmessage = (e) => {
  const m = e.data || {};
  if (presenterMode && m.type === 'state') { ui.current = m.index; renderPresenter(false); }
  if (!presenterMode && m.type === 'goto') goto(m.index);
  if (!presenterMode && m.type === 'hello') broadcast();
};
const _goto = goto;
// keep overlay notes in step with navigation
const origUpdateRail = updateRail;

// ---------- Start ----------
if (presenterMode) {
  $('#app').hidden = true; $('#intro').hidden = true; $('#veil').hidden = true; $('#gl').hidden = true;
  ui.current = 0; renderPresenter(false); channel?.postMessage({ type: 'hello' });
  window.addEventListener('keydown', (e) => { if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); channel?.postMessage({ type: 'goto', index: Math.min(11, ui.current + 1) }); } if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); channel?.postMessage({ type: 'goto', index: Math.max(0, ui.current - 1) }); } });
} else {
  const startIdx = Math.max(0, slugs.indexOf(location.hash.slice(1)));
  const intro = $('#intro');
  if (ui.reduced || startIdx !== 0) { intro.hidden = true; ui.firstEntry = startIdx === 0 ? ui.firstEntry : false; }
  else gsap.timeline().fromTo(intro, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8 }).to(intro, { autoAlpha: 0, duration: 0.8, delay: 1.2, onComplete: () => { intro.hidden = true; } });
  goto(startIdx, { instant: true });
  // notes overlay follows navigation
  new MutationObserver(() => { if (overlayOn) renderPresenter(true); }).observe($('#counter'), { childList: true, characterData: true, subtree: true });
}
window.__deck = { goto, ui, scene, model };
void _goto; void origUpdateRail;
