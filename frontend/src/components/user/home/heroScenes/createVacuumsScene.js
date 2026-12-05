import * as THREE from 'three';
import {
  bindCarouselInteractions,
  computeShortestStepDiff,
  createBaseRenderer,
  wrapOffset,
} from './sceneUtils';

const VACUUM_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const VACUUM_FRAGMENT_SHADER = `
  uniform sampler2D uTexture;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uTexture, vUv);
    float cornerAlpha = texture2D(uTexture, vec2(0.01, 0.01)).a;
    float hasTransparentBg = step(cornerAlpha, 0.5);

    float maxC = max(tex.r, max(tex.g, tex.b));
    float minC = min(tex.r, min(tex.g, tex.b));
    float chroma = maxC - minC;

    // Fallback white-key only until the flood-filled cutout texture swaps in
    float whiteMask = smoothstep(0.968, 0.992, minC) * (1.0 - smoothstep(0.012, 0.04, chroma));
    float keyFactor = mix(1.0 - whiteMask, 1.0, hasTransparentBg);

    float edgeX = smoothstep(0.0, 0.015, vUv.x) * smoothstep(1.0, 0.985, vUv.x);
    float edgeY = smoothstep(0.0, 0.015, vUv.y) * smoothstep(1.0, 0.985, vUv.y);
    float alpha = tex.a * keyFactor * edgeX * edgeY * uOpacity;
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(tex.rgb, alpha);
  }
`;

// Architectural clean-air studio aura with soft concentric sonic/breeze light ripples
const AURA_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uPulse;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv - vec2(0.5, 0.52);
    float dist = length(p * vec2(1.0, 1.18));

    float coreGlow = exp(-dist * dist * 5.8);
    float drift = sin(uTime * 0.55) * 0.04;
    float aquaGlow = exp(-length(p - vec2(0.09 + drift, -0.05)) * 4.4);
    float goldGlow = exp(-length(p + vec2(0.1 - drift, 0.05)) * 4.6);

    float ripplePhase = dist * 16.0 - uTime * 1.15;
    float rippleWave = 0.5 + 0.5 * cos(ripplePhase);
    float rippleMask = smoothstep(0.1, 0.65, rippleWave) * exp(-dist * dist * 5.2) * smoothstep(0.08, 0.25, dist);

    vec3 studioLight = vec3(0.98, 0.99, 1.0);
    vec3 aquaAccent = vec3(0.06, 0.65, 0.82);
    vec3 champagneAccent = vec3(0.84, 0.56, 0.18);

    vec3 color = mix(studioLight, aquaAccent, aquaGlow * (0.18 + uPulse * 0.14));
    color = mix(color, champagneAccent, goldGlow * (0.14 + uPulse * 0.1));
    color = mix(color, aquaAccent, rippleMask * (0.18 + uPulse * 0.18));

    float alpha = coreGlow * (0.56 + uPulse * 0.16) + rippleMask * (0.1 + uPulse * 0.08);
    gl_FragColor = vec4(color, alpha);
  }
`;

// Subtle swirling clean-air micro-motes unique to Vacuums
const BREEZE_MOTE_VERTEX_SHADER = `
  attribute float aScale;
  attribute float aPhase;
  uniform float uTime;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    float swirl = uTime * 0.22 + aPhase;
    pos.x += cos(swirl) * 0.26;
    pos.z += sin(swirl) * 0.22;
    pos.y = mod(pos.y + uTime * 0.14 + 2.2, 4.4) - 2.2;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aScale * (116.0 / -mvPosition.z);
    vAlpha = smoothstep(-2.2, -0.9, pos.y) * (1.0 - smoothstep(0.9, 2.2, pos.y));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const BREEZE_MOTE_FRAGMENT_SHADER = `
  varying float vAlpha;

  void main() {
    float dist = distance(gl_PointCoord, vec2(0.5));
    if (dist > 0.5) discard;
    float soft = pow(1.0 - dist * 2.0, 1.9);
    gl_FragColor = vec4(0.12, 0.56, 0.72, soft * vAlpha * 0.22);
  }
`;

/**
 * Flood-fills exterior near-white background when needed, trims empty margin
 * tightly around the product, and normalizes all vacuums onto a bottom-grounded
 * 900x900 canvas so tall omni stations and compact docks align seamlessly.
 */
function buildExteriorCutoutTexture(sourceImage) {
  const srcW = sourceImage.naturalWidth || sourceImage.width;
  const srcH = sourceImage.naturalHeight || sourceImage.height;
  if (!srcW || !srcH) return null;

  const workMax = 960;
  const scale = Math.min(1, workMax / Math.max(srcW, srcH));
  const w = Math.max(2, Math.round(srcW * scale));
  const h = Math.max(2, Math.round(srcH * scale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = w;
  workCanvas.height = h;
  const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!workCtx) return null;

  workCtx.drawImage(sourceImage, 0, 0, w, h);
  const imgData = workCtx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Skip white flood-fill for already-transparent studio PNG cutouts
  const cornerIdx = [0, w - 1, (h - 1) * w, h * w - 1];
  const hasTransparentCorners = cornerIdx.every((idx) => data[idx * 4 + 3] < 24);

  const total = w * h;
  if (!hasTransparentCorners) {
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const isExteriorWhite = (idx) => {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const a = data[p + 3];
      if (a < 20) return true;
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      return minC >= 238 && maxC - minC <= 18;
    };

    const enqueueIfBg = (x, y) => {
      const idx = y * w + x;
      if (visited[idx] || !isExteriorWhite(idx)) return;
      visited[idx] = 1;
      queue[tail++] = idx;
    };

    for (let x = 0; x < w; x++) {
      enqueueIfBg(x, 0);
      enqueueIfBg(x, h - 1);
    }
    for (let y = 1; y < h - 1; y++) {
      enqueueIfBg(0, y);
      enqueueIfBg(w - 1, y);
    }

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w;
      const y = (idx - x) / w;

      if (x > 0) enqueueIfBg(x - 1, y);
      if (x < w - 1) enqueueIfBg(x + 1, y);
      if (y > 0) enqueueIfBg(x, y - 1);
      if (y < h - 1) enqueueIfBg(x, y + 1);
    }

    for (let i = 0; i < total; i++) {
      if (visited[i]) {
        data[i * 4 + 3] = 0;
      } else {
        const x = i % w;
        const y = (i - x) / w;
        const touchesBg =
          (x > 0 && visited[i - 1]) ||
          (x < w - 1 && visited[i + 1]) ||
          (y > 0 && visited[i - w]) ||
          (y < h - 1 && visited[i + w]);

        if (touchesBg) {
          const p = i * 4;
          const minC = Math.min(data[p], data[p + 1], data[p + 2]);
          const maxC = Math.max(data[p], data[p + 1], data[p + 2]);
          if (minC >= 216 && maxC - minC <= 20) {
            const fade = Math.max(0, Math.min(1, (244 - minC) / 28));
            data[p + 3] = Math.round(data[p + 3] * fade);
          }
        }
      }
    }

    workCtx.putImageData(imgData, 0, 0);
  }

  // Locate tight non-transparent bounding box for consistent size and grounding
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    minX = 0;
    minY = 0;
    maxX = w - 1;
    maxY = h - 1;
  }

  const bboxW = maxX - minX + 1;
  const bboxH = maxY - minY + 1;

  const outSize = 900;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outSize;
  outCanvas.height = outSize;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return null;

  const maxDrawW = outSize * 0.88;
  const maxDrawH = outSize * 0.88;
  const fitScale = Math.min(maxDrawW / bboxW, maxDrawH / bboxH);
  const drawW = Math.round(bboxW * fitScale);
  const drawH = Math.round(bboxH * fitScale);

  const destX = Math.round((outSize - drawW) * 0.5);
  const bottomBaseline = outSize * 0.93;
  const destY = Math.round(bottomBaseline - drawH);

  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(workCanvas, minX, minY, bboxW, bboxH, destX, destY, drawW, drawH);

  const cutoutTexture = new THREE.CanvasTexture(outCanvas);
  cutoutTexture.colorSpace = THREE.SRGBColorSpace;
  cutoutTexture.minFilter = THREE.LinearFilter;
  cutoutTexture.magFilter = THREE.LinearFilter;
  cutoutTexture.needsUpdate = true;
  return cutoutTexture;
}

/**
 * Mounts the architectural clean-air studio 3D Vacuums gallery scene
 * (matching Humanoids' clean studio aesthetic without floating 3D geometric props).
 */
export function createVacuumsScene({
  host,
  containerEl,
  units,
  targetStepRef,
  switchPulseRef,
  onActiveChange,
}) {
  const count = units.length;
  const scene = new THREE.Scene();

  const width = host.clientWidth || 760;
  const height = host.clientHeight || 500;

  const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 60);
  camera.position.set(0, 0.12, 6.95);

  const renderer = createBaseRenderer(host, width, height);

  const stageGroup = new THREE.Group();
  const isNarrow = width < 760;
  stageGroup.position.set(isNarrow ? 0 : 1.02, isNarrow ? -0.14 : 0.04, 0);
  scene.add(stageGroup);

  const auraGeo = new THREE.PlaneGeometry(7.6, 5.4);
  const auraMat = new THREE.ShaderMaterial({
    vertexShader: VACUUM_VERTEX_SHADER,
    fragmentShader: AURA_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uPulse: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
  });
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.position.set(0, 0.08, -1.6);
  stageGroup.add(auraMesh);

  const moteCount = 36;
  const motePositions = new Float32Array(moteCount * 3);
  const moteScales = new Float32Array(moteCount);
  const motePhases = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 9.0;
    motePositions[i * 3 + 1] = (Math.random() - 0.5) * 4.4;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 4.0 - 0.6;
    moteScales[i] = 0.6 + Math.random() * 1.1;
    motePhases[i] = Math.random() * Math.PI * 2;
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('aScale', new THREE.BufferAttribute(moteScales, 1));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhases, 1));
  const moteMat = new THREE.ShaderMaterial({
    vertexShader: BREEZE_MOTE_VERTEX_SHADER,
    fragmentShader: BREEZE_MOTE_FRAGMENT_SHADER,
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  stageGroup.add(motes);

  const loader = new THREE.TextureLoader();
  const cardGeometry = new THREE.PlaneGeometry(2.55, 2.55);
  const texturesToDispose = new Set();
  const vacuumMaterials = [];
  const vacuumMeshes = [];
  let isDisposed = false;

  units.forEach((unit, index) => {
    const aspectRef = { aspect: 1 };
    let mat;
    let mesh;

    const rawTexture = loader.load(unit.image, (loaded) => {
      if (isDisposed || !loaded?.image) return;
      const cutoutTex = buildExteriorCutoutTexture(loaded.image);
      if (cutoutTex && mat && mesh) {
        texturesToDispose.add(cutoutTex);
        mat.uniforms.uTexture.value = cutoutTex;
        mesh.visible = true;
        texturesToDispose.delete(loaded);
        loaded.dispose();
      }
    });
    rawTexture.colorSpace = THREE.SRGBColorSpace;
    rawTexture.minFilter = THREE.LinearFilter;
    rawTexture.magFilter = THREE.LinearFilter;
    texturesToDispose.add(rawTexture);

    mat = new THREE.ShaderMaterial({
      vertexShader: VACUUM_VERTEX_SHADER,
      fragmentShader: VACUUM_FRAGMENT_SHADER,
      uniforms: {
        uTexture: { value: rawTexture },
        uOpacity: { value: index === 0 ? 1.0 : 0.3 },
      },
      transparent: true,
      depthWrite: false,
    });
    vacuumMaterials.push(mat);

    mesh = new THREE.Mesh(cardGeometry, mat);
    mesh.visible = false;
    mesh.userData = { unitIndex: index, aspectRef };
    stageGroup.add(mesh);
    vacuumMeshes.push(mesh);
  });

  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let continuousPos = targetStepRef.current;

  const unbindPointer = bindCarouselInteractions({
    host,
    containerEl,
    camera,
    pickables: vacuumMeshes,
    count,
    ignoreSelector: '.hero-interactive-ui',
    pointer,
    onStepDelta: (delta) => {
      targetStepRef.current += delta;
      switchPulseRef.current = 1;
      onActiveChange(((targetStepRef.current % count) + count) % count);
    },
    onFocusIndex: (targetIndex) => {
      const diff = computeShortestStepDiff(targetIndex, targetStepRef.current, count);
      if (diff === 0) return;
      targetStepRef.current += diff;
      switchPulseRef.current = 1;
      onActiveChange(targetIndex);
    },
    isPickableVisible: (obj) => obj.material.uniforms.uOpacity.value > 0.12,
  });

  const resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry) return;
    const nextW = Math.max(1, Math.floor(entry.contentRect.width));
    const nextH = Math.max(1, Math.floor(entry.contentRect.height));

    camera.aspect = nextW / nextH;
    camera.updateProjectionMatrix();
    renderer.setSize(nextW, nextH);

    const compact = nextW < 760;
    stageGroup.position.x = compact ? 0 : 1.02;
    stageGroup.position.y = compact ? -0.14 : 0.04;
    camera.position.z = compact ? 7.55 : 6.95;
  });
  resizeObserver.observe(host);

  const clock = new THREE.Clock();
  let frameId = 0;

  const animate = () => {
    frameId = requestAnimationFrame(animate);
    const elapsed = clock.getElapsedTime();

    pointer.x += (pointer.targetX - pointer.x) * 0.06;
    pointer.y += (pointer.targetY - pointer.y) * 0.06;

    const deltaPos = targetStepRef.current - continuousPos;
    continuousPos += deltaPos * 0.085;
    switchPulseRef.current *= 0.93;

    const bankTilt = Math.max(-0.14, Math.min(0.14, -deltaPos * 0.085));

    for (let i = 0; i < count; i++) {
      const mesh = vacuumMeshes[i];

      const offset = wrapOffset(i, continuousPos, count);
      const absOffset = Math.abs(offset);

      const arcAngle = offset * 0.78;
      const x = Math.sin(arcAngle) * 3.05;
      const z = 1.65 - (1 - Math.cos(arcAngle)) * 3.65 - absOffset * 0.35;
      const focus = Math.max(0, 1 - absOffset / 2.05);

      const floatY = Math.sin(elapsed * 1.35 + i * 0.9) * 0.025 * (0.3 + focus * 0.7);
      const y = 0.01 + floatY + absOffset * 0.045;

      mesh.position.set(x, y, z);

      const scale = 0.52 + Math.pow(focus, 1.35) * 0.56;
      const aspect = mesh.userData.aspectRef?.aspect || 1;
      mesh.scale.set(scale * aspect, scale, scale);

      mesh.rotation.y = -arcAngle * 0.38 + pointer.x * 0.14 * focus;
      mesh.rotation.x = pointer.y * -0.045 * focus;
      mesh.rotation.z = bankTilt * (0.25 + focus * 0.75);
      mesh.renderOrder = Math.round((10 - absOffset) * 100);

      const opacity = absOffset > 2.05 ? 0 : Math.pow(Math.max(0, 1 - absOffset / 2.05), 1.45);
      mesh.material.uniforms.uOpacity.value = opacity;
    }

    auraMat.uniforms.uTime.value = elapsed;
    auraMat.uniforms.uPulse.value = switchPulseRef.current;
    moteMat.uniforms.uTime.value = elapsed;

    camera.position.x = pointer.x * 0.24;
    camera.position.y = 0.12 + pointer.y * 0.14;
    camera.lookAt(stageGroup.position.x * 0.34, -0.02, 0);

    renderer.render(scene, camera);
  };

  animate();

  return () => {
    isDisposed = true;
    cancelAnimationFrame(frameId);
    resizeObserver.disconnect();
    unbindPointer();

    auraGeo.dispose();
    auraMat.dispose();
    moteGeo.dispose();
    moteMat.dispose();
    cardGeometry.dispose();
    texturesToDispose.forEach((tex) => tex.dispose());
    texturesToDispose.clear();
    vacuumMaterials.forEach((mat) => mat.dispose());
    renderer.dispose();
    if (renderer.domElement.parentNode === host) {
      host.removeChild(renderer.domElement);
    }
  };
}
