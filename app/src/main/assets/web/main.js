/**
 * Floral Heart — main entry point.
 * Non-looping cinematic journey that ends smoothly inside the dark heart,
 * keeps the glowing blue heart-flower breathing forever, and reveals a
 * minimal button that seamlessly zooms/crossfades to the configured second link.
 */

import { APP_CONFIG } from './config.js';
import { generateHeartData } from './modules/heartGeometry.js';
import {
  buildSurfaceLilyMesh,
  buildSurfaceStamenMesh,
  buildBlueCrownMeshes,
  buildParticlesData,
} from './modules/flowerMeshes.js';
import { evaluateTimeline } from './modules/timeline.js';
import { FloralHeartRenderer } from './modules/renderer.js';

const SHADER_FILES = {
  fullscreenVert: 'shaders/fullscreen.vert.glsl',
  backdropFrag: 'shaders/backdrop.frag.glsl',
  coreVert: 'shaders/core.vert.glsl',
  coreFrag: 'shaders/core.frag.glsl',
  lilyVert: 'shaders/lily.vert.glsl',
  lilyFrag: 'shaders/lily.frag.glsl',
  crownVert: 'shaders/crown.vert.glsl',
  crownFrag: 'shaders/crown.frag.glsl',
  stamenVert: 'shaders/stamen.vert.glsl',
  stamenFrag: 'shaders/stamen.frag.glsl',
  antherVert: 'shaders/anther.vert.glsl',
  antherFrag: 'shaders/anther.frag.glsl',
  surfaceStamenVert: 'shaders/surface_stamen.vert.glsl',
  surfaceStamenFrag: 'shaders/surface_stamen.frag.glsl',
  vesselVert: 'shaders/vessel.vert.glsl',
  vesselFrag: 'shaders/vessel.frag.glsl',
  particleVert: 'shaders/particle.vert.glsl',
  particleFrag: 'shaders/particle.frag.glsl',
  bloomExtractFrag: 'shaders/bloom_extract.frag.glsl',
  bloomBlurFrag: 'shaders/bloom_blur.frag.glsl',
  compositeFrag: 'shaders/composite.frag.glsl',
};

async function loadShaders() {
  const entries = await Promise.all(
    Object.entries(SHADER_FILES).map(async ([key, path]) => {
      const res = await fetch(path);
      if (!res.ok) throw new Error(`Failed to load shader: ${path}`);
      return [key, await res.text()];
    })
  );
  return Object.fromEntries(entries);
}

function showError(msg) {
  const loader = document.getElementById('loader');
  if (loader) {
    loader.classList.remove('hidden');
    loader.innerHTML = `<div class="error-msg">${msg}</div>`;
  }
}

async function boot() {
  const canvas = document.getElementById('scene');
  const loader = document.getElementById('loader');
  const nextBtn = document.getElementById('next-btn');
  const nextLabel = document.getElementById('next-label');
  const linkHint = document.getElementById('link-hint');
  const veil = document.getElementById('transition-veil');

  if (nextLabel) {
    nextLabel.textContent = APP_CONFIG.buttonLabel || 'Open Next';
  }

  const isSmallMobile = Math.min(window.innerWidth, window.innerHeight) < 520;
  const maxFlowers = isSmallMobile ? 2650 : 3200;
  const maxParticles = isSmallMobile ? 740 : 980;

  let shaders;
  try {
    shaders = await loadShaders();
  } catch (err) {
    console.error(err);
    showError('Could not load shaders.');
    return;
  }

  const heartData = generateHeartData(maxFlowers);
  const lilyMesh = buildSurfaceLilyMesh();
  const stamenMesh = buildSurfaceStamenMesh();
  const crownMeshes = buildBlueCrownMeshes();
  const particles = buildParticlesData(maxParticles);

  let renderer;
  try {
    renderer = new FloralHeartRenderer(
      canvas,
      shaders,
      heartData,
      lilyMesh,
      stamenMesh,
      crownMeshes,
      particles
    );
  } catch (err) {
    console.error(err);
    showError('WebGL2 is not supported on this device.');
    return;
  }

  let dynamicScale = Math.min(window.devicePixelRatio || 1, 1.35);
  const minScale = 0.65;
  const maxScale = Math.min(window.devicePixelRatio || 1, 1.50);
  let frameTimeEMA = 16.6;
  let lastResizeTime = 0;

  function applyResize() {
    const w = Math.max(1, window.innerWidth) * dynamicScale;
    const h = Math.max(1, window.innerHeight) * dynamicScale;
    renderer.resize(w, h);
  }

  applyResize();
  window.addEventListener('resize', applyResize);

  // Subtle drag/touch-to-orbit inspection that eases smoothly back
  const orbit = { yaw: 0, pitch: 0, zoom: 1, dragging: false, lastX: 0, lastY: 0 };
  canvas.addEventListener('pointerdown', (e) => {
    orbit.dragging = true;
    orbit.lastX = e.clientX;
    orbit.lastY = e.clientY;
  });
  window.addEventListener('pointermove', (e) => {
    if (!orbit.dragging) return;
    const dx = e.clientX - orbit.lastX;
    const dy = e.clientY - orbit.lastY;
    orbit.lastX = e.clientX;
    orbit.lastY = e.clientY;
    orbit.yaw = Math.max(-1.4, Math.min(1.4, orbit.yaw - dx * 0.0055));
    orbit.pitch = Math.max(-0.55, Math.min(0.65, orbit.pitch + dy * 0.0045));
  });
  window.addEventListener('pointerup', () => { orbit.dragging = false; });
  window.addEventListener('pointercancel', () => { orbit.dragging = false; });

  canvas.addEventListener('wheel', (e) => {
    orbit.zoom = Math.max(0.70, Math.min(1.45, orbit.zoom + e.deltaY * 0.0008));
  }, { passive: true });

  // Double-click / F toggles fullscreen
  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }
  canvas.addEventListener('dblclick', toggleFullscreen);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'f' || e.key === 'F') toggleFullscreen();
  });

  // Seamless zoom/fade transition when the user taps the revealed button inside the heart
  let exiting = false;
  let exitStart = 0;
  let exitProgress = 0;
  let buttonShown = false;
  let hintTimeout = null;

  function triggerNextPage() {
    const targetUrl = (APP_CONFIG.nextPageUrl || '').trim();
    if (!targetUrl) {
      // Gentle visual feedback while waiting for user's second link
      if (linkHint) {
        linkHint.classList.add('visible');
        clearTimeout(hintTimeout);
        hintTimeout = setTimeout(() => linkHint.classList.remove('visible'), 2600);
      }
      if (nextBtn) {
        nextBtn.classList.remove('pulse-once');
        void nextBtn.offsetWidth;
        nextBtn.classList.add('pulse-once');
      }
      return;
    }

    if (exiting) return;
    exiting = true;
    exitStart = performance.now();
    if (nextBtn) nextBtn.classList.add('leaving');
    if (veil) veil.classList.add('active');

    setTimeout(() => {
      if (window.FloralBridge && typeof window.FloralBridge.openNext === 'function') {
        window.FloralBridge.openNext(targetUrl);
      } else {
        window.location.href = targetUrl;
      }
    }, APP_CONFIG.transitionMs);
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', triggerNextPage);
  }

  window.__resetPortal = () => {
    exiting = false;
    exitProgress = 0;
    if (veil) veil.classList.remove('active');
    if (nextBtn) {
      nextBtn.classList.remove('leaving');
      nextBtn.classList.add('visible');
    }
  };

  let started = false;
  let paused = false;
  let elapsed = 0;
  let lastNow = performance.now();

  document.addEventListener('visibilitychange', () => {
    paused = document.hidden;
    if (!paused) lastNow = performance.now();
  });

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    paused = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    paused = false;
    lastNow = performance.now();
  });

  window.addEventListener('beforeunload', () => renderer.dispose());

  function frame(now) {
    requestAnimationFrame(frame);
    if (paused) return;

    const dtMs = Math.min(100, now - lastNow);
    lastNow = now;
    elapsed += dtMs * 0.001;

    if (!orbit.dragging) {
      const relax = Math.min(1, dtMs * 0.0016);
      orbit.yaw *= 1 - relax;
      orbit.pitch *= 1 - relax;
      orbit.zoom += (1 - orbit.zoom) * relax;
    }

    // One-shot progress clamps at 1.0 — NO loop, NO cut, NO jump!
    const progress = Math.min(1.0, elapsed / APP_CONFIG.introSeconds);

    if (exiting) {
      exitProgress = Math.min(1.0, (now - exitStart) / APP_CONFIG.transitionMs);
    }

    const aspect = Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight);
    const state = evaluateTimeline(progress, elapsed, orbit, exitProgress, aspect);
    renderer.render(state, elapsed);

    if (!started) {
      started = true;
      if (loader) loader.classList.add('hidden');
    }

    // Reveal the floating button smoothly while settled inside the heart
    if (!buttonShown && progress >= APP_CONFIG.buttonRevealAt && nextBtn) {
      buttonShown = true;
      nextBtn.classList.add('visible');
      nextBtn.removeAttribute('aria-hidden');
      nextBtn.tabIndex = 0;
    }

    // Adaptive quality scaling
    frameTimeEMA = frameTimeEMA * 0.92 + dtMs * 0.08;
    if (now - lastResizeTime > 1200) {
      if (frameTimeEMA > 36 && dynamicScale > minScale) {
        dynamicScale = Math.max(minScale, dynamicScale * 0.86);
        applyResize();
        lastResizeTime = now;
      } else if (frameTimeEMA < 18 && dynamicScale < maxScale) {
        dynamicScale = Math.min(maxScale, dynamicScale * 1.10);
        applyResize();
        lastResizeTime = now;
      }
    }
  }

  requestAnimationFrame(frame);
}

boot();
