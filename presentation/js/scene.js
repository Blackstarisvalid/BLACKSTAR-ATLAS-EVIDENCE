// Persistent WebGL observatory for the BLACKSTAR ATLAS presentation.
// One renderer, one canvas, one camera rig for all twelve chapters. Chapters ask for views, layers and demos;
// they never create or destroy the canvas.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const DEG = Math.PI / 180;
const ICE = new THREE.Color('#9AD4FF');
const BEACON = new THREE.Color('#4FA3EE');
const IVORY = new THREE.Color('#F6F1E6');
const SYNTH = new THREE.Color('#CCB8FF');
const CAUTION = new THREE.Color('#FFD07A');

/** Same convention as three's SphereGeometry UVs: lon 0 at +X, east toward -Z. */
export function latLngToVec3(lat, lng, r = 1) {
  const la = lat * DEG, lo = lng * DEG;
  return new THREE.Vector3(Math.cos(la) * Math.cos(lo) * r, Math.sin(la) * r, -Math.cos(la) * Math.sin(lo) * r);
}

export const TIERS = {
  high: { dpr: 2, seg: 160, stars: 9000, bloom: true },
  balanced: { dpr: 1.5, seg: 112, stars: 6000, bloom: false },
  low: { dpr: 1, seg: 72, stars: 3000, bloom: false },
};

export function autoTier() {
  const mem = navigator.deviceMemory ?? 8;
  const w = Math.min(window.innerWidth, window.innerHeight * 1.8);
  if (mem <= 2 || w < 420) return 'low';
  if (mem <= 4 || window.innerWidth < 900) return 'balanced';
  return 'high';
}

export function createScene(canvas, { tier = 'high', reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: tier !== 'low', powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) throw new Error('WebGL2 unavailable');
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#03060C');
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 600);
  camera.position.set(0, 0, 60);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
  controls.minDistance = 1.35; controls.maxDistance = 16; controls.rotateSpeed = 0.5; controls.zoomSpeed = 0.6;
  controls.enabled = false;

  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (url, srgb) => { const t = loader.load(url); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, maxAniso); return t; };
  const dayTex = tex('tex/earth-day.jpg', true);
  const waterTex = tex('tex/earth-water.png');
  const topoTex = tex('tex/earth-topology.jpg');

  // ---------- Lighting ----------
  const sun = new THREE.DirectionalLight(0xffffff, 1.55);
  sun.position.set(4, 1.6, 5);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xb9d8ff, 0x0a1222, 1.05));

  // ---------- Earth (tilt > spin > meshes) ----------
  const earthRoot = new THREE.Group(); // tilt (lat)
  const spin = new THREE.Group();      // spin (lng)
  earthRoot.add(spin); scene.add(earthRoot);
  const settings = TIERS[tier];
  let earthGeo = new THREE.SphereGeometry(1, settings.seg, settings.seg / 2);
  const earthMat = new THREE.MeshPhongMaterial({ map: dayTex, specularMap: waterTex, specular: new THREE.Color('#2b4f73'), shininess: 22, bumpMap: topoTex, bumpScale: 2.2 });
  const earth = new THREE.Mesh(earthGeo, earthMat);
  spin.add(earth);

  const fresnelVert = `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`;
  const atmoMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: ICE.clone() }, uOpacity: { value: 1 } },
    vertexShader: fresnelVert,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying vec3 vN; varying vec3 vV;
      void main(){ float d = dot(vN, vV); float i = pow(clamp(0.78 + d, 0.0, 1.0), 5.0); gl_FragColor = vec4(uColor * i * 1.35, i * uOpacity); }`,
    side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(1.12, 96, 48), atmoMat);
  earthRoot.add(atmosphere);
  const rimMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#7fc3ff') }, uOpacity: { value: 1 } },
    vertexShader: fresnelVert,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1.0 - clamp(dot(vN, vV), 0.0, 1.0), 2.6); gl_FragColor = vec4(uColor, f * 0.85 * uOpacity); }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
  const rim = new THREE.Mesh(new THREE.SphereGeometry(1.004, 96, 48), rimMat);
  earthRoot.add(rim);

  // Borders (Natural Earth 1:110m via world-atlas), drawn as one LineSegments object.
  const borderMat = new THREE.LineBasicMaterial({ color: ICE, transparent: true, opacity: 0.42, depthWrite: false });
  const borders = new THREE.LineSegments(new THREE.BufferGeometry(), borderMat);
  borders.renderOrder = 2; spin.add(borders);
  fetch('data/countries-110m.json').then((r) => r.json()).then((topo) => {
    const mesh = window.topojson.mesh(topo, topo.objects.countries);
    const pts = [];
    for (const line of mesh.coordinates) {
      for (let i = 1; i < line.length; i++) {
        const a = latLngToVec3(line[i - 1][1], line[i - 1][0], 1.0022), b = latLngToVec3(line[i][1], line[i][0], 1.0022);
        pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    }
    borders.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  }).catch(() => { /* borders are decorative context; the globe remains usable */ });

  // Graticule (15°), anatomy layer only.
  const gPts = [];
  for (let lat = -75; lat <= 75; lat += 15) for (let lng = -180; lng < 180; lng += 3) {
    const a = latLngToVec3(lat, lng, 1.003), b = latLngToVec3(lat, lng + 3, 1.003); gPts.push(a.x, a.y, a.z, b.x, b.y, b.z);
  }
  for (let lng = -180; lng < 180; lng += 15) for (let lat = -84; lat < 84; lat += 3) {
    const a = latLngToVec3(lat, lng, 1.003), b = latLngToVec3(lat + 3, lng, 1.003); gPts.push(a.x, a.y, a.z, b.x, b.y, b.z);
  }
  const graticule = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gPts, 3)),
    new THREE.LineBasicMaterial({ color: BEACON, transparent: true, opacity: 0.0, depthWrite: false }));
  graticule.visible = false; spin.add(graticule);

  // ---------- Stars ----------
  let stars = makeStars(settings.stars);
  scene.add(stars);
  function makeStars(n) {
    const pos = new Float32Array(n * 3), size = new Float32Array(n), tint = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = 90 + Math.random() * 120;
      const s = Math.sqrt(1 - u * u);
      pos[i * 3] = s * Math.cos(th) * r; pos[i * 3 + 1] = u * r; pos[i * 3 + 2] = s * Math.sin(th) * r;
      size[i] = Math.pow(Math.random(), 7) * 3.2 + 0.55; tint[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPx: { value: renderer.getPixelRatio() }, uOpacity: { value: 1 } },
      vertexShader: `attribute float aSize; attribute float aTint; uniform float uTime; uniform float uPx; varying float vT; varying float vA;
        void main(){ vT = aTint; vec4 mv = modelViewMatrix*vec4(position,1.0); vA = 0.75 + 0.25*sin(uTime*0.6 + aTint*40.0);
          gl_PointSize = aSize * uPx; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float uOpacity; varying float vT; varying float vA;
        void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard;
          vec3 col = mix(vec3(0.72,0.84,1.0), vec3(1.0,0.95,0.86), vT); float a = smoothstep(0.5, 0.0, d) * vA * uOpacity;
          gl_FragColor = vec4(col, a); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    return new THREE.Points(g, m);
  }

  // ---------- Markers ----------
  const markers = new Map();
  const markerGroup = new THREE.Group(); spin.add(markerGroup);
  function addMarker(id, lat, lng, color = ICE) {
    const g = new THREE.Group();
    const p = latLngToVec3(lat, lng, 1.006);
    g.position.copy(p); g.lookAt(p.clone().multiplyScalar(2));
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.009, 24), new THREE.MeshBasicMaterial({ color: IVORY, transparent: true, depthWrite: false }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.024, 48), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    g.add(dot, ring); g.visible = false; g.userData = { ring, t0: Math.random() * 3 };
    markerGroup.add(g); markers.set(id, g);
  }
  const CITIES = {
    london: [51.5072, -0.1276], sydney: [-33.8688, 151.2093], lagos: [6.5244, 3.3792],
    nicosia: [35.1856, 33.3823], zurich: [47.3769, 8.5417], hobart: [-42.8821, 147.3272], edinburgh: [55.9533, -3.1883],
  };
  for (const [id, [la, lo]] of Object.entries(CITIES)) addMarker(id, la, lo);
  function setMarkers(ids = []) { for (const [id, m] of markers) m.visible = ids.includes(id); }

  // ---------- Earth2D morph (sphere -> scale-matched Web Mercator around an anchor) ----------
  const morphUniforms = { map: { value: dayTex }, uT: { value: 0 }, uLat0: { value: 51.5072 * DEG }, uLng0: { value: -0.1276 * DEG }, uOpacity: { value: 1 }, uGrid: { value: 0 } };
  const morph = new THREE.Mesh(new THREE.PlaneGeometry(2, 1, 360, 180), new THREE.ShaderMaterial({
    uniforms: morphUniforms,
    vertexShader: `
      uniform float uT, uLat0, uLng0; varying vec2 vUv; varying float vShade; varying vec2 vMerc;
      const float PI = 3.141592653589793;
      void main(){
        vUv = uv;
        float lng = (uv.x * 2.0 - 1.0) * PI; float lat = (uv.y - 0.5) * PI;
        vec3 p = vec3(cos(lat)*cos(lng), sin(lat), -cos(lat)*sin(lng));
        float a = -0.5*PI - uLng0;
        mat3 Ry = mat3(cos(a),0.0,-sin(a), 0.0,1.0,0.0, sin(a),0.0,cos(a));
        mat3 Rx = mat3(1.0,0.0,0.0, 0.0,cos(uLat0),sin(uLat0), 0.0,-sin(uLat0),cos(uLat0));
        vec3 ps = Rx * (Ry * p);
        float dl = mod(lng - uLng0 + PI, 2.0*PI) - PI;
        float latc = clamp(lat, -1.4844, 1.4844);
        float my = log(tan(PI*0.25 + latc*0.5)) - log(tan(PI*0.25 + uLat0*0.5));
        float k = cos(uLat0);                       // scale match at the anchor: R * cos(lat0)
        vec3 pp = vec3(dl * k, my * k, 1.0);
        vMerc = vec2(dl, my);
        vec3 pos = mix(ps, pp, uT);
        vShade = mix(max(dot(normalize(ps), normalize(vec3(0.55,0.25,0.8))), 0.0) * 0.55 + 0.6, 1.0, uT);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform float uOpacity; uniform float uGrid; varying vec2 vUv; varying float vShade; varying vec2 vMerc;
      void main(){
        vec3 c = texture2D(map, vUv).rgb * vShade;
        vec2 tile = vMerc * (16.0 / 6.283185307);       // z4 tile lattice in Mercator space
        vec2 g = abs(fract(tile) - 0.5);
        float line = 1.0 - smoothstep(0.47, 0.5, max(g.x, g.y));
        c = mix(c, vec3(0.62,0.83,1.0), (1.0 - line) * 0.55 * uGrid);
        gl_FragColor = vec4(c, uOpacity);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide, transparent: true,
  }));
  morph.visible = false; scene.add(morph);
  const anchor = new THREE.Group();
  const anchorRing = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.036, 64), new THREE.MeshBasicMaterial({ color: '#FFD07A', transparent: true, depthWrite: false, depthTest: false }));
  const anchorDot = new THREE.Mesh(new THREE.CircleGeometry(0.008, 24), new THREE.MeshBasicMaterial({ color: '#F6F1E6', depthTest: false }));
  anchor.add(anchorRing, anchorDot); anchor.position.set(0, 0, 1.012); anchor.renderOrder = 10; anchor.visible = false; scene.add(anchor);

  // ---------- Planet archive ring (38 byte-proportional parts) ----------
  const ringGroup = new THREE.Group(); ringGroup.visible = false; scene.add(ringGroup);
  const PARTS = [];
  { let off = 0; const D = 268435456, B = 8589934592;
    for (let i = 0; i < 22; i++) { PARTS.push({ owner: 'D', offset: off, bytes: D }); off += D; }
    for (let i = 0; i < 15; i++) { PARTS.push({ owner: 'B', offset: off, bytes: B }); off += B; }
    PARTS.push({ owner: 'B', offset: off, bytes: 139816078848 - off }); }
  const TOTAL = 139816078848;
  const ringMeshes = [];
  { let acc = 0;
    PARTS.forEach((p, i) => {
      const a0 = (acc / TOTAL) * Math.PI * 2, a1 = ((acc + p.bytes) / TOTAL) * Math.PI * 2; acc += p.bytes;
      const gap = p.owner === 'D' ? 0.0015 : 0.008;
      const geo = new THREE.RingGeometry(1.5, 1.62, Math.max(4, Math.round((a1 - a0) * 60)), 1, a0 + gap, Math.max(0.0008, a1 - a0 - gap * 2));
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: p.owner === 'D' ? '#FFD07A' : '#4FA3EE', transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false }));
      m.userData = { part: p, index: i }; ringGroup.add(m); ringMeshes.push(m);
    });
  }
  ringGroup.rotation.x = -1.18; ringGroup.rotation.z = 0.32;

  // ---------- Earth3D lab diorama (illustration) ----------
  const lab = new THREE.Group(); lab.position.set(40, 0, 0); lab.visible = false; scene.add(lab);
  const labLight = new THREE.DirectionalLight(0xfff4e0, 1.6); labLight.position.set(46, 9, 6); labLight.target = lab; scene.add(labLight); labLight.visible = false;
  const N = 72, SIZE = 4;
  const noise = (x, z) => 0.6 * _noise(x, z);
  const _noise = (x, z) => 0.55 * Math.sin(x * 0.9 + 0.4) * Math.cos(z * 0.7) + 0.22 * Math.sin(x * 2.3 + z * 1.7) + 0.08 * Math.cos(x * 5.1 - z * 3.3);
  function makeTile(x0) {
    const g = new THREE.PlaneGeometry(SIZE, SIZE, N, N); g.rotateX(-Math.PI / 2); g.translate(x0 + SIZE / 2, 0, 0);
    const m = new THREE.MeshStandardMaterial({ color: '#2a3a59', roughness: 0.92, metalness: 0.0, flatShading: false });
    const mesh = new THREE.Mesh(g, m); mesh.userData.base = g.attributes.position.array.slice(); lab.add(mesh); return mesh;
  }
  const tileA = makeTile(-SIZE), tileB = makeTile(0);
  const wire = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(SIZE * 2, 0.001, SIZE)), new THREE.LineBasicMaterial({ color: ICE, transparent: true, opacity: 0.25 }));
  wire.position.y = -0.9; lab.add(wire);
  const seamLine = new THREE.Mesh(new THREE.PlaneGeometry(0.02, SIZE), new THREE.MeshBasicMaterial({ color: '#FFD07A', transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthTest: false }));
  seamLine.rotation.x = -Math.PI / 2; seamLine.position.set(0, 0.9, 0); lab.add(seamLine);
  const labState = { seam: 0, foundation: 1, withhold: 1 };
  const hTrue = (x, z) => noise(x, z);
  function terrainH(x, z) { // with the seam defect blended in by labState.seam
    let h = hTrue(x, z);
    if (x > 0) h += labState.seam * (0.34 + 0.12 * Math.sin(z * 2.1)); // per-tile mean fill: tile B shifted
    return h;
  }
  function rebuildTerrain() {
    for (const t of [tileA, tileB]) {
      const a = t.geometry.attributes.position, base = t.userData.base;
      for (let i = 0; i < a.count; i++) { const x = base[i * 3], z = base[i * 3 + 2]; a.array[i * 3 + 1] = terrainH(x, z); }
      a.needsUpdate = true; t.geometry.computeVertexNormals();
    }
    seamLine.material.opacity = labState.seam * 0.9;
  }
  // Buildings: features of 3–6 rings; some estimated heights; one missing-ground patch.
  const BLD = [];
  { let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let f = 0; f < 46; f++) {
      const cx = -3.6 + rnd() * 7.2, cz = -1.7 + rnd() * 3.4, n = 3 + Math.floor(rnd() * 4);
      for (let k = 0; k < n; k++) {
        const x = cx + (rnd() - 0.5) * 0.9, z = cz + (rnd() - 0.5) * 0.9;
        if (Math.abs(x) > 3.85 || Math.abs(z) > 1.9) continue;
        const w = 0.08 + rnd() * 0.12, d = 0.08 + rnd() * 0.12, h = 0.08 + Math.pow(rnd(), 2) * 0.55;
        BLD.push({ x, z, w, d, h, feature: f, cx, cz, estimated: rnd() < 0.38, missing: x > 1.4 && x < 2.6 && z > -0.2 && z < 1.2 });
      }
    } }
  const bldMat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.05 });
  const bldGeo = new THREE.BoxGeometry(1, 1, 1); bldGeo.translate(0, 0.5, 0);
  const buildings = new THREE.InstancedMesh(bldGeo, bldMat, BLD.length); lab.add(buildings);
  BLD.forEach((b, i) => buildings.setColorAt(i, b.estimated ? SYNTH : IVORY));
  const missingPatch = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.4), new THREE.MeshBasicMaterial({ color: '#FFD07A', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  missingPatch.rotation.x = -Math.PI / 2; missingPatch.position.set(2.0, 0.75, 0.5); lab.add(missingPatch);
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
  function layoutBuildings() {
    BLD.forEach((b, i) => {
      const ringBase = Math.min(terrainH(b.x - b.w / 2, b.z - b.d / 2), terrainH(b.x + b.w / 2, b.z - b.d / 2), terrainH(b.x - b.w / 2, b.z + b.d / 2), terrainH(b.x + b.w / 2, b.z + b.d / 2));
      const featureBase = terrainH(b.cx, b.cz);
      let base = THREE.MathUtils.lerp(featureBase, ringBase, labState.foundation);
      let scale = 1;
      if (b.missing) { base = THREE.MathUtils.lerp(0.0, base, 0); scale = 1 - labState.withhold; }
      tmpP.set(b.x, base, b.z); tmpS.set(b.w, Math.max(0.0001, b.h * scale), b.d);
      tmpM.compose(tmpP, tmpQ, tmpS); buildings.setMatrixAt(i, tmpM);
    });
    buildings.instanceMatrix.needsUpdate = true; if (buildings.instanceColor) buildings.instanceColor.needsUpdate = true;
    missingPatch.material.opacity = 0.08 + 0.18 * labState.withhold;
  }
  rebuildTerrain(); layoutBuildings();

  // ---------- Post-processing (restrained bloom, high tier only) ----------
  let composer = null, bloom = null;
  function setupComposer() {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.6, 0.86);
    composer.addPass(bloom); composer.addPass(new OutputPass());
  }

  // ---------- Camera rig ----------
  const rig = { x: 0, y: 0, z: 60, tx: 0, ty: 0, tz: 0, lat: 20, lng: 10 };
  let rigActive = true, userOrbit = false, autoSpin = 0;
  function applyRig() {
    camera.position.set(rig.x, rig.y, rig.z); camera.lookAt(rig.tx, rig.ty, rig.tz);
    earthRoot.rotation.x = rig.lat * DEG; spin.rotation.y = -Math.PI / 2 - rig.lng * DEG;
  }
  applyRig();
  let tl = null;
  function captureRig() { rig.x = camera.position.x; rig.y = camera.position.y; rig.z = camera.position.z; const t = controls.target; rig.tx = t.x; rig.ty = t.y; rig.tz = t.z; }
  /** Tween the rig to a view; resolves when done. Rapid calls kill the previous tween (no corrupted state). */
  function flyTo(view, duration = 1.6) {
    if (userOrbit) captureRig();
    controls.enabled = false; userOrbit = false; rigActive = true;
    if (tl) tl.kill();
    const d = reduced ? 0 : duration;
    const target = { ...view };
    // shortest path in longitude
    if (target.lng !== undefined) { let dl = target.lng - rig.lng; dl = ((dl + 540) % 360) - 180; target.lng = rig.lng + dl; }
    return new Promise((res) => {
      tl = window.gsap.to(rig, { ...target, duration: d, ease: 'power3.inOut', onComplete: res, onInterrupt: res });
    });
  }
  function enableOrbit(on, minD = 1.35, maxD = 16) {
    if (on) { controls.target.set(rig.tx, rig.ty, rig.tz); camera.position.set(rig.x, rig.y, rig.z); controls.minDistance = minD; controls.maxDistance = maxD; controls.update(); }
    controls.enabled = on; userOrbit = on; rigActive = !on;
  }
  controls.addEventListener('start', () => { if (controls.enabled) { userOrbit = true; rigActive = false; if (tl) tl.kill(); } });

  // ---------- Layers ----------
  const layerState = { surface: 1, atmosphere: 1, borders: 1, stars: 1, graticule: 0, lighting: 1 };
  function setLayer(name, on, dur = 0.6) {
    layerState[name] = on ? 1 : 0;
    const d = reduced ? 0 : dur; const g = window.gsap;
    if (name === 'surface') { earth.visible = true; g.to(earthMat, { opacity: on ? 1 : 0.06, duration: d, onStart: () => { earthMat.transparent = true; } }); }
    if (name === 'atmosphere') { g.to(atmoMat.uniforms.uOpacity, { value: on ? 1 : 0, duration: d }); g.to(rimMat.uniforms.uOpacity, { value: on ? 1 : 0, duration: d }); }
    if (name === 'borders') g.to(borderMat, { opacity: on ? 0.42 : 0, duration: d });
    if (name === 'stars') g.to(stars.material.uniforms.uOpacity, { value: on ? 1 : 0, duration: d });
    if (name === 'graticule') { graticule.visible = true; g.to(graticule.material, { opacity: on ? 0.35 : 0, duration: d, onComplete: () => { graticule.visible = !!layerState.graticule; } }); }
    if (name === 'lighting') g.to(sun, { intensity: on ? 1.55 : 0.0, duration: d });
  }
  function explode(on) {
    const d = reduced ? 0 : 1.2; const g = window.gsap;
    g.to(atmosphere.scale, { x: on ? 1.5 : 1, y: on ? 1.5 : 1, z: on ? 1.5 : 1, duration: d, ease: 'power3.inOut' });
    g.to(rim.scale, { x: on ? 1.26 : 1, y: on ? 1.26 : 1, z: on ? 1.26 : 1, duration: d, ease: 'power3.inOut' });
    g.to(borders.scale, { x: on ? 1.13 : 1, y: on ? 1.13 : 1, z: on ? 1.13 : 1, duration: d, ease: 'power3.inOut' });
    g.to(graticule.scale, { x: on ? 1.36 : 1, y: on ? 1.36 : 1, z: on ? 1.36 : 1, duration: d, ease: 'power3.inOut' });
  }

  // ---------- Modes ----------
  let mode = 'earth'; let morphBase = 3.9;
  function setMode(next) {
    if (next === 'morph' && mode !== 'morph') morphBase = rig.z;
    mode = next;
    earthRoot.visible = next === 'earth' || next === 'ring';
    morph.visible = next === 'morph'; anchor.visible = next === 'morph';
    ringGroup.visible = next === 'ring';
    lab.visible = next === 'lab'; labLight.visible = next === 'lab';
    if (next !== 'morph') morphUniforms.uT.value = 0;
  }
  function setMorphAnchor(lat, lng) { morphUniforms.uLat0.value = lat * DEG; morphUniforms.uLng0.value = lng * DEG; }
  let morphTween = null;
  function morphTo(t, duration = 2.2) {
    if (morphTween) morphTween.kill();
    const d = reduced ? 0 : duration; const g = window.gsap;
    morphTween = g.timeline();
    morphTween.to(morphUniforms.uT, { value: t, duration: d, ease: 'power2.inOut' }, 0)
      .to(morphUniforms.uGrid, { value: t > 0.5 ? 1 : 0, duration: d * 0.6, ease: 'power1.inOut' }, t > 0.5 ? d * 0.45 : 0)
      .to(rig, { z: morphBase * (1 - 0.42 * t), duration: d, ease: 'power2.inOut' }, 0);
    return morphTween;
  }
  function getMorph() { return morphUniforms.uT.value; }

  function setLab(key, value, dur = 1.1) {
    const d = reduced ? 0 : dur;
    window.gsap.to(labState, { [key]: value, duration: d, ease: 'power2.inOut', onUpdate: () => { if (key === 'seam') rebuildTerrain(); layoutBuildings(); } });
  }

  let ringAnim = null;
  function reconstructRing() {
    if (ringAnim) ringAnim.kill();
    const g = window.gsap; ringAnim = g.timeline();
    ringMeshes.forEach((m, i) => {
      m.material.opacity = 0; m.scale.setScalar(1.25);
      ringAnim.to(m.material, { opacity: 0.92, duration: reduced ? 0 : 0.35 }, reduced ? 0 : i * 0.05)
        .to(m.scale, { x: 1, y: 1, z: 1, duration: reduced ? 0 : 0.5, ease: 'power3.out' }, reduced ? 0 : i * 0.05);
    });
    return ringAnim;
  }

  // ---------- Picking (ring parts) ----------
  const raycaster = new THREE.Raycaster(); const ndc = new THREE.Vector2(); let hoverCb = null;
  canvas.addEventListener('pointermove', (e) => {
    if (!hoverCb || mode !== 'ring') return;
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(ringMeshes, false)[0];
    ringMeshes.forEach((m) => m.material.color.set(m.userData.part.owner === 'D' ? '#FFD07A' : '#4FA3EE'));
    if (hit) { hit.object.material.color.set('#F6F1E6'); hoverCb({ ...hit.object.userData, x: e.clientX, y: e.clientY }); } else hoverCb(null);
  });

  // ---------- Quality ----------
  let tierName = tier;
  function setTier(next) {
    tierName = next; const s = TIERS[next];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, s.dpr));
    if (earthGeo.parameters.widthSegments !== s.seg) { const old = earthGeo; earthGeo = new THREE.SphereGeometry(1, s.seg, s.seg / 2); earth.geometry = earthGeo; old.dispose(); }
    if (stars.geometry.attributes.position.count !== s.stars) { scene.remove(stars); stars.geometry.dispose(); stars.material.dispose(); stars = makeStars(s.stars); scene.add(stars); }
    stars.material.uniforms.uPx.value = renderer.getPixelRatio();
    if (s.bloom && !composer) setupComposer();
    resize();
  }
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (composer) { composer.setSize(w, h); composer.setPixelRatio(renderer.getPixelRatio()); }
  }
  window.addEventListener('resize', resize);
  setTier(tier);

  // ---------- Loop ----------
  let last = performance.now(), frames = 0, acc = 0, slow = 0, running = true;
  const perf = { fps: 0, frameMs: 0 };
  function tick(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    stars.material.uniforms.uTime.value = now / 1000;
    if (autoSpin && rigActive && !reduced) rig.lng += autoSpin * dt;
    if (rigActive) applyRig(); else { controls.update(); earthRoot.rotation.x = rig.lat * DEG; spin.rotation.y = -Math.PI / 2 - rig.lng * DEG; }
    for (const m of markers.values()) if (m.visible) { const s = 1 + 0.5 * ((now / 1000 + m.userData.t0) % 1.6) / 1.6; m.userData.ring.scale.setScalar(s); m.userData.ring.material.opacity = 1 - (s - 1) / 0.5; }
    anchorRing.scale.setScalar(1 + 0.12 * Math.sin(now / 300));
    if (mode === 'morph') { anchor.position.z = 1.012; }
    if (composer && TIERS[tierName].bloom) composer.render(); else renderer.render(scene, camera);
    frames++; acc += dt;
    if (acc >= 1) { perf.fps = frames / acc; perf.frameMs = (acc / frames) * 1000; frames = 0; acc = 0;
      if (perf.fps < 40 && tierName === 'high' && ++slow >= 3) { setTier('balanced'); slow = 0; onTierAuto?.('balanced'); } }
  }
  let onTierAuto = null;
  renderer.setAnimationLoop(tick);
  document.addEventListener('visibilitychange', () => {
    running = !document.hidden; renderer.setAnimationLoop(running ? tick : null); last = performance.now();
  });

  return {
    renderer, camera, rig, flyTo, enableOrbit, setLayer, explode, setMode, setMorphAnchor, morphTo, getMorph, setMarkers, setLab, reconstructRing,
    setAutoSpin: (v) => { autoSpin = v; }, setReduced: (v) => { reduced = v; }, setTier, getTier: () => tierName, perf,
    onRingHover: (cb) => { hoverCb = cb; }, onTierAuto: (cb) => { onTierAuto = cb; }, parts: PARTS, cities: CITIES,
    layerState, labState,
  };
}
