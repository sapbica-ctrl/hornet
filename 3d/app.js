/* ============================================================
   HORNET CORE — Three.js stage
   Procedural glass core, rings, shards and dust. Scroll drives
   the camera and the core across the page; drag spins it.
   ============================================================ */

import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);

  /* ---------------------------------------------------------- loader */
  const loaderEl = $('loader');
  const loaderBar = $('loaderBar');
  const loaderPct = $('loaderPct');
  const toastEl = $('toast');

  let loaderValue = 0;
  let loaderFinished = false;

  function paintLoader(value) {
    const clamped = Math.max(0, Math.min(100, value));
    if (loaderBar) loaderBar.style.width = `${clamped}%`;
    if (loaderPct) loaderPct.textContent = String(Math.round(clamped)).padStart(2, '0');
  }

  function finishLoader() {
    if (loaderFinished) return;
    loaderFinished = true;
    paintLoader(100);
    window.setTimeout(() => {
      if (loaderEl) loaderEl.classList.add('done');
    }, reduceMotion ? 0 : 420);
    window.setTimeout(() => {
      if (loaderEl) loaderEl.remove();
    }, 1500);
  }

  if (!reduceMotion) {
    const loadTimer = window.setInterval(() => {
      if (loaderFinished) {
        window.clearInterval(loadTimer);
        return;
      }
      loaderValue = Math.min(94, loaderValue + Math.random() * 10 + 3);
      paintLoader(loaderValue);
    }, 110);
  } else {
    paintLoader(100);
  }

  function toast(message, ms = 5200) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    window.clearTimeout(toast._timer);
    toast._timer = window.setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  /* ---------------------------------------------------------- helpers */
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  function hasWebGL() {
    try {
      const c = document.createElement('canvas');
      return Boolean(
        window.WebGLRenderingContext &&
        (c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'))
      );
    } catch (error) {
      return false;
    }
  }

  /* ---------------------------------------------------------- reveal */
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
  function revealAll() {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealAll();
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.18, rootMargin: '0px 0px -10% 0px' });
    revealEls.forEach((el) => io.observe(el));
  }

  /* ---------------------------------------------------------- downloads */
  document.querySelectorAll('[data-download]').forEach((anchor) => {
    const href = anchor.getAttribute('href') || '';
    fetch(href, { method: 'HEAD', cache: 'no-store' })
      .then((res) => {
        // Cross-origin hosts such as GitHub Releases may block HEAD/CORS.
        // Only a real 404/410 means the build is missing.
        if (res.status === 404 || res.status === 410) throw new Error(String(res.status));
      })
      .catch((error) => {
        const code = Number(error && error.message);
        if (code !== 404 && code !== 410) return;
        anchor.dataset.missing = 'true';
        anchor.addEventListener('click', (event) => {
          event.preventDefault();
          toast('This build is not published yet. Run hornet-site\\build-downloads.ps1, then reload.');
        });
      });
  });

  /* ---------------------------------------------------------- HUD + wordmark */
  const hudMode = $('hudMode');
  const hudCount = $('hudCount');
  const scrollFill = $('scrollFill');
  const wordmarkLayer = $('wordmarkLayer');
  const wordmark = document.querySelector('.wordmark');
  const panels = Array.from(document.querySelectorAll('.panel'));
  const panelNames = ['CORE', 'MANIFESTO', 'SEE', 'ACT', 'OWN', 'INSTALL'];
  let lastPanel = -1;

  function updateChrome(scrollY, maxScroll) {
    const progress = maxScroll > 0 ? clamp(scrollY / maxScroll, 0, 1) : 0;
    if (scrollFill) scrollFill.style.width = `${(progress * 100).toFixed(2)}%`;

    if (wordmarkLayer) {
      wordmarkLayer.style.transform = `translate3d(0, ${(scrollY * 0.07).toFixed(1)}px, 0)`;
    }
    if (wordmark) {
      const scale = 1 + progress * 0.12;
      wordmark.style.transform = `translate3d(0, ${(scrollY * -0.03).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      wordmark.style.opacity = String(1 - progress * 0.55);
    }

    if (panels.length) {
      const mid = scrollY + window.innerHeight * 0.5;
      let active = 0;
      panels.forEach((panel, index) => {
        const top = panel.offsetTop;
        if (mid >= top) active = index;
      });
      if (active !== lastPanel) {
        lastPanel = active;
        if (hudMode) hudMode.textContent = panelNames[active] || 'CORE';
        if (hudCount) hudCount.textContent = String(active).padStart(2, '0');
      }
    }
  }

  /* ---------------------------------------------------------- 3D stage */
  const canvas = $('webgl');
  const fallback = $('fallbackOrb');
  let stage = null;

  function buildStage() {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 8.2);

    // Warm studio environment for the glass.
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    // Lights
    const hemi = new THREE.HemisphereLight(0xffd9a0, 0x1a0d04, 0.35);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe2bd, 2.0);
    key.position.set(4.5, 6.5, 5.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 24;
    key.shadow.camera.left = -5;
    key.shadow.camera.right = 5;
    key.shadow.camera.top = 5;
    key.shadow.camera.bottom = -5;
    key.shadow.bias = -0.0006;
    key.shadow.radius = 4;
    scene.add(key);

    const fill = new THREE.DirectionalLight(0x9fb4c8, 0.4);
    fill.position.set(-6, 2, 3);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xff9a4d, 1.9);
    rim.position.set(0, -3.5, -4);
    scene.add(rim);

    const amberPoint = new THREE.PointLight(0xffb800, 3.2, 10, 2);
    amberPoint.position.set(0, 0.2, 1.4);
    scene.add(amberPoint);

    // Contact shadow
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.4 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2.05;
    ground.receiveShadow = true;
    scene.add(ground);

    // Core group
    const coreGroup = new THREE.Group();
    scene.add(coreGroup);

    const shell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.2, 1),
      new THREE.MeshPhysicalMaterial({
        color: 0xd98a3f,
        metalness: 0.02,
        roughness: 0.12,
        transmission: 0.55,
        thickness: 1.6,
        ior: 1.4,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.3,
        flatShading: true,
        transparent: true,
        opacity: 1,
      })
    );
    shell.castShadow = true;
    coreGroup.add(shell);

    const inner = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.66, 1),
      new THREE.MeshStandardMaterial({
        color: 0xc66a1e,
        emissive: 0xffb800,
        emissiveIntensity: 1.25,
        metalness: 0.55,
        roughness: 0.34,
        flatShading: true,
      })
    );
    inner.castShadow = true;
    coreGroup.add(inner);

    const wire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.24, 1),
      new THREE.MeshBasicMaterial({
        color: 0xb4551f,
        wireframe: true,
        transparent: true,
        opacity: 0.18,
      })
    );
    coreGroup.add(wire);

    // Rings
    const ringGroup = new THREE.Group();
    coreGroup.add(ringGroup);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xffb800,
      emissive: 0x7a3408,
      emissiveIntensity: 1.4,
      metalness: 1,
      roughness: 0.22,
    });
    const ringDefs = [
      { radius: 1.84, tube: 0.013, rot: [Math.PI / 2.2, 0.18, 0.1] },
      { radius: 2.12, tube: 0.009, rot: [Math.PI / 2.9, -0.5, 0.7] },
      { radius: 2.44, tube: 0.007, rot: [Math.PI / 1.8, 0.9, -0.2] },
    ];
    ringDefs.forEach((def) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(def.radius, def.tube, 10, 220),
        ringMat
      );
      ring.rotation.set(def.rot[0], def.rot[1], def.rot[2]);
      ring.castShadow = true;
      ringGroup.add(ring);
    });

    // Orbiting shards
    const shards = new THREE.Group();
    coreGroup.add(shards);
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xd98a3f,
      emissive: 0x6a2606,
      emissiveIntensity: 1.0,
      metalness: 0.75,
      roughness: 0.28,
      flatShading: true,
    });
    const shardData = [];
    const shardGeo = new THREE.TetrahedronGeometry(0.16, 0);
    for (let i = 0; i < 14; i += 1) {
      const shard = new THREE.Mesh(shardGeo, shardMat);
      const radius = 1.95 + Math.random() * 0.95;
      const angle = Math.random() * Math.PI * 2;
      const height = (Math.random() - 0.5) * 2.2;
      shard.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
      shard.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      shard.scale.setScalar(0.6 + Math.random() * 0.8);
      shard.castShadow = true;
      shards.add(shard);
      shardData.push({ shard, angle, radius, height, speed: 0.12 + Math.random() * 0.22 });
    }

    // Dust
    const dustCount = 260;
    const positions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i += 1) {
      const r = 2.4 + Math.random() * 3.2;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.7;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: 0xffb800,
        size: 0.024,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );
    scene.add(dust);

    // Soft additive glow sprite behind the core
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 256;
    glowCanvas.height = 256;
    const gctx = glowCanvas.getContext('2d');
    const grad = gctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255, 214, 164, 0.95)');
    grad.addColorStop(0.28, 'rgba(233, 148, 82, 0.55)');
    grad.addColorStop(0.62, 'rgba(180, 85, 31, 0.22)');
    grad.addColorStop(1, 'rgba(180, 85, 31, 0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 256, 256);
    const glowTex = new THREE.CanvasTexture(glowCanvas);
    glowTex.encoding = THREE.sRGBEncoding;
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.82,
      })
    );
    glow.scale.set(5.9, 5.9, 1);
    glow.position.z = -0.9;
    coreGroup.add(glow);

    // Scroll keyframes: x position, y offset, camera z, scale
    const keyframes = [
      { x: 1.42, y: 0.02, z: 8.2, scale: 1.0 },
      { x: 1.95, y: 0.05, z: 7.7, scale: 1.0 },
      { x: -1.95, y: 0.0, z: 7.7, scale: 1.0 },
      { x: 1.95, y: 0.04, z: 7.7, scale: 1.0 },
      { x: -1.95, y: 0.0, z: 7.7, scale: 1.0 },
      { x: 0, y: 0.18, z: 6.9, scale: 1.14 },
    ];

    return {
      renderer, scene, camera, coreGroup, inner, ringGroup, shards, shardData,
      dust, glow, keyframes,
    };
  }

  const stageState = {
    targetScroll: 0,
    smoothScroll: 0,
    spinY: 0,
    spinX: -0.06,
    velY: 0,
    velX: 0,
    mouseX: 0,
    mouseY: 0,
    camX: 0,
    camY: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    visible: !document.hidden,
  };

  function framePosition() {
    const kf = stage.keyframes;
    const segments = kf.length - 1;
    const p = clamp(stageState.smoothScroll, 0, 1) * segments;
    const index = Math.min(segments - 1, Math.floor(p));
    const t = smooth(p - index);
    const a = kf[index];
    const b = kf[index + 1];
    return {
      x: lerp(a.x, b.x, t),
      y: lerp(a.y, b.y, t),
      z: lerp(a.z, b.z, t),
      scale: lerp(a.scale, b.scale, t),
    };
  }

  function resizeStage() {
    if (!stage) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    stage.camera.aspect = width / height;
    stage.camera.updateProjectionMatrix();
    stage.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    stage.renderer.setSize(width, height);
    if (reduceMotion) renderOnce();
  }

  function layoutStage(delta = 0.016) {
    const frame = framePosition();
    const mobile = window.innerWidth <= 720;
    const x = mobile ? frame.x * 0.32 : frame.x;
    const y = mobile ? frame.y + 2.05 : frame.y;
    const z = mobile ? frame.z + 0.6 : frame.z;
    const targetScale = mobile ? frame.scale * 0.8 : frame.scale;

    // Time-based easing so motion stays consistent at any frame rate.
    const step = Math.min(delta, 0.2);
    const posK = 1 - Math.exp(-10 * step);
    const camK = 1 - Math.exp(-9 * step);

    stage.coreGroup.position.x = lerp(stage.coreGroup.position.x, x, posK);
    stage.coreGroup.position.y = lerp(stage.coreGroup.position.y, y, posK);
    stage.coreGroup.scale.setScalar(lerp(stage.coreGroup.scale.x, targetScale, posK));

    stage.camera.position.z = lerp(stage.camera.position.z, z, camK);
    stage.camera.position.x = lerp(stage.camera.position.x, stageState.mouseX * 0.26, camK);
    stage.camera.position.y = lerp(stage.camera.position.y, stageState.mouseY * -0.2, camK);
    stage.camera.lookAt(0, 0, 0);
  }

  function renderOnce() {
    if (!stage) return;
    const frame = framePosition();
    const mobile = window.innerWidth <= 720;
    stage.coreGroup.position.set(
      mobile ? frame.x * 0.32 : frame.x,
      mobile ? frame.y + 2.05 : frame.y,
      0
    );
    stage.coreGroup.scale.setScalar(mobile ? frame.scale * 0.8 : frame.scale);
    stage.coreGroup.rotation.set(stageState.spinX, stageState.spinY, 0);
    stage.camera.position.set(0, 0, mobile ? frame.z + 0.6 : frame.z);
    stage.camera.lookAt(0, 0, 0);
    stage.renderer.render(stage.scene, stage.camera);
  }

  /* ---------------------------------------------------------- scroll */
  let scrollQueued = false;

  function readScroll() {
    scrollQueued = false;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const y = window.scrollY || window.pageYOffset || 0;
    stageState.targetScroll = clamp(y / max, 0, 1);
    updateChrome(y, max);
  }

  function queueScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(readScroll);
  }

  window.addEventListener('scroll', queueScroll, { passive: true });
  window.addEventListener('resize', () => {
    resizeStage();
    queueScroll();
  });

  /* ---------------------------------------------------------- pointer */
  window.addEventListener('pointermove', (event) => {
    stageState.mouseX = (event.clientX / window.innerWidth) * 2 - 1;
    stageState.mouseY = (event.clientY / window.innerHeight) * 2 - 1;

    if (!stageState.dragging) return;
    const dx = event.clientX - stageState.lastX;
    const dy = event.clientY - stageState.lastY;
    stageState.lastX = event.clientX;
    stageState.lastY = event.clientY;
    stageState.velY += dx * 0.00075;
    stageState.velX += dy * 0.0005;
  }, { passive: true });

  window.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if (event.target.closest('a, button')) return;
    stageState.dragging = true;
    stageState.lastX = event.clientX;
    stageState.lastY = event.clientY;
    document.body.style.cursor = 'grabbing';
  });

  function endDrag() {
    if (!stageState.dragging) return;
    stageState.dragging = false;
    document.body.style.cursor = '';
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  window.addEventListener('blur', endDrag);

  document.addEventListener('visibilitychange', () => {
    stageState.visible = !document.hidden;
  });

  /* ---------------------------------------------------------- boot */
  function boot() {
    if (!canvas || !hasWebGL()) {
      if (fallback) fallback.classList.add('show');
      finishLoader();
      return;
    }

    try {
      stage = buildStage();
    } catch (error) {
      if (fallback) fallback.classList.add('show');
      if (canvas) canvas.style.display = 'none';
      finishLoader();
      return;
    }

    // Set initial layout so the first frame is already composed.
    readScroll();
    stageState.smoothScroll = stageState.targetScroll;
    layoutStage(1);
    stage.renderer.render(stage.scene, stage.camera);
    finishLoader();

    if (reduceMotion) {
      renderOnce();
      return;
    }

    const clock = new THREE.Clock();

    function animate() {
      requestAnimationFrame(animate);
      if (!stageState.visible) {
        clock.getDelta();
        return;
      }

      const delta = Math.min(clock.getDelta(), 0.2);
      const scrollK = 1 - Math.exp(-12 * delta);

      stageState.smoothScroll += (stageState.targetScroll - stageState.smoothScroll) * scrollK;

      // Inertial spin
      stageState.spinY += stageState.velY + delta * 0.14;
      stageState.spinX += stageState.velX;
      stageState.velY *= 0.94;
      stageState.velX *= 0.92;
      stageState.spinX = clamp(stageState.spinX, -0.55, 0.55);

      layoutStage(delta);
      stage.coreGroup.rotation.set(stageState.spinX, stageState.spinY, 0);

      stage.inner.rotation.y -= delta * 0.32;
      stage.inner.rotation.x += delta * 0.12;
      const pulse = 1 + Math.sin(clock.elapsedTime * 1.6) * 0.035;
      stage.inner.scale.setScalar(pulse);

      stage.ringGroup.rotation.y += delta * 0.09;
      stage.ringGroup.rotation.x += delta * 0.018;

      stage.shards.rotation.y -= delta * 0.06;
      stage.shardData.forEach((item, i) => {
        item.angle += delta * item.speed;
        item.shard.position.x = Math.cos(item.angle) * item.radius;
        item.shard.position.z = Math.sin(item.angle) * item.radius;
        item.shard.position.y = item.height + Math.sin(clock.elapsedTime * 0.7 + i) * 0.09;
        item.shard.rotation.x += delta * 0.5;
        item.shard.rotation.z += delta * 0.35;
      });

      stage.dust.rotation.y += delta * 0.02;
      stage.dust.rotation.x += delta * 0.006;

      stage.glow.material.opacity = 0.78 + Math.sin(clock.elapsedTime * 1.2) * 0.08;

      stage.renderer.render(stage.scene, stage.camera);
    }

    animate();
  }

  readScroll();
  updateChrome(window.scrollY || 0, Math.max(1, document.documentElement.scrollHeight - window.innerHeight));
  boot();
})();
