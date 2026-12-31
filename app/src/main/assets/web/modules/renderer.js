/**
 * HDR multi-pass WebGL2 rendering engine for Floral Heart.
 *
 * Pipeline:
 *   1. Atmospheric radial crimson + electric-blue backdrop
 *   2. Dark sculptural anatomical heart core (Surface Nets mesh)
 *   3. Instanced surface spider lilies (~46,800+ curved 3D petals!)
 *   4. Interior aortic tunnel flora for the 00:02 plunge shot
 *   5. Pulsing epicardial coronary vessels
 *   6. Hero 108-petal iridescent silk electric-blue crown flower
 *   7. Instanced surface stamens + golden anthers & hero blue crown filaments
 *   8. Glowing T-shaped golden-amber crown anthers
 *   9. Breathing bokeh dust particles
 *  10. Dual-level separable Gaussian HDR bloom (1/4 res tight + 1/16 res wide)
 *  11. Filmic tone mapping + radial vignette + anti-banding film grain
 */

import { mat4LookAt, mat4Perspective, mat4Mul, v3Norm } from './math.js';
import { HEART_CENTER, MOUTH } from './heartGeometry.js';

function compileShader(gl, type, source, name) {
  const s = gl.createShader(type);
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`Shader compile error [${name}]: ${info}`);
  }
  return s;
}

function createProgram(gl, vertSrc, fragSrc, name) {
  const p = gl.createProgram();
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc, `${name}.vert`);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc, `${name}.frag`);
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error(`Program link error [${name}]: ${info}`);
  }
  return p;
}

function createTarget(gl, w, h, internalFmt, fmt, type, withDepth = false) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFmt, w, h, 0, fmt, type, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

  let depth = null;
  if (withDepth) {
    depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  }

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { fbo, tex, depth, w, h };
}

function deleteTarget(gl, t) {
  if (!t) return;
  gl.deleteFramebuffer(t.fbo);
  gl.deleteTexture(t.tex);
  if (t.depth) gl.deleteRenderbuffer(t.depth);
}

function projectToScreenUv(vp, p) {
  const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12];
  const y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13];
  const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
  if (w <= 0.001) return [0.5, 0.5];
  return [(x / w) * 0.5 + 0.5, (y / w) * 0.5 + 0.5];
}

export class FloralHeartRenderer {
  constructor(canvas, shaders, heartData, lilyMesh, stamenMesh, crownMeshes, particles) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
      depth: true,
      stencil: false,
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      throw new Error('WebGL2 is required to render Floral Heart.');
    }
    this.gl = gl;
    this.hasFloatFbo = !!(
      gl.getExtension('EXT_color_buffer_float') ||
      gl.getExtension('EXT_color_buffer_half_float')
    );
    this.hasHalfFloatLinear = true; // RGBA16F is always linear-filterable in WebGL2 core

    // Compile shader programs
    this.progBackdrop = createProgram(gl, shaders.fullscreenVert, shaders.backdropFrag, 'backdrop');
    this.progCore = createProgram(gl, shaders.coreVert, shaders.coreFrag, 'core');
    this.progLily = createProgram(gl, shaders.lilyVert, shaders.lilyFrag, 'lily');
    this.progCrown = createProgram(gl, shaders.crownVert, shaders.crownFrag, 'crown');
    this.progStamen = createProgram(gl, shaders.stamenVert, shaders.stamenFrag, 'stamen');
    this.progAnther = createProgram(gl, shaders.antherVert, shaders.antherFrag, 'anther');
    this.progSurfaceStamen = createProgram(gl, shaders.surfaceStamenVert, shaders.surfaceStamenFrag, 'surfaceStamen');
    this.progVessel = createProgram(gl, shaders.vesselVert, shaders.vesselFrag, 'vessel');
    this.progParticle = createProgram(gl, shaders.particleVert, shaders.particleFrag, 'particle');
    this.progBloomExtract = createProgram(gl, shaders.fullscreenVert, shaders.bloomExtractFrag, 'bloomExtract');
    this.progBloomBlur = createProgram(gl, shaders.fullscreenVert, shaders.bloomBlurFrag, 'bloomBlur');
    this.progComposite = createProgram(gl, shaders.fullscreenVert, shaders.compositeFrag, 'composite');

    // Cache uniform locations helper
    this.uniforms = new Map();
    this._uploadGeometry(heartData, lilyMesh, stamenMesh, crownMeshes, particles);

    this.width = 1;
    this.height = 1;
    this.targets = {};
    this.emptyVao = gl.createVertexArray();
  }

  _u(prog, name) {
    let map = this.uniforms.get(prog);
    if (!map) {
      map = new Map();
      this.uniforms.set(prog, map);
    }
    if (!map.has(name)) {
      map.set(name, this.gl.getUniformLocation(prog, name));
    }
    return map.get(name);
  }

  _makeVbo(target, data) {
    const gl = this.gl;
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return b;
  }

  _uploadFlowerInstances(flowerData) {
    const gl = this.gl;
    const posBuf = this._makeVbo(gl.ARRAY_BUFFER, flowerData.positions);
    const basisBuf = this._makeVbo(gl.ARRAY_BUFFER, flowerData.bases);
    const metaBuf = this._makeVbo(gl.ARRAY_BUFFER, flowerData.meta);
    return { count: flowerData.count, posBuf, basisBuf, metaBuf };
  }

  _bindFlowerInstanceAttribs(vao, inst, startLoc) {
    const gl = this.gl;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst.posBuf);
    gl.enableVertexAttribArray(startLoc);
    gl.vertexAttribPointer(startLoc, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(startLoc, 1);

    gl.bindBuffer(gl.ARRAY_BUFFER, inst.basisBuf);
    for (let k = 0; k < 3; k++) {
      const loc = startLoc + 1 + k;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 36, k * 12);
      gl.vertexAttribDivisor(loc, 1);
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, inst.metaBuf);
    gl.enableVertexAttribArray(startLoc + 4);
    gl.vertexAttribPointer(startLoc + 4, 4, gl.FLOAT, false, 32, 0);
    gl.vertexAttribDivisor(startLoc + 4, 1);
    gl.enableVertexAttribArray(startLoc + 5);
    gl.vertexAttribPointer(startLoc + 5, 4, gl.FLOAT, false, 32, 16);
    gl.vertexAttribDivisor(startLoc + 5, 1);
  }

  _uploadGeometry(heartData, lilyMesh, stamenMesh, crownMeshes, particles) {
    const gl = this.gl;

    // 1. Heart core mesh
    this.coreVao = gl.createVertexArray();
    gl.bindVertexArray(this.coreVao);
    this._makeVbo(gl.ARRAY_BUFFER, heartData.coreMesh.positions);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ARRAY_BUFFER, heartData.coreMesh.normals);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ARRAY_BUFFER, heartData.coreMesh.ao);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ELEMENT_ARRAY_BUFFER, heartData.coreMesh.indices);
    this.coreIndexCount = heartData.coreMesh.indices.length;
    gl.bindVertexArray(null);

    // 2. Coronary vessels
    this.vesselVao = gl.createVertexArray();
    gl.bindVertexArray(this.vesselVao);
    this._makeVbo(gl.ARRAY_BUFFER, heartData.vessels.positions);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ARRAY_BUFFER, heartData.vessels.uvs);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ARRAY_BUFFER, heartData.vessels.meta);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ELEMENT_ARRAY_BUFFER, heartData.vessels.indices);
    this.vesselIndexCount = heartData.vessels.indices.length;
    gl.bindVertexArray(null);

    // 3. Instanced surface spider lilies (petals)
    this.heartInst = this._uploadFlowerInstances(heartData.flowers);
    this.tunnelInst = this._uploadFlowerInstances(heartData.tunnelFlowers);

    const lilyPosBuf = this._makeVbo(gl.ARRAY_BUFFER, lilyMesh.positions);
    const lilyNormBuf = this._makeVbo(gl.ARRAY_BUFFER, lilyMesh.normals);
    const lilyUvBuf = this._makeVbo(gl.ARRAY_BUFFER, lilyMesh.uvs);
    const lilySeedBuf = this._makeVbo(gl.ARRAY_BUFFER, lilyMesh.seeds);
    const lilyIdxBuf = this._makeVbo(gl.ELEMENT_ARRAY_BUFFER, lilyMesh.indices);
    this.lilyIndexCount = lilyMesh.indices.length;

    const buildLilyVao = (inst) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, lilyPosBuf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, lilyNormBuf);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, lilyUvBuf);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, lilySeedBuf);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lilyIdxBuf);
      this._bindFlowerInstanceAttribs(vao, inst, 4);
      gl.bindVertexArray(null);
      return vao;
    };
    this.lilyHeartVao = buildLilyVao(this.heartInst);
    this.lilyTunnelVao = buildLilyVao(this.tunnelInst);

    // 4. Instanced surface stamens + golden anthers
    this.surfaceStamenVao = gl.createVertexArray();
    gl.bindVertexArray(this.surfaceStamenVao);
    this._makeVbo(gl.ARRAY_BUFFER, stamenMesh.positions);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ARRAY_BUFFER, stamenMesh.uvs);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ARRAY_BUFFER, stamenMesh.flags);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ELEMENT_ARRAY_BUFFER, stamenMesh.indices);
    this.surfaceStamenIndexCount = stamenMesh.indices.length;
    this._bindFlowerInstanceAttribs(this.surfaceStamenVao, this.heartInst, 3);
    gl.bindVertexArray(null);

    // 5. Hero electric-blue crown petals (108 ultra-high-res ruffled petals)
    this.crownVao = gl.createVertexArray();
    gl.bindVertexArray(this.crownVao);
    this._makeVbo(gl.ARRAY_BUFFER, crownMeshes.petals.positions);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ARRAY_BUFFER, crownMeshes.petals.normals);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ARRAY_BUFFER, crownMeshes.petals.uvs);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ARRAY_BUFFER, crownMeshes.petals.meta);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ELEMENT_ARRAY_BUFFER, crownMeshes.petals.indices);
    this.crownIndexCount = crownMeshes.petals.indices.length;
    gl.bindVertexArray(null);

    // 6. Hero towering electric-blue crown filaments
    this.crownStamenVao = gl.createVertexArray();
    gl.bindVertexArray(this.crownStamenVao);
    this._makeVbo(gl.ARRAY_BUFFER, crownMeshes.stamens.positions);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ARRAY_BUFFER, crownMeshes.stamens.uvs);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ARRAY_BUFFER, crownMeshes.stamens.meta);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ELEMENT_ARRAY_BUFFER, crownMeshes.stamens.indices);
    this.crownStamenIndexCount = crownMeshes.stamens.indices.length;
    gl.bindVertexArray(null);

    // Unit quad for billboards (anthers & bokeh particles)
    const quadCorners = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    const quadBuf = this._makeVbo(gl.ARRAY_BUFFER, quadCorners);

    // 7. Hero golden-amber crown anthers (108 instanced billboards)
    this.antherVao = gl.createVertexArray();
    gl.bindVertexArray(this.antherVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ARRAY_BUFFER, crownMeshes.anthers.centers);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);
    this._makeVbo(gl.ARRAY_BUFFER, crownMeshes.anthers.tangents);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(2, 1);
    this._makeVbo(gl.ARRAY_BUFFER, crownMeshes.anthers.meta);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(3, 1);
    this.antherCount = crownMeshes.anthers.count;
    gl.bindVertexArray(null);

    // 8. Floating atmospheric particles (instanced billboards)
    this.particleVao = gl.createVertexArray();
    gl.bindVertexArray(this.particleVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this._makeVbo(gl.ARRAY_BUFFER, particles.positions);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);
    this._makeVbo(gl.ARRAY_BUFFER, particles.attributes);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(2, 1);
    this._makeVbo(gl.ARRAY_BUFFER, particles.mode);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(3, 1);
    this.particleCount = particles.count;

    gl.bindVertexArray(null);
  }

  resize(width, height) {
    const w = Math.max(128, Math.floor(width));
    const h = Math.max(128, Math.floor(height));
    if (w === this.width && h === this.height && this.targets.scene) return;
    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;

    const gl = this.gl;
    Object.values(this.targets).forEach((t) => deleteTarget(gl, t));

    const useHalfFloat = this.hasFloatFbo && this.hasHalfFloatLinear;
    const internalFmt = useHalfFloat ? gl.RGBA16F : gl.RGBA8;
    const type = useHalfFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

    const q4w = Math.max(32, Math.floor(w / 4));
    const q4h = Math.max(32, Math.floor(h / 4));
    const q16w = Math.max(16, Math.floor(w / 12));
    const q16h = Math.max(16, Math.floor(h / 12));

    this.targets = {
      scene: createTarget(gl, w, h, internalFmt, gl.RGBA, type, true),
      tightA: createTarget(gl, q4w, q4h, internalFmt, gl.RGBA, type, false),
      tightB: createTarget(gl, q4w, q4h, internalFmt, gl.RGBA, type, false),
      wideA: createTarget(gl, q16w, q16h, internalFmt, gl.RGBA, type, false),
      wideB: createTarget(gl, q16w, q16h, internalFmt, gl.RGBA, type, false),
    };
  }

  render(state, elapsedSec) {
    const gl = this.gl;
    const { width: w, height: h, targets } = this;
    if (!targets.scene) return;

    const aspect = w / h;
    const view = mat4LookAt(state.eye, state.target, state.up);
    const proj = mat4Perspective((state.fovDeg * Math.PI) / 180, aspect, 0.08, 28.0);
    const vp = mat4Mul(proj, view);

    // Camera right & up vectors in world space (row 0 & row 1 of view matrix)
    const camRight = v3Norm([view[0], view[4], view[8]]);
    const camUp = v3Norm([view[1], view[5], view[9]]);

    const heartScreen = projectToScreenUv(vp, HEART_CENTER);
    const crownScreen = projectToScreenUv(vp, [MOUTH[0], MOUTH[1], MOUTH[2] + 0.14]);
    const crownPos = [MOUTH[0], MOUTH[1], MOUTH[2] - 0.03];

    // ---- PASS 1: HDR Scene Framebuffer ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.scene.fbo);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0.0018, 0.0016, 0.0055, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 1a. Atmospheric Backdrop
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(this.progBackdrop);
    gl.uniform2f(this._u(this.progBackdrop, 'uResolution'), w, h);
    gl.uniform2f(this._u(this.progBackdrop, 'uHeartScreen'), heartScreen[0], heartScreen[1]);
    gl.uniform2f(this._u(this.progBackdrop, 'uCrownScreen'), crownScreen[0], crownScreen[1]);
    gl.uniform1f(this._u(this.progBackdrop, 'uHeartScale'), 0.42 * (4.0 / Math.max(1.2, Math.hypot(
      state.eye[0] - HEART_CENTER[0],
      state.eye[1] - HEART_CENTER[1],
      state.eye[2] - HEART_CENTER[2]
    ))));
    gl.uniform1f(this._u(this.progBackdrop, 'uBreath'), state.breath);
    gl.uniform1f(this._u(this.progBackdrop, 'uBeat'), state.beat);
    gl.uniform1f(this._u(this.progBackdrop, 'uHeartGlow'), state.heartGlow);
    gl.uniform1f(this._u(this.progBackdrop, 'uSoloBlue'), state.soloBlue);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 1b. Opaque 3D Geometry
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);

    // Dark sculptural heart core
    if (state.coreVisibility > 0.01) {
      gl.useProgram(this.progCore);
      gl.uniformMatrix4fv(this._u(this.progCore, 'uViewProj'), false, vp);
      gl.uniform1f(this._u(this.progCore, 'uTime'), elapsedSec);
      gl.uniform1f(this._u(this.progCore, 'uBeat'), state.beat);
      gl.uniform1f(this._u(this.progCore, 'uBreath'), state.breath);
      gl.uniform3f(this._u(this.progCore, 'uCameraPos'), state.eye[0], state.eye[1], state.eye[2]);
      gl.uniform1f(this._u(this.progCore, 'uCoreVisibility'), state.coreVisibility);
      gl.bindVertexArray(this.coreVao);
      gl.drawElements(gl.TRIANGLES, this.coreIndexCount, gl.UNSIGNED_INT, 0);
    }

    // Surface spider-lily petal clusters (46,800+ curved 3D petals!)
    if (state.globalFade > 0.01 && state.bloomFront > -0.22) {
      gl.useProgram(this.progLily);
      gl.uniformMatrix4fv(this._u(this.progLily, 'uViewProj'), false, vp);
      gl.uniform1f(this._u(this.progLily, 'uTime'), elapsedSec);
      gl.uniform1f(this._u(this.progLily, 'uBeat'), state.beat);
      gl.uniform1f(this._u(this.progLily, 'uBreath'), state.breath);
      gl.uniform1f(this._u(this.progLily, 'uBloomFront'), state.bloomFront);
      gl.uniform1f(this._u(this.progLily, 'uGlobalFade'), state.globalFade);
      gl.uniform1f(this._u(this.progLily, 'uIsTunnel'), 0.0);
      gl.uniform3f(this._u(this.progLily, 'uCameraPos'), state.eye[0], state.eye[1], state.eye[2]);
      gl.bindVertexArray(this.lilyHeartVao);
      gl.drawElementsInstanced(gl.TRIANGLES, this.lilyIndexCount, gl.UNSIGNED_INT, 0, this.heartInst.count);
    }

    // Aortic tunnel flora for the 00:02 plunge shot
    if (state.tunnelAlpha > 0.01) {
      gl.useProgram(this.progLily);
      gl.uniformMatrix4fv(this._u(this.progLily, 'uViewProj'), false, vp);
      gl.uniform1f(this._u(this.progLily, 'uTime'), elapsedSec);
      gl.uniform1f(this._u(this.progLily, 'uBeat'), state.beat);
      gl.uniform1f(this._u(this.progLily, 'uBreath'), state.breath);
      gl.uniform1f(this._u(this.progLily, 'uBloomFront'), 1.5);
      gl.uniform1f(this._u(this.progLily, 'uGlobalFade'), state.tunnelAlpha);
      gl.uniform1f(this._u(this.progLily, 'uIsTunnel'), 1.0);
      gl.uniform3f(this._u(this.progLily, 'uCameraPos'), state.eye[0], state.eye[1], state.eye[2]);
      gl.bindVertexArray(this.lilyTunnelVao);
      gl.drawElementsInstanced(gl.TRIANGLES, this.lilyIndexCount, gl.UNSIGNED_INT, 0, this.tunnelInst.count);
    }

    // Hero electric-blue crown flower (108 iridescent silk petals!)
    gl.useProgram(this.progCrown);
    gl.uniformMatrix4fv(this._u(this.progCrown, 'uViewProj'), false, vp);
    gl.uniform1f(this._u(this.progCrown, 'uTime'), elapsedSec);
    gl.uniform1f(this._u(this.progCrown, 'uBreath'), state.breath);
    gl.uniform1f(this._u(this.progCrown, 'uBeat'), state.beat);
    gl.uniform1f(this._u(this.progCrown, 'uCrownOpen'), state.crownOpen);
    gl.uniform1f(this._u(this.progCrown, 'uCrownScale'), state.crownScale);
    gl.uniform1f(this._u(this.progCrown, 'uCrownGlow'), state.crownGlow);
    gl.uniform3f(this._u(this.progCrown, 'uCrownPos'), crownPos[0], crownPos[1], crownPos[2]);
    gl.uniform3f(this._u(this.progCrown, 'uCameraPos'), state.eye[0], state.eye[1], state.eye[2]);
    gl.bindVertexArray(this.crownVao);
    gl.drawElements(gl.TRIANGLES, this.crownIndexCount, gl.UNSIGNED_INT, 0);

    // 1c. Luminous Additive Filaments, Vessels, Anthers & Bokeh Particles
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);

    // Pulsing branching coronary vessels
    if (state.globalFade > 0.01 && state.bloomFront > -0.15) {
      gl.useProgram(this.progVessel);
      gl.uniformMatrix4fv(this._u(this.progVessel, 'uViewProj'), false, vp);
      gl.uniform1f(this._u(this.progVessel, 'uBeat'), state.beat);
      gl.uniform1f(this._u(this.progVessel, 'uBreath'), state.breath);
      gl.uniform1f(this._u(this.progVessel, 'uBloomFront'), state.bloomFront + 0.08);
      gl.uniform1f(this._u(this.progVessel, 'uGlobalFade'), state.globalFade);
      gl.bindVertexArray(this.vesselVao);
      gl.drawElements(gl.TRIANGLES, this.vesselIndexCount, gl.UNSIGNED_INT, 0);
    }

    // Surface lily stamens + tiny golden beads
    if (state.globalFade > 0.01 && state.bloomFront > -0.18) {
      gl.useProgram(this.progSurfaceStamen);
      gl.uniformMatrix4fv(this._u(this.progSurfaceStamen, 'uViewProj'), false, vp);
      gl.uniform1f(this._u(this.progSurfaceStamen, 'uTime'), elapsedSec);
      gl.uniform1f(this._u(this.progSurfaceStamen, 'uBeat'), state.beat);
      gl.uniform1f(this._u(this.progSurfaceStamen, 'uBreath'), state.breath);
      gl.uniform1f(this._u(this.progSurfaceStamen, 'uBloomFront'), state.bloomFront);
      gl.uniform1f(this._u(this.progSurfaceStamen, 'uGlobalFade'), state.globalFade);
      gl.bindVertexArray(this.surfaceStamenVao);
      gl.drawElementsInstanced(gl.TRIANGLES, this.surfaceStamenIndexCount, gl.UNSIGNED_INT, 0, this.heartInst.count);
    }

    // Hero towering electric-blue crown filaments
    gl.useProgram(this.progStamen);
    gl.uniformMatrix4fv(this._u(this.progStamen, 'uViewProj'), false, vp);
    gl.uniform1f(this._u(this.progStamen, 'uTime'), elapsedSec);
    gl.uniform1f(this._u(this.progStamen, 'uBreath'), state.breath);
    gl.uniform1f(this._u(this.progStamen, 'uCrownOpen'), state.crownOpen);
    gl.uniform1f(this._u(this.progStamen, 'uCrownScale'), state.crownScale);
    gl.uniform3f(this._u(this.progStamen, 'uCrownPos'), crownPos[0], crownPos[1], crownPos[2]);
    gl.uniform1f(this._u(this.progStamen, 'uBeat'), state.beat);
    gl.uniform1f(this._u(this.progStamen, 'uCrownGlow'), state.crownGlow);
    gl.bindVertexArray(this.crownStamenVao);
    gl.drawElements(gl.TRIANGLES, this.crownStamenIndexCount, gl.UNSIGNED_INT, 0);

    // Hero golden-amber T-shaped anthers
    gl.useProgram(this.progAnther);
    gl.uniformMatrix4fv(this._u(this.progAnther, 'uViewProj'), false, vp);
    gl.uniform3f(this._u(this.progAnther, 'uCamRight'), camRight[0], camRight[1], camRight[2]);
    gl.uniform3f(this._u(this.progAnther, 'uCamUp'), camUp[0], camUp[1], camUp[2]);
    gl.uniform1f(this._u(this.progAnther, 'uTime'), elapsedSec);
    gl.uniform1f(this._u(this.progAnther, 'uBreath'), state.breath);
    gl.uniform1f(this._u(this.progAnther, 'uCrownOpen'), state.crownOpen);
    gl.uniform1f(this._u(this.progAnther, 'uCrownScale'), state.crownScale);
    gl.uniform3f(this._u(this.progAnther, 'uCrownPos'), crownPos[0], crownPos[1], crownPos[2]);
    gl.uniform1f(this._u(this.progAnther, 'uBeat'), state.beat);
    gl.uniform1f(this._u(this.progAnther, 'uCrownGlow'), state.crownGlow);
    gl.bindVertexArray(this.antherVao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.antherCount);

    // Breathing atmospheric bokeh particles
    gl.useProgram(this.progParticle);
    gl.uniformMatrix4fv(this._u(this.progParticle, 'uViewProj'), false, vp);
    gl.uniform3f(this._u(this.progParticle, 'uCamRight'), camRight[0], camRight[1], camRight[2]);
    gl.uniform3f(this._u(this.progParticle, 'uCamUp'), camUp[0], camUp[1], camUp[2]);
    gl.uniform1f(this._u(this.progParticle, 'uTimeNorm'), state.t);
    gl.uniform1f(this._u(this.progParticle, 'uBreath'), state.breath);
    gl.uniform1f(this._u(this.progParticle, 'uVoidBlend'), state.voidBlend);
    gl.bindVertexArray(this.particleVao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.particleCount);

    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);

    // ---- PASS 2: Dual-Level Separable HDR Bloom ----
    gl.bindVertexArray(this.emptyVao);

    // Extract bright regions into tight bloom target
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.tightA.fbo);
    gl.viewport(0, 0, targets.tightA.w, targets.tightA.h);
    gl.useProgram(this.progBloomExtract);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, targets.scene.tex);
    gl.uniform1i(this._u(this.progBloomExtract, 'uScene'), 0);
    gl.uniform1f(this._u(this.progBloomExtract, 'uThreshold'), 0.42);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Tight bloom H + V blur
    this._blurPair(targets.tightA, targets.tightB, 1.35);

    // Wide bloom downsample & multi-pass blur
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.wideA.fbo);
    gl.viewport(0, 0, targets.wideA.w, targets.wideA.h);
    gl.useProgram(this.progBloomBlur);
    gl.bindTexture(gl.TEXTURE_2D, targets.tightA.tex);
    gl.uniform1i(this._u(this.progBloomBlur, 'uTex'), 0);
    gl.uniform2f(this._u(this.progBloomBlur, 'uDirection'), 1.0 / targets.wideA.w, 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this._blurPair(targets.wideA, targets.wideB, 1.75);
    this._blurPair(targets.wideA, targets.wideB, 2.35);

    // ---- PASS 3: Final Filmic Composite ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.progComposite);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, targets.scene.tex);
    gl.uniform1i(this._u(this.progComposite, 'uScene'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, targets.tightA.tex);
    gl.uniform1i(this._u(this.progComposite, 'uBloomTight'), 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, targets.wideA.tex);
    gl.uniform1i(this._u(this.progComposite, 'uBloomWide'), 2);
    gl.uniform1f(this._u(this.progComposite, 'uGainTight'), state.bloomTight);
    gl.uniform1f(this._u(this.progComposite, 'uGainWide'), state.bloomWide);
    gl.uniform1f(this._u(this.progComposite, 'uExposure'), 1.24);
    gl.uniform1f(this._u(this.progComposite, 'uTime'), elapsedSec);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindVertexArray(null);
  }

  _blurPair(src, tmp, spread) {
    const gl = this.gl;
    gl.useProgram(this.progBloomBlur);
    gl.uniform1i(this._u(this.progBloomBlur, 'uTex'), 0);

    // Horizontal pass: src -> tmp
    gl.bindFramebuffer(gl.FRAMEBUFFER, tmp.fbo);
    gl.viewport(0, 0, tmp.w, tmp.h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform2f(this._u(this.progBloomBlur, 'uDirection'), spread / tmp.w, 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Vertical pass: tmp -> src
    gl.bindFramebuffer(gl.FRAMEBUFFER, src.fbo);
    gl.viewport(0, 0, src.w, src.h);
    gl.bindTexture(gl.TEXTURE_2D, tmp.tex);
    gl.uniform2f(this._u(this.progBloomBlur, 'uDirection'), 0.0, spread / src.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  dispose() {
    const gl = this.gl;
    Object.values(this.targets).forEach((t) => deleteTarget(gl, t));
  }
}
