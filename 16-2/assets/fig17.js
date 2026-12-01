
(function () {
  const FAIL_MS = 8000;
  const fallback = document.getElementById("fig17-fallback");
  const host = document.getElementById("fig17-live");
  const resetBtn = document.getElementById("fig17-reset");
  if (!host) return;

  function showFallback(reason) {
    console.warn("Fig. 17 live view unavailable:", reason || "unknown");
    if (fallback) fallback.hidden = false;
    host.style.display = "none";
    if (resetBtn) resetBtn.style.display = "none";
  }

  function whenReady(cb) {
    if (window.THREE) { cb(); return; }
    const s = document.querySelector('script[src*="three"]');
    if (!s) { showFallback("three.js script tag missing"); return; }
    s.addEventListener("load", () => cb());
    s.addEventListener("error", () => showFallback("three.js failed to load"));
    setTimeout(() => { if (!window.THREE) showFallback("three.js load timed out"); }, FAIL_MS);
  }

  whenReady(initFig17);

  function initFig17() {
    const THREE = window.THREE;
    const ylo = (x) => 0.35 + 0.2 * Math.sin(1.6 * x);
    const yhi = (x) => 2.15 + 0.18 * Math.cos(1.1 * x);
    const X0 = 0.5, X1 = 3.0;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 100);
    camera.up.set(0, 0, 1);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace || THREE.sRGBEncoding;
    host.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambient);
    const key = new THREE.DirectionalLight(0xffffff, 0.45);
    key.position.set(2.5, -3.5, 4.5);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xfff4e0, 0.28);
    fill.position.set(-2, 3, 2);
    scene.add(fill);

    function gridSurface(z, color, opacity, nx, ny) {
      const verts = [];
      const idx = [];
      const norms = [];
      for (let i = 0; i <= nx; i++) {
        const x = X0 + (X1 - X0) * (i / nx);
        const ya = ylo(x), yb = yhi(x);
        for (let j = 0; j <= ny; j++) {
          const y = ya + (yb - ya) * (j / ny);
          verts.push(x, y, z);
          norms.push(0, 0, 1);
        }
      }
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          const a = i * (ny + 1) + j;
          const b = a + ny + 1;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.MeshLambertMaterial({
        color, opacity, transparent: opacity < 0.999,
        side: THREE.DoubleSide, depthWrite: opacity > 0.7
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.renderOrder = z > 0.5 ? 2 : 0;
      return mesh;
    }

    function ribbon(points, z0, z1, color, opacity) {
      const verts = [];
      const idx = [];
      const n = points.length;
      for (let i = 0; i < n; i++) {
        const p = points[i];
        verts.push(p[0], p[1], z0, p[0], p[1], z1);
      }
      for (let i = 0; i < n - 1; i++) {
        const a = 2 * i, b = a + 1, c = a + 2, d = a + 3;
        idx.push(a, c, b, b, c, d);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.MeshBasicMaterial({
        color, opacity, transparent: true, side: THREE.DoubleSide,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.renderOrder = 1;
      return mesh;
    }

    function polyline(points, color, lw) {
      const g = new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(p[0], p[1], p[2])));
      const m = new THREE.LineBasicMaterial({ color, linewidth: lw || 1 });
      return new THREE.Line(g, m);
    }

    const TOP = 0xD9A66C, WALL = 0xE8C48A, WALL_EDGE = 0x7A5A12;
    const BASE = 0xF8F0DE, EDGE = 0x0B5C8E, AXIS = 0x333333;
    const NX = 64, NY = 18;

    const top = gridSurface(1, TOP, 0.82, NX, NY);
    const base = gridSurface(0, BASE, 0.88, NX, NY);
    scene.add(base);
    scene.add(top);

    // faint top wire to echo the original trisurf
    const wire = top.clone();
    wire.material = new THREE.MeshBasicMaterial({
      color: 0x7A5A12, wireframe: true, transparent: true, opacity: 0.12, depthWrite: false
    });
    wire.renderOrder = 3;
    scene.add(wire);

    const nWall = 80;
    const lo = [], hi = [];
    for (let i = 0; i <= nWall; i++) {
      const x = X0 + (X1 - X0) * (i / nWall);
      lo.push([x, ylo(x)]);
      hi.push([x, yhi(x)]);
    }
    const endL = [], endR = [];
    for (let j = 0; j <= 20; j++) {
      const t = j / 20;
      endL.push([X0, ylo(X0) + (yhi(X0) - ylo(X0)) * t]);
      endR.push([X1, ylo(X1) + (yhi(X1) - ylo(X1)) * t]);
    }
    [lo, hi, endL, endR].forEach(pts => scene.add(ribbon(pts, 0, 1, WALL, 0.28)));

    // outlines
    const baseLoop = lo.map(p => [p[0], p[1], 0])
      .concat([[X1, yhi(X1), 0]])
      .concat(hi.slice().reverse().map(p => [p[0], p[1], 0]))
      .concat([[X0, ylo(X0), 0]]);
    const topLoop = baseLoop.map(p => [p[0], p[1], 1]);
    scene.add(polyline(baseLoop, EDGE, 2));
    scene.add(polyline(topLoop, WALL_EDGE, 1));
    // vertical corners
    [[X0, ylo(X0)], [X0, yhi(X0)], [X1, ylo(X1)], [X1, yhi(X1)]].forEach(([x, y]) => {
      scene.add(polyline([[x, y, 0], [x, y, 1]], WALL_EDGE, 1));
    });

    // axes
    const axisGroup = new THREE.Group();
    function axisLine(a, b, color) {
      return polyline([a, b], color, 1);
    }
    function addArrow(from, to, color) {
      axisGroup.add(axisLine(from, to, color));
    }
    addArrow([0, 0, 0], [3.5, 0, 0], AXIS);
    addArrow([0, 0, 0], [0, 3.05, 0], AXIS);
    addArrow([0, 0, 0], [0, 0, 1.8], AXIS);
    scene.add(axisGroup);

    const labelSprites = [];
    function makeLabel(text, color, worldH) {
      const pad = 8;
      const c = document.createElement("canvas");
      const ctx0 = c.getContext("2d");
      const font = 'italic 96px "Times New Roman", Times, serif';
      ctx0.font = font;
      const tw = Math.ceil(ctx0.measureText(text).width) + pad * 2;
      const th = 128;
      c.width = tw;
      c.height = th;
      const ctx = c.getContext("2d");
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, tw / 2, th / 2);
      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
      const spr = new THREE.Sprite(mat);
      const h = worldH || 0.28;
      spr.scale.set(h * (tw / th), h, 1);
      spr.renderOrder = 10;
      return spr;
    }
    function placeLabels(colors) {
      labelSprites.forEach(s => scene.remove(s));
      labelSprites.length = 0;
      const items = [
        { text: "R", color: colors.R, pos: [1.75, 1.15, 0.02], h: 0.32 },
        { text: "z = 1", color: colors.z, pos: [1.75, 1.2, 1.16], h: 0.30 },
        { text: "x", color: colors.axis, pos: [3.72, 0, 0], h: 0.28 },
        { text: "y", color: colors.axis, pos: [0, 3.22, 0.06], h: 0.28 },
        { text: "z", color: colors.axis, pos: [0, 0, 1.98], h: 0.28 }
      ];
      items.forEach(it => {
        const s = makeLabel(it.text, it.color, it.h);
        s.position.set(it.pos[0], it.pos[1], it.pos[2]);
        scene.add(s);
        labelSprites.push(s);
      });
    }

    // orbit state: matplotlib elev=22, azim=-60 about the box center
    const target0 = new THREE.Vector3(1.75, 1.25, 0.50);
    const INIT = { theta: -60 * Math.PI / 180, phi: 22 * Math.PI / 180, radius: 9.0 };
    const state = { theta: INIT.theta, phi: INIT.phi, radius: INIT.radius };
    const SENS = 0.008;
    const PHI_MIN = 0.08, PHI_MAX = Math.PI / 2 - 0.04;
    const SPIN_EPS = 0.025;
    let omegaTheta = 0, omegaPhi = 0, lastLoop = 0;
    const samples = [];
    function clampPhi(p) { return Math.max(PHI_MIN, Math.min(PHI_MAX, p)); }
    function stopSpin() {
      omegaTheta = 0;
      omegaPhi = 0;
      samples.length = 0;
    }
    function applyCamera() {
      const ct = Math.cos(state.theta), st = Math.sin(state.theta);
      const cp = Math.cos(state.phi), sp = Math.sin(state.phi);
      camera.position.set(
        target0.x + state.radius * cp * ct,
        target0.y + state.radius * cp * st,
        target0.z + state.radius * sp
      );
      camera.lookAt(target0);
    }
    function resetView() {
      stopSpin();
      state.theta = INIT.theta;
      state.phi = INIT.phi;
      state.radius = INIT.radius;
      applyCamera();
    }
    resetView();

    // theme
    function paperColor() {
      const s = getComputedStyle(document.documentElement);
      const raw = s.getPropertyValue("--paper").trim() || "#fffcf7";
      return new THREE.Color(raw);
    }
    function applyTheme() {
      const dark = document.documentElement.getAttribute("data-theme") === "dark";
      scene.background = paperColor();
      const axisColor = dark ? 0xddd6c8 : AXIS;
      axisGroup.children.forEach(ch => {
        if (ch.material) { ch.material.color.setHex(axisColor); ch.material.needsUpdate = true; }
      });
      placeLabels(dark
        ? { R: "#8FB7C9", z: "#E8C48A", axis: "#eeeae3" }
        : { R: "#0B5C8E", z: "#6B3F00", axis: "#333333" });
    }
    applyTheme();
    const themeObs = new MutationObserver(applyTheme);
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    // resize
    function resize() {
      const w = host.clientWidth || 0;
      const h = host.clientHeight || 0;
      if (w < 8 || h < 8) return;
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      if (renderer.getPixelRatio() !== pr) renderer.setPixelRatio(pr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    // when the enclosing accordion opens
    const acc = document.getElementById("area");
    if (acc) {
      const mo = new MutationObserver(() => { requestAnimationFrame(resize); });
      mo.observe(acc, { attributes: true, attributeFilter: ["class"] });
    }
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", () => setTimeout(resize, 250));
    if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);
    resize();

    // pointer orbit: one-finger / mouse drag rotates; wheel zooms; pinch zooms
    // Horizontal is grab-style: drag right moves the front of the solid to the right.
    const canvas = renderer.domElement;
    canvas.style.touchAction = "none";
    const pointers = new Map();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    let lastX = 0, lastY = 0, pinch0 = 0, radius0 = 0, dragging = false;

    function recordSample() {
      const now = performance.now();
      samples.push({ t: now, theta: state.theta, phi: state.phi });
      const cutoff = now - 80;
      while (samples.length && samples[0].t < cutoff) samples.shift();
    }
    function launchSpin() {
      omegaTheta = 0;
      omegaPhi = 0;
      if (samples.length >= 2) {
        const a = samples[0], b = samples[samples.length - 1];
        const dt = b.t - a.t;
        if (dt >= 8) {
          omegaTheta = (b.theta - a.theta) / (dt / 1000);
          omegaPhi = (b.phi - a.phi) / (dt / 1000);
        }
      }
      samples.length = 0;
    }

    canvas.addEventListener("pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId);
      stopSpin();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      lastX = e.clientX; lastY = e.clientY;
      dragging = pointers.size === 1;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch0 = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        radius0 = state.radius;
        dragging = false;
        samples.length = 0;
      } else {
        recordSample();
      }
      host.classList.add("is-drag");
      e.preventDefault();
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        state.radius = Math.max(3.2, Math.min(16, radius0 * (pinch0 / d)));
        applyCamera();
        e.preventDefault();
        return;
      }
      if (!dragging) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      state.theta -= dx * SENS;
      state.phi = clampPhi(state.phi + dy * SENS);
      recordSample();
      applyCamera();
      e.preventDefault();
    });
    function endPtr(e, toss) {
      const wasDragging = dragging && pointers.size === 1;
      pointers.delete(e.pointerId);
      if (pointers.size === 0) {
        dragging = false;
        host.classList.remove("is-drag");
        if (toss && wasDragging && !reduceMotion.matches) launchSpin();
        else stopSpin();
      }
      if (pointers.size === 1) {
        const only = [...pointers.values()][0];
        lastX = only.x; lastY = only.y;
        dragging = true;
        samples.length = 0;
      }
    }
    canvas.addEventListener("pointerup", (e) => endPtr(e, true));
    canvas.addEventListener("pointercancel", (e) => endPtr(e, false));
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const f = e.deltaY > 0 ? 1.08 : 0.92;
      state.radius = Math.max(3.2, Math.min(16, state.radius * f));
      applyCamera();
    }, { passive: false });

    if (resetBtn) resetBtn.addEventListener("click", resetView);

    let raf = 0;
    // skip drawing while the figure is off screen (saves battery on phones)
    let onScreen = true;
    if (window.IntersectionObserver) {
      new IntersectionObserver((ents) => { onScreen = ents.some(en => en.isIntersecting); }, { rootMargin: "200px" }).observe(host);
    }
    lastLoop = performance.now();
    function loop(now) {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(64, Math.max(0, (now || performance.now()) - lastLoop));
      lastLoop = now || performance.now();
      if (!dragging && (Math.abs(omegaTheta) > SPIN_EPS || Math.abs(omegaPhi) > SPIN_EPS)) {
        const decay = Math.pow(0.95, dt * 60 / 1000);
        state.theta += omegaTheta * (dt / 1000);
        state.phi = clampPhi(state.phi + omegaPhi * (dt / 1000));
        omegaTheta *= decay;
        omegaPhi *= decay;
        if (Math.abs(omegaTheta) <= SPIN_EPS) omegaTheta = 0;
        if (Math.abs(omegaPhi) <= SPIN_EPS) omegaPhi = 0;
        // if phi hits a stop, kill that component
        if (state.phi === PHI_MIN || state.phi === PHI_MAX) omegaPhi = 0;
        applyCamera();
      } else if (!dragging) {
        omegaTheta = 0;
        omegaPhi = 0;
      }
      if (onScreen && host.clientWidth >= 8 && host.clientHeight >= 8) renderer.render(scene, camera);
    }
    loop();

    window.__fig17 = {
      camera, state, target: target0, INIT, reset: resetView, stopSpin, renderer, scene,
      getView() {
        return {
          theta: state.theta, phi: state.phi, radius: state.radius,
          pos: camera.position.toArray(),
          omegaTheta, omegaPhi,
          spinning: !dragging && (Math.abs(omegaTheta) > SPIN_EPS || Math.abs(omegaPhi) > SPIN_EPS)
        };
      }
    };
  }
})();
