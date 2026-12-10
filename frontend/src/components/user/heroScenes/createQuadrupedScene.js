// 3D Scene Builder (Three.js Utility)

import * as THREE from 'three';
import {
  bindCarouselInteractions,
  computeShortestStepDiff,
  createBaseRenderer,
  wrapOffset,
} from './sceneUtils';

// --- GLSL Shaders (GPU Programs) ---
const QUADRUPED_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const QUADRUPED_FRAGMENT_SHADER = `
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

    // Cleanly remove white/off-white studio backgrounds while keeping metallic & colored chassis intact
    float whiteMask = smoothstep(0.92, 0.975, minC) * (1.0 - smoothstep(0.015, 0.06, chroma));
    float keyFactor = mix(1.0 - whiteMask, 1.0, hasTransparentBg);

    float edgeX = smoothstep(0.0, 0.02, vUv.x) * smoothstep(1.0, 0.98, vUv.x);
    float edgeY = smoothstep(0.0, 0.02, vUv.y) * smoothstep(1.0, 0.98, vUv.y);
    float alpha = tex.a * keyFactor * edgeX * edgeY * uOpacity;

    if (alpha < 0.01) discard;
    gl_FragColor = vec4(tex.rgb, alpha);
  }
`;

// Architectural studio aura with subtle sweeping LiDAR terrain contour lines (no 3D toy shapes)
const AURA_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uPulse;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv - vec2(0.5, 0.52);
    float dist = length(p * vec2(0.95, 1.18));

    float coreGlow = exp(-dist * dist * 5.8);
    float drift = sin(uTime * 0.5) * 0.04;
    float amberGlow = exp(-length(p - vec2(0.09 + drift, -0.05)) * 4.3);
    float cyanGlow = exp(-length(p + vec2(0.11 - drift, 0.05)) * 4.6);

    // Subtle undulating LiDAR contour bands in the lower studio field
    float waveY = p.y + 0.12 + sin(p.x * 5.5 + uTime * 0.65) * 0.028 + cos(p.x * 3.0 - uTime * 0.4) * 0.018;
    float contourWave = abs(fract(waveY * 7.5 - uTime * 0.14) - 0.5);
    float contourLine = (1.0 - smoothstep(0.0, 0.045, contourWave)) * exp(-dist * dist * 4.2) * smoothstep(0.22, -0.25, p.y);

    vec3 studioLight = vec3(1.0, 0.99, 0.98);
    vec3 amberAccent = vec3(0.98, 0.56, 0.18);
    vec3 lidarCyan = vec3(0.22, 0.72, 0.95);

    vec3 color = mix(studioLight, amberAccent, amberGlow * (0.15 + uPulse * 0.12));
    color = mix(color, lidarCyan, cyanGlow * (0.11 + uPulse * 0.1));
    color = mix(color, mix(amberAccent, lidarCyan, 0.5), contourLine * (0.28 + uPulse * 0.2));

    float alpha = coreGlow * (0.48 + uPulse * 0.16) + contourLine * (0.11 + uPulse * 0.08);
    gl_FragColor = vec4(color, alpha);
  }
`;

// Diagonal terrain airflow dust motes unique to Quadrupeds
const AIRFLOW_MOTE_VERTEX_SHADER = `
  attribute float aScale;
  attribute float aPhase;
  uniform float uTime;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.x = mod(pos.x + uTime * 0.24 + 4.8, 9.6) - 4.8;
    pos.y += sin(uTime * 0.65 + aPhase + pos.x * 0.45) * 0.14;
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aScale * (118.0 / -mvPosition.z);

    float fadeX = smoothstep(-4.8, -2.2, pos.x) * (1.0 - smoothstep(2.2, 4.8, pos.x));
    float fadeY = smoothstep(-2.2, -0.9, pos.y) * (1.0 - smoothstep(0.9, 2.2, pos.y));
    vAlpha = fadeX * fadeY;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const AIRFLOW_MOTE_FRAGMENT_SHADER = `
  varying float vAlpha;

  void main() {
    float dist = distance(gl_PointCoord, vec2(0.5));
    if (dist > 0.5) discard;
    float soft = pow(1.0 - dist * 2.0, 1.9);
    gl_FragColor = vec4(0.76, 0.46, 0.18, soft * vAlpha * 0.24);
  }
`;

/**
 * Mounts the architectural all-terrain studio 3D Quadrupeds gallery scene
 * (matching Humanoids' clean studio aesthetic without floating 3D geometric props).
 */
export function createQuadrupedScene({
  host,
  containerEl,
  units,
  targetStepRef,
  switchPulseRef,
  onActiveChange,
}) {
  // --- Scene Setup & Camera ---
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

  // --- Background Aura & Airflow Particles ---
  const auraGeo = new THREE.PlaneGeometry(7.6, 5.4);
  const auraMat = new THREE.ShaderMaterial({
    vertexShader: QUADRUPED_VERTEX_SHADER,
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

  const moteCount = 38;
  const motePositions = new Float32Array(moteCount * 3);
  const moteScales = new Float32Array(moteCount);
  const motePhases = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 9.6;
    motePositions[i * 3 + 1] = (Math.random() - 0.5) * 4.2;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 4.0 - 0.6;
    moteScales[i] = 0.6 + Math.random() * 1.1;
    motePhases[i] = Math.random() * Math.PI * 2;
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('aScale', new THREE.BufferAttribute(moteScales, 1));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhases, 1));
  const moteMat = new THREE.ShaderMaterial({
    vertexShader: AIRFLOW_MOTE_VERTEX_SHADER,
    fragmentShader: AIRFLOW_MOTE_FRAGMENT_SHADER,
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  stageGroup.add(motes);

  // --- Product Card Meshes & Textures ---
  const loader = new THREE.TextureLoader();
  const cardGeometry = new THREE.PlaneGeometry(2.45, 2.45);
  const textures = [];
  const quadMaterials = [];
  const quadMeshes = [];

  units.forEach((unit, index) => {
    const aspectRef = { aspect: 1 };
    const texture = loader.load(unit.image, (loaded) => {
      if (loaded.image?.width && loaded.image?.height) {
        aspectRef.aspect = loaded.image.width / loaded.image.height;
      }
    });
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    textures.push(texture);

    const mat = new THREE.ShaderMaterial({
      vertexShader: QUADRUPED_VERTEX_SHADER,
      fragmentShader: QUADRUPED_FRAGMENT_SHADER,
      uniforms: {
        uTexture: { value: texture },
        uOpacity: { value: index === 0 ? 1.0 : 0.3 },
      },
      transparent: true,
      depthWrite: false,
    });
    quadMaterials.push(mat);

    const mesh = new THREE.Mesh(cardGeometry, mat);
    mesh.userData = { unitIndex: index, aspectRef };
    stageGroup.add(mesh);
    quadMeshes.push(mesh);
  });

  // --- Mouse / Drag Interactions & Resize Handling ---
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let continuousPos = targetStepRef.current;

  const unbindPointer = bindCarouselInteractions({
    host,
    containerEl,
    camera,
    pickables: quadMeshes,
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

  // --- Animation Loop (Runs Every Frame) ---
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
      const mesh = quadMeshes[i];

      const offset = wrapOffset(i, continuousPos, count);
      const absOffset = Math.abs(offset);

      const arcAngle = offset * 0.68;
      const x = Math.sin(arcAngle) * 3.15;
      const z = 1.65 - (1 - Math.cos(arcAngle)) * 3.75 - absOffset * 0.35;
      const focus = Math.max(0, 1 - absOffset / 2.15);

      const floatY = Math.sin(elapsed * 1.45 + i * 0.9) * 0.026 * (0.3 + focus * 0.7);
      const y = 0.01 + floatY + absOffset * 0.045;

      mesh.position.set(x, y, z);

      const scale = 0.52 + Math.pow(focus, 1.35) * 0.56;
      const aspect = mesh.userData.aspectRef?.aspect || 1;
      mesh.scale.set(scale * aspect, scale, scale);

      mesh.rotation.y = -arcAngle * 0.4 + pointer.x * 0.14 * focus;
      mesh.rotation.x = pointer.y * -0.045 * focus;
      mesh.rotation.z = bankTilt * (0.25 + focus * 0.75);
      mesh.renderOrder = Math.round((10 - absOffset) * 100);

      const opacity = absOffset > 2.2 ? 0 : Math.pow(Math.max(0, 1 - absOffset / 2.2), 1.45);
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

  // --- Cleanup Function (Runs on Unmount) ---
  return () => {
    cancelAnimationFrame(frameId);
    resizeObserver.disconnect();
    unbindPointer();

    auraGeo.dispose();
    auraMat.dispose();
    moteGeo.dispose();
    moteMat.dispose();
    cardGeometry.dispose();
    textures.forEach((tex) => tex.dispose());
    quadMaterials.forEach((mat) => mat.dispose());
    renderer.dispose();
    if (renderer.domElement.parentNode === host) {
      host.removeChild(renderer.domElement);
    }
  };
}
