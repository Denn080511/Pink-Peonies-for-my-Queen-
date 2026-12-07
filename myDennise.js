(() => {
  'use strict';

  /* ---------- Decorative SVG ornaments (corner florals, background sprigs) ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (p, n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
  const put = (g, id, x, y, r, s, fill) => mk(g, 'use', { href: '#' + id, transform: `translate(${x} ${y}) rotate(${r}) scale(${s})`, fill });
  (() => {
    const cg = document.getElementById('cg'), br = document.getElementById('br');
    if (!cg || !br) return;
    const LF = ['#56734f', '#86a07a', '#ece1c6'];
    [[14,185,-25,.9,0],[14,185,35,.8,2],[20,142,-20,1,1],[22,142,45,.85,0],[36,102,5,1,2],[38,102,-55,.9,0],
     [64,64,35,1,0],[64,64,-15,.8,1],[110,34,75,1,1],[110,34,125,.85,2],[160,19,60,.9,0],[160,19,120,.9,1],
     [198,10,90,.7,2],[56,96,20,.7,1],[66,126,-30,.7,2],[60,70,70,.6,2],[100,26,20,.7,0],[126,26,100,.6,0]]
      .forEach(([x, y, r, s, c]) => put(cg, 'leaf', x, y, r, s, LF[c]));
    [[32,32,0,2.7,'#f4a3c3'],[32,32,36,2.1,'#e9679c'],[32,32,18,1.3,'#cc2f6e'],
     [94,20,10,1.2,'#f4a3c3'],[94,20,40,.75,'#cc2f6e'],[22,98,0,1.2,'#f4a3c3'],[22,98,30,.75,'#cc2f6e'],
     [136,20,0,.7,'#f4a3c3'],[68,146,0,.7,'#e9679c']].forEach(([x, y, r, s, f]) => put(cg, 'blos', x, y, r, s, f));
    for (let i = 0; i < 7; i++) {
      const y = -34 - i * 36, s = 1.9 - i * .15;
      put(br, 'leaf', 0, y, 55, s, 'inherit'); put(br, 'leaf', 0, y - 14, -55, s, 'inherit');
    }
    put(br, 'leaf', 0, -266, 0, 1.2, 'inherit');
  })();

  /* ---------- Three.js scene ---------- */
  const container = document.getElementById('canvas-container');
  if (!window.THREE || !container) return;

  const R = (a = 0, b = 1) => a + Math.random() * (b - a);
  const C = h => new THREE.Color(h).convertSRGBToLinear();        // sRGB hex -> linear working colour
  const mix = (a, b, k) => a.clone().lerp(b, k);
  const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
  const sm = p => p * p * (3 - 2 * p);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 100);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.8));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffe6ef, .45));
  scene.add(new THREE.HemisphereLight(0xfff6f2, 0x5f7258, .95));
  const key = new THREE.DirectionalLight(0xfff1e4, 2.1);
  key.position.set(-4, 7, 8); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  key.shadow.bias = -.0005; key.shadow.normalBias = .015;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xff9cc4, .85); fill.position.set(6, 2, 5); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 1.0); rim.position.set(1, 5, -6); scene.add(rim);

  const bouquet = new THREE.Group();
  scene.add(bouquet);

  /* ---------- Materials ---------- */
  // Petals/leaves carry their colour gradients in vertex colours, so one material serves every petal.
  const petalMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .6, side: THREE.DoubleSide,
    emissive: C(0xe0347a), emissiveIntensity: .085
  });
  const greenMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide });
  const stemMat = new THREE.MeshStandardMaterial({ color: C(0x4d7a44), roughness: .75 });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: C(0xd9437f), roughness: .3, metalness: .08, side: THREE.DoubleSide });
  const WHITE = C(0xffdbe9);            // rim highlight: a soft blush rather than white

  /* ---------- Petal / leaf geometry ---------- */
  // Rounded fan-shaped petal: soft irregular rim, cupped sides, frilled edge, tip curl,
  // and a baked colour gradient (deep base -> blush tip, paler rim, faint veining).
  function petalGeo(w, l, o) {
    const { curl = .3, cup = .3, ruf = .1, c, pt = false, vein = false } = o;
    const U = 10, V = 12, P = [], K = [], I = [], ph = R(0, 9), as = R(-.12, .12), nt = R(0, .07), col = new THREE.Color();
    for (let j = 0; j <= V; j++) {
      const v = j / V;
      const hw = pt ? Math.pow(Math.sin(Math.PI * Math.pow(v, .75)), .8)
                    : Math.pow(v, .42) * Math.sqrt(Math.max(0, 1 - Math.pow(v, 3.4))) / .72;
      for (let i = 0; i <= U; i++) {
        const t = i / U * 2 - 1, at = Math.abs(t);
        P.push(
          t * hw * w * .5 + as * l * v * v,
          v * l * (1 + .05 * Math.sin(t * 3 + ph) * v) - nt * l * Math.pow(v, 8) * Math.exp(-t * t * 6),
          -curl * l * v * v - cup * w * t * t * Math.pow(v, .8) * .5 + ruf * l * Math.pow(v, 3) * Math.pow(at, 1.2) * Math.sin(t * 7 + ph + v * 4)
        );
        col.copy(c[0]).lerp(c[1], Math.min(1, v * 1.7)).lerp(c[2], Math.max(0, (v - .4) / .6));
        if (!pt) col.lerp(WHITE, .14 * at * at * at * v);
        let s = 1 - .07 * Math.abs(Math.sin(t * 11 + ph)) * v;
        if (vein) s *= 1 - .3 * Math.exp(-t * t * 250);
        col.multiplyScalar(s); K.push(col.r, col.g, col.b);
      }
    }
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
      const a = j * (U + 1) + i, b = a + 1, d = a + U + 1, e = d + 1;
      I.push(a, b, d, b, e, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
    g.setIndex(I); g.computeVertexNormals(); return g;
  }

  /* ---------- Peony ---------- */
  const PALS = [
    [0xc8155e, 0xec4f8e, 0xf78bb7, 0xfcc4dc], [0xd8287a, 0xf469a6, 0xfaa1c8, 0xffd3e6],
    [0xb80f52, 0xe33d82, 0xf37aac, 0xfab6d2], [0xd1206e, 0xf55c9c, 0xfb96c0, 0xfecbe1],
    [0xc61a63, 0xea4c8c, 0xf686b4, 0xfdbfd9], [0xde3584, 0xf779ae, 0xfcabcd, 0xffdaea]
  ];
  const SEP = [0x3a6b3d, 0x5f9050, 0x93b574].map(C);

  // Double peony: ~80 petals on a golden-angle spiral. Outer petals lie open and broad, inner ones
  // stand upright, shorter and tightly cupped, forming a crumpled, tucked-in heart. Every flower rolls
  // its own petal count, openness, dome height, petal width and pink palette.
  function peony(parent, size, k) {
    const f = new THREE.Group(); parent.add(f);
    const pal = PALS[k % PALS.length].map(C), N = Math.round(R(72, 88)), open = R(.9, 1.1),
          wm = R(.92, 1.12), dome = R(.85, 1.25), spin = R(0, 6.3), ps = [], sp = [];
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1), tt = Math.pow(t, .85), a = spin + i * 2.39996 + R(-.12, .12);
      const rad = size * (.4 * (1 - tt) + .02) * R(.9, 1.1);
      const len = size * (.7 - .4 * tt) * R(.9, 1.12), wid = size * (.64 - .22 * tt) * wm * R(.9, 1.12);
      const phi = 1.15 * Math.pow(1 - tt, 1.2) * open + .1 + R(-.08, .1);
      const cols = [mix(pal[1], pal[0], .25 + .75 * tt), mix(pal[2], pal[1], tt * .8), mix(pal[3], pal[2], tt * .7)]
        .map(c => c.multiplyScalar(R(.95, 1.05)));
      const m = new THREE.Mesh(petalGeo(wid, len, { curl: lerp(.1, .7, tt) + R(-.05, .08), cup: lerp(.3, .65, tt), ruf: lerp(.1, .22, tt), c: cols }), petalMat);
      m.castShadow = m.receiveShadow = true;
      m.rotation.set(0, R(-.12, .12), R(-.15, .15));
      const pv = new THREE.Group();
      pv.position.set(Math.cos(a) * rad, size * (.03 + .24 * tt * dome) + R(-.01, .02) * size, Math.sin(a) * rad);
      pv.rotation.y = Math.PI / 2 - a;          // local +z = radially outward, +x = tangent
      pv.add(m); f.add(pv);
      ps.push({ m, phi, s: .5 * t });            // outer petals start opening first
    }
    for (let i = 0; i < 5; i++) {                // green calyx tucked under the bloom
      const a = i * 1.2566 + R(-.2, .2), pv = new THREE.Group();
      pv.position.set(Math.cos(a) * .05 * size, -.03 * size, Math.sin(a) * .05 * size);
      pv.rotation.y = Math.PI / 2 - a;
      const m = new THREE.Mesh(petalGeo(.3 * size, .42 * size, { curl: -.1, cup: .3, ruf: .05, c: SEP }), greenMat);
      m.castShadow = true; pv.add(m); f.add(pv); sp.push(m);
    }
    const upd = p => {
      ps.forEach(q => {
        let e = clamp((p - q.s) / .5, 0, 1); e = sm(e);
        q.m.rotation.x = q.phi * (.12 + .88 * e); q.m.scale.setScalar(.55 + .45 * e);
      });
      sp.forEach(m => m.rotation.x = lerp(.7, 1.95, sm(p)));
    };
    upd(0); f.scale.setScalar(.001);
    return { f, upd };
  }

  /* ---------- Leaves ---------- */
  const GL = [0x2c5a37, 0x4f8049, 0x82a964].map(C), GL2 = [0x3a6b3d, 0x5f9050, 0x93b574].map(C);
  const leaves = [];
  function leaf(x, y, z, a, phi, len, curl) {
    const pv = new THREE.Group(); pv.position.set(x, y, z); pv.rotation.y = Math.PI / 2 - a; bouquet.add(pv);
    const m = new THREE.Mesh(petalGeo(len * .55, len, { curl, cup: .3, ruf: .06, c: Math.random() > .5 ? GL : GL2, pt: true, vein: true }), greenMat);
    m.rotation.x = phi; m.castShadow = m.receiveShadow = true; m.scale.setScalar(.001); pv.add(m); leaves.push(m);
  }
  for (let k = 0; k < 10; k++) {                 // collar of leaves spilling over the paper rim
    const a = k / 10 * 6.283 + R(-.2, .2);
    leaf(Math.cos(a) * .15, -2.1, Math.sin(a) * .15, a, R(.95, 1.25), R(1.1, 1.6), -.25);
  }
  for (let k = 0; k < 6; k++) {                  // taller leaves peeking out behind the flowers
    const a = Math.PI * (1.05 + .9 * k / 5);
    leaf(Math.cos(a) * .1, -1.8, Math.sin(a) * .1, a, R(.35, .6), R(2.0, 2.6), .2);
  }
  [[.05, 3.1], [Math.PI - .05, 3.1]].forEach(([a, h]) => leaf(Math.cos(a) * .2, -1.9, 0, a, .75, 2.2, .1));

  /* ---------- Flowers + stems ---------- */
  // Bloom centres are packed so the heads overlap: tall centre, shoulders at each side, two behind, one low in front.
  const FL = [[0, 1.0, .1, .88], [-1.2, .45, 0, .78], [1.22, .5, -.02, .8], [-.72, 1.9, -.4, .7], [.78, 1.85, -.45, .68], [.05, -.15, .8, .7]];
  const focal = new THREE.Vector3(0, -2.8, -.3), UP = new THREE.Vector3(0, 1, 0);
  const stems = [], flowers = [];
  FL.forEach(([x, y, z, s], i) => {
    const pos = new THREE.Vector3(x, y, z);
    const dir = pos.clone().sub(focal).normalize(); dir.z += .55; dir.normalize();   // fan outward, face the viewer
    const g = new THREE.Group(); g.position.copy(pos); g.quaternion.setFromUnitVectors(UP, dir); bouquet.add(g);
    flowers.push(peony(g, s, i));

    const base = pos.clone().addScaledVector(dir, -.28 * s);
    const tie = new THREE.Vector3(Math.cos(i * 1.05) * .1, -3.0, Math.sin(i * 1.05) * .1);
    const bottom = new THREE.Vector3(tie.x * .5, -4.5, tie.z * .5);
    const mid = new THREE.Vector3(lerp(tie.x, base.x, .32), lerp(tie.y, base.y, .55), lerp(tie.z, base.z, .32));
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([bottom, tie, mid, base]), 48, .045, 8, false);
    const n = geo.index.count; geo.setDrawRange(0, 0);
    const mesh = new THREE.Mesh(geo, stemMat); mesh.castShadow = mesh.receiveShadow = true; bouquet.add(mesh);
    stems.push({ geo, n });
  });

  /* ---------- Wrapping paper: layered sage, blush tissue and ivory sheets ---------- */
  const wrap = new THREE.Group(); wrap.position.y = -4.4; bouquet.add(wrap);
  function paper({ r0, r1, h, a0, arc, amp, wv, ph, col, rough = .9 }) {
    const S = 56, V = 10, P = [], I = [];
    for (let j = 0; j <= V; j++) {
      const v = j / V;
      for (let i = 0; i <= S; i++) {
        const th = a0 + arc * i / S;
        const r = (r0 + (r1 - r0) * Math.pow(v, 1.2)) * (1 + .05 * Math.sin(th * 8 + ph) * v) + .1 * Math.pow(v, 4) * Math.sin(th * wv + ph);
        const y = v * h + amp * v * v * (Math.sin(th * wv + ph) + .5 * Math.sin(th * wv * 2.3 + ph * 2));
        P.push(r * Math.sin(th), y, r * Math.cos(th));
      }
    }
    for (let j = 0; j < V; j++) for (let i = 0; i < S; i++) {
      const a = j * (S + 1) + i, b = a + 1, d = a + S + 1, e = d + 1; I.push(a, b, d, b, e, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: C(col), roughness: rough, side: THREE.DoubleSide }));
    m.castShadow = m.receiveShadow = true; wrap.add(m);
  }
  paper({ r0: .2, r1: 1.25, h: 3.0, a0: 0, arc: Math.PI * 2, amp: .14, wv: 5, ph: .5, col: 0x8fa57f });
  paper({ r0: .2, r1: 1.15, h: 2.6, a0: -2.6, arc: 4.4, amp: .12, wv: 6, ph: 2, col: 0xf3a6c2, rough: .7 });
  paper({ r0: .2, r1: 1.02, h: 2.3, a0: -1.9, arc: 3.8, amp: .1, wv: 7, ph: 1, col: 0xfbe6ea });
  wrap.scale.setScalar(.001);

  /* ---------- Satin ribbon + bow ---------- */
  const ribbon = new THREE.Group(); ribbon.position.y = -3.45; bouquet.add(ribbon);
  const band = new THREE.Mesh(new THREE.TorusGeometry(.54, .055, 8, 56), ribbonMat);
  band.rotation.x = Math.PI / 2; band.scale.z = .6; ribbon.add(band);
  const bow = new THREE.Group(); bow.position.set(0, 0, .56); ribbon.add(bow);
  const flat = (pts, closed, r) => {
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), 28, r, 8, closed), ribbonMat);
    m.scale.z = .3; m.castShadow = true; bow.add(m);
  };
  [-1, 1].forEach(d => {
    flat([[0, 0, 0], [d * .3, .24, .03], [d * .64, .02, 0], [d * .32, -.22, .03]], true, .09);       // loops
    flat([[0, 0, .02], [d * .12, -.3, .05], [d * .3, -.62, .03], [d * .26, -.98, .07]], false, .09);  // tails
  });
  const knot = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 12), ribbonMat); knot.scale.set(1, .9, .7); bow.add(knot);
  ribbon.scale.setScalar(.001);

  /* ---------- Drifting petals ---------- */
  const PD2 = [0xd8287a, 0xf469a6, 0xfaa1c8].map(C);
  const petalShape = k => petalGeo(.18 * k, .34 * k, { curl: .35, cup: .3, ruf: .1, c: Math.random() > .5 ? PD : PD2 });
  const drifting = [], PD = [0xec4f8e, 0xf78bb7, 0xfcc4dc].map(C);
  for (let i = 0; i < 16; i++) {
    const mesh = new THREE.Mesh(petalShape(R(.7, 1.2)), petalMat);
    mesh.position.set((Math.random() - .5) * 7, 5 + Math.random() * 4, (Math.random() - .5) * 3);
    mesh.rotation.set(R(0, 6), R(0, 6), R(0, 6));
    mesh.visible = false; scene.add(mesh);
    drifting.push({ mesh, speed: .3 + Math.random() * .35, phase: Math.random() * 6 });
  }

  /* ---------- Petal shower (tap the bouquet) ---------- */
  const burst = [];
  for (let i = 0; i < 36; i++) {
    const mesh = new THREE.Mesh(petalShape(R(.6, 1.1)), petalMat);
    mesh.visible = false; scene.add(mesh);
    burst.push({ mesh, v: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0 });
  }
  let burstIdx = 0;
  function shower(n = 14) {
    for (let k = 0; k < n; k++) {
      const b = burst[burstIdx++ % burst.length];
      b.mesh.position.set(R(-1.3, 1.3), R(.2, 1.9), R(0, .9));
      b.v.set(R(-.05, .05), R(.03, .075), R(.01, .05));
      b.spin.set(R(-.08, .08), R(-.08, .08), R(-.08, .08));
      b.life = 1; b.mesh.scale.setScalar(1); b.mesh.visible = true;
    }
  }

  /* ---------- Glitter: soft pink sparkles floating around the bouquet ---------- */
  const dot = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,214,232,.85)'); gr.addColorStop(1, 'rgba(255,180,210,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const SPK = 90, spPos = new Float32Array(SPK * 3), spSeed = [];
  for (let i = 0; i < SPK; i++) {
    const a = R(0, 6.283), r = R(1.2, 3.6);
    spPos.set([Math.cos(a) * r, R(-3, 3.4), Math.sin(a) * r * .6], i * 3);
    spSeed.push({ a, r, y: spPos[i * 3 + 1], s: R(.08, .25), p: R(0, 6) });
  }
  const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const spMat = new THREE.PointsMaterial({ map: dot, size: .16, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffc2db });
  const sparkles = new THREE.Points(spGeo, spMat); bouquet.add(sparkles);

  /* ---------- Message card + controls ---------- */
  const card = document.getElementById('card'), replayBtn = document.getElementById('replay'), hint = document.getElementById('hint');
  const reveal = on => [card, replayBtn, hint].forEach(e => e && e.classList.toggle('show', on));

  /* ---------- Growth sequence ---------- */
  const tl = gsap.timeline({ delay: .3 });
  tl.call(() => { drifting.forEach(d => d.mesh.visible = false); reveal(false); }, [], 0);
  stems.forEach((s, i) => {
    const o = { g: 0 };
    tl.to(o, { g: 1, duration: 1.9, ease: 'power2.out', onUpdate() { s.geo.setDrawRange(0, Math.floor(o.g * s.n / 3) * 3); } }, i * .14);
  });
  tl.to(wrap.scale, { x: 1, y: 1, z: 1, duration: 1.1, ease: 'power2.out' }, .7);
  leaves.forEach((m, i) => tl.to(m.scale, { x: 1, y: 1, z: 1, duration: .7, ease: 'back.out(1.6)' }, 1.2 + i * .09));
  tl.to(ribbon.scale, { x: 1, y: 1, z: 1, duration: .9, ease: 'elastic.out(1,.55)' }, 2.0);
  flowers.forEach((fl, i) => {
    const t0 = 2.1 + i * .38, o = { p: 0 };
    tl.to(fl.f.scale, { x: .5, y: .5, z: .5, duration: .7, ease: 'back.out(1.5)' }, t0);
    tl.to(o, { p: 1, duration: 3.4, ease: 'power1.inOut', onUpdate() { fl.upd(o.p); fl.f.scale.setScalar(.5 + .5 * sm(o.p)); } }, t0 + .55);
  });
  tl.fromTo(spMat, { opacity: 0 }, { opacity: .9, duration: 2.5, ease: 'sine.inOut' }, 5.5);
  tl.call(() => { drifting.forEach(d => d.mesh.visible = true); shower(18); }, [], 8.6);
  tl.call(() => reveal(true), [], 9.0);

  if (replayBtn) replayBtn.addEventListener('click', e => { e.stopPropagation(); burst.forEach(b => { b.life = 0; b.mesh.visible = false; }); tl.restart(); });

  /* ---------- Interaction, camera and loop ---------- */
  let rotY = 0, rotX = 0, zoom = 1, baseZ = 13, moved = 0, pinch0 = 0, zoom0 = 1;
  const el = renderer.domElement, pts = new Map();
  const pinchDist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  el.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); el.setPointerCapture(e.pointerId);
    if (pts.size === 1) moved = 0;
    if (pts.size === 2) { pinch0 = pinchDist(); zoom0 = zoom; moved = 99; }
  });
  el.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2) { zoom = clamp(zoom0 * pinch0 / Math.max(1, pinchDist()), .7, 1.3); fit(); return; }
    moved += Math.abs(dx) + Math.abs(dy);
    rotY += dx * .006;
    rotX = clamp(rotX + dy * .003, -.35, .35);
  });
  const end = e => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (e.type === 'pointerup' && pts.size === 0 && moved < 8) shower();   // a tap, not a drag
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', e => { zoom = clamp(zoom + e.deltaY * .0008, .7, 1.3); fit(); }, { passive: true });
  addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') rotY -= .25;
    if (e.key === 'ArrowRight') rotY += .25;
    if (e.key === ' ' || e.key === 'Enter') { if (document.activeElement === replayBtn) return; e.preventDefault(); shower(); }
  });

  function fit() {                               // keep the whole bouquet in frame on narrow screens
    const a = innerWidth / innerHeight;
    camera.aspect = a;
    baseZ = Math.max(12.6, 5.6 / (2 * Math.tan(THREE.MathUtils.degToRad(18)) * a));
    camera.position.set(0, -.4, baseZ * zoom);
    camera.lookAt(0, -1.05, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.8));
  }
  addEventListener('resize', fit);
  fit();

  const clock = new THREE.Clock();
  (function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), .05) * 60, t = clock.elapsedTime;   // frame-rate independent steps
    bouquet.rotation.y += (rotY + Math.sin(t * .35) * .05 - bouquet.rotation.y) * .045 * dt;
    bouquet.rotation.x += (rotX - bouquet.rotation.x) * .045 * dt;
    bouquet.rotation.z = Math.sin(t * .6) * .01;
    drifting.forEach(d => {
      if (!d.mesh.visible) return;
      d.mesh.position.y -= d.speed * .012 * dt;
      d.mesh.position.x += Math.sin(t * .7 + d.phase) * .003 * dt;
      d.mesh.rotation.z += .003 * dt; d.mesh.rotation.x += .005 * dt;
      if (d.mesh.position.y < -4.5) { d.mesh.position.y = 4.5 + Math.random() * 2; d.mesh.position.x = (Math.random() - .5) * 7; }
    });
    burst.forEach(b => {
      if (b.life <= 0) return;
      b.v.y -= .0016 * dt; b.v.multiplyScalar(Math.pow(.985, dt));
      b.v.x += Math.sin(t * 1.3 + b.spin.x * 40) * .0006 * dt;
      b.mesh.position.addScaledVector(b.v, dt);
      b.mesh.rotation.x += b.spin.x * dt; b.mesh.rotation.y += b.spin.y * dt; b.mesh.rotation.z += b.spin.z * dt;
      b.life -= .0045 * dt;
      b.mesh.scale.setScalar(Math.min(1, b.life * 4));
      if (b.life <= 0) b.mesh.visible = false;
    });
    for (let i = 0; i < SPK; i++) {              // sparkles orbit slowly and bob
      const q = spSeed[i], a = q.a + t * q.s * .2;
      spPos[i * 3] = Math.cos(a) * q.r;
      spPos[i * 3 + 1] = q.y + Math.sin(t * q.s * 3 + q.p) * .25;
      spPos[i * 3 + 2] = Math.sin(a) * q.r * .6;
    }
    spGeo.attributes.position.needsUpdate = true;
    spMat.size = .13 + Math.sin(t * 2.2) * .03;
    renderer.render(scene, camera);
  })();
})();
