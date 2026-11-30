// Typed content model built directly from the canonical Presentation Content Package (PCP), pinned at
// docs/presentation-package @ b6bf0e02034de35e68fcffa344b9129ef76fbc3b (manifest verified 21/21 SHA-256).
// Nothing here restates a number by hand: chapters, metrics, events, datasets, QA, team and roadmap come from pcp.json.

export const STATUS_LABEL = {
  LIVE_PUBLIC: 'Live public', VERIFIED_STAGING: 'Verified staging', VERIFIED_LOCAL: 'Verified local', VERIFIED_CI: 'Verified CI',
  ARCHIVED_VERIFIED: 'Archived · verified', IMPLEMENTED_NOT_RELEASED: 'Built · not released', PENDING: 'Pending', DEFERRED: 'Deferred', NOT_DONE: 'Not done',
};

/** Parse 01_STORY_ARC.md into 12 chapter records. */
export function parseStoryArc(md) {
  const parts = md.split(/\n## /).slice(1);
  return parts.map((block) => {
    const head = block.split('\n')[0];
    const m = head.match(/^(\d+)\.\s+(.*)$/);
    const field = (name) => { const r = block.match(new RegExp(`\\*\\*${name}:\\*\\*\\s*([^\\n]*)`)); return r ? r[1].trim() : ''; };
    const pts = []; const pm = block.match(/\*\*Supporting points:\*\*\n([\s\S]*?)\n\n/);
    if (pm) pm[1].split('\n').forEach((l) => { const t = l.replace(/^-\s*/, '').trim(); if (t) pts.push(t); });
    const heroRaw = field('Hero metric'); const [heroValue, heroSource] = heroRaw.split(' — ');
    return {
      num: m ? m[1] : '', title: m ? m[2] : head, key: field('Key message'), heroValue: (heroValue || '').trim(), heroSource: (heroSource || '').trim(),
      points: pts, heroMedia: field('Hero media'), concept: field('Interactive concept'), notes: field('Speaker notes'), evidence: field('Evidence'),
    };
  });
}

/** Parse a markdown pipe table into row objects. */
export function parseTable(md) {
  const lines = md.split('\n').filter((l) => l.trim().startsWith('|'));
  if (lines.length < 2) return [];
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const head = cells(lines[0]);
  return lines.slice(2).map((l) => Object.fromEntries(cells(l).map((c, i) => [head[i], c])));
}

/** Parse "- **Term:** definition" glossary lines. */
export function parseGlossary(md) {
  return md.split('\n').filter((l) => l.startsWith('- **')).map((l) => {
    const m = l.match(/^- \*\*(.+?):\*\*\s*(.*)$/); return m ? { term: m[1], def: m[2] } : null;
  }).filter(Boolean);
}

export function buildModel(pcp, media) {
  const chapters = parseStoryArc(pcp['01_STORY_ARC']);
  const metrics = Object.fromEntries(pcp['02_METRICS'].metrics.map((x) => [x.id, x]));
  return {
    source: pcp._source,
    chapters,
    metrics,
    metricList: pcp['02_METRICS'].metrics,
    timeline: pcp['03_TIMELINE'].events,
    architecture: pcp['04_ARCHITECTURE'],
    datasets: pcp['05_DATA_ATLAS'].dataset_records,
    dataTotals: pcp['05_DATA_ATLAS'].totals,
    qa: pcp['06_QUALITY_EVIDENCE'].tests,
    team: pcp['07_TEAM'].team,
    owner: pcp['07_TEAM'].owner,
    features: pcp['14_FEATURES'].features,
    jobs: pcp['15_CLOUD_JOBS'].jobs,
    cost: pcp['15_CLOUD_JOBS'].cost,
    roadmap: parseTable(pcp['09_RISKS_AND_ROADMAP']),
    glossary: parseGlossary(pcp['10_GLOSSARY']),
    sources: pcp['12_SOURCES'],
    history: pcp['13_ENGINEERING_HISTORY'],
    limitations: pcp['17_DELIVERY_LIMITATIONS'],
    summary: pcp['00_EXECUTIVE_SUMMARY'],
    mediaCount: pcp['08_MEDIA_INDEX_SUMMARY'].count,
    media: Object.fromEntries(media.map((m) => [m.id, m])),
  };
}

/** Chapter slugs (hash routes) and the metric ids each chapter cites in its evidence drawer. */
export const CHAPTER_META = [
  { slug: 'vision', metrics: ['public_http', '2d_error', '3d_error', '3d_admitted', 'agents'] },
  { slug: 'earth2d', metrics: ['2d_offset', '2d_scale', '2d_error'] },
  { slug: 'evolution', metrics: ['agents', 'transcript_pages', 'omega_2d', 'omega_rows', 'omega_registry'] },
  { slug: 'data', metrics: ['planet_bytes', 'planet_parts', 'overture_objects', 'overture_bytes', 'cell_members', 'cell_bytes', 'c_archive_bytes', 'bc_subtotal', 'z10', 'z6', 'naturalearth'] },
  { slug: 'fireharmonics', metrics: ['public_http', '2d_error'] },
  { slug: 'streets', metrics: ['2d_error', 'z10', 'planet_bytes'] },
  { slug: 'earth3d', metrics: ['dynamic_buildings', 'nicosia', 'zurich', 'hobart', 'terrain_samples', 'terrain_p50', 'terrain_p95', '3d_admitted', '3d_error'] },
  { slug: 'trust', metrics: ['terrain_seams', 'terrain_reencoded', 'terrain_preserved', 'c_no_source'] },
  { slug: 'cloud', metrics: ['b_transfer', 'packet_b', 'packet_c', 'gpu_b', 'gpu_c', 'c_units', '3dbag_files', 'dispatch'] },
  { slug: 'release', metrics: ['public_http', 'vitest', 'atlas_layers', 'build_tar', 'worker_files', 'worker_size', 'worker_gzip', 'backend_pass', 'backend_skip', 'range_pass', 'range_skip'] },
  { slug: 'experiments', metrics: ['ml_trials', 'ml_reject', 'ml_calibration', 'vitest', 'backend_pass'] },
  { slug: 'roadmap', metrics: ['3d_admitted', 'mapterhorn_metadata', 'bpart_metadata', 'building_listed', 'building_expected', 'landcover_expected'] },
];

export function fmtBytes(n) {
  if (n == null) return '—';
  const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; let v = n;
  while (v >= 1000 && i < u.length - 1) { v /= 1000; i++; }
  return `${v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)} ${u[i]}`;
}
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const statusBadge = (s) => s ? `<span class="status s-${esc(s)}">${esc(STATUS_LABEL[s] || s)}</span>` : '';
