// Three.js 3D Scene Module — AI Toys & Pets Hero Showcase

import * as THREE from 'three';
import {
  bindCarouselInteractions,
  computeShortestStepDiff,
  createBaseRenderer,
  wrapOffset,
} from './sceneUtils';

// --- GLSL Shaders (Toy Cards & Sparkles) ---
const TOY_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const TOY_FRAGMENT_SHADER = `
  uniform sampler2D uTexture;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uTexture, vUv);
    float edgeX = smoothstep(0.0, 0.02, vUv.x) * smoothstep(1.0, 0.98, vUv.x);
    float edgeY = smoothstep(0.0, 0.02, vUv.y) * smoothstep(1.0, 0.98, vUv.y);
    float alpha = tex.a * edgeX * edgeY * uOpacity;
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(tex.rgb, alpha);
  }
`;

const SPARKLE_VERTEX_SHADER = `
  attribute float aScale;
  attribute vec3 aColor;
  attribute float aPhase;
  uniform float uTime;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec3 pos = position;
    pos.y = mod(pos.y + uTime * 0.22 + 2.5, 5.0) - 2.5;
    pos.x += sin(uTime * 0.75 + aPhase) * 0.16;
    pos.z += cos(uTime * 0.55 + aPhase) * 0.12;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float twinkle = 0.65 + 0.35 * sin(uTime * 3.4 + aPhase * 3.0);
    gl_PointSize = aScale * twinkle * (140.0 / -mvPosition.z);

    float edgeFade = smoothstep(-2.5, -1.4, pos.y) * (1.0 - smoothstep(1.4, 2.5, pos.y));
    vAlpha = edgeFade * twinkle;
    vColor = aColor;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const SPARKLE_FRAGMENT_SHADER = `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float crossSpark = exp(-abs(uv.x) * 14.0) * exp(-abs(uv.y) * 5.0)
                     + exp(-abs(uv.y) * 14.0) * exp(-abs(uv.x) * 5.0);
    float core = pow(1.0 - d * 2.0, 2.2);
    float intensity = clamp(core * 0.65 + crossSpark * 0.6, 0.0, 1.0);
    gl_FragColor = vec4(vColor, intensity * vAlpha * 0.58);
  }
`;

// --- Config & Floating Charm Helpers ---
const CHARM_SPECS = [
  { kind: 'sphere', pos: [-2.4, 1.25, -1.4], scale: 0.22, color: 0x2dd4bf, speed: 0.9 },
  { kind: 'torus', pos: [2.5, 1.15, -1.7], scale: 0.26, color: 0xfb7185, speed: 1.1 },
  { kind: 'octa', pos: [-2.85, -0.75, -1.1], scale: 0.21, color: 0xfbbf24, speed: 1.3 },
  { kind: 'capsule', pos: [2.75, -0.8, -1.3], scale: 0.2, color: 0xa78bfa, speed: 0.85 },
  { kind: 'sphere', pos: [0.35, 1.65, -2.2], scale: 0.16, color: 0x38bdf8, speed: 1.2 },
  { kind: 'octa', pos: [-1.15, 1.5, -2.4], scale: 0.18, color: 0xf472b6, speed: 1.05 },
  { kind: 'torus', pos: [1.6, -1.35, -1.9], scale: 0.19, color: 0x4ade80, speed: 0.95 },
  { kind: 'capsule', pos: [-1.8, -1.35, -1.8], scale: 0.17, color: 0x60a5fa, speed: 1.15 },
];

function createPlayfulCharms(stageGroup) {
  const charmGroup = new THREE.Group();
  stageGroup.add(charmGroup);

  const geometries = {
    sphere: new THREE.SphereGeometry(1, 24, 24),
    torus: new THREE.TorusGeometry(0.78, 0.3, 18, 36),
    octa: new THREE.OctahedronGeometry(0.95, 0),
    capsule: new THREE.CapsuleGeometry(0.45, 0.85, 8, 16),
  };

  const materials = [];
  const charms = CHARM_SPECS.map((spec, idx) => {
    const mat = new THREE.MeshStandardMaterial({
      color: spec.color,
      emissive: spec.color,
      emissiveIntensity: 0.22,
      roughness: 0.24,
      metalness: 0.1,
      transparent: true,
      opacity: 0.85,
    });
    materials.push(mat);

    const mesh = new THREE.Mesh(geometries[spec.kind], mat);
    mesh.position.set(...spec.pos);
    mesh.scale.setScalar(spec.scale);
    mesh.rotation.set(idx * 0.7, idx * 1.1, idx * 0.4);
    charmGroup.add(mesh);

    return { mesh, basePos: [...spec.pos], speed: spec.speed, phase: idx * 1.15 };
  });

  return {
    charms,
    dispose: () => {
      Object.values(geometries).forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

// --- Main Scene Factory ---
/**
 * Mounts the sunlit pastel 3D showcase for AI Toys & Pets.
 */
export function createToysScene({
  host,
  containerEl,
  units,
  targetStepRef,
  switchPulseRef,
  onActiveChange,
}) {
  // --- Scene, Camera, Renderer & Lighting Setup ---
  const count = units.length;
  const scene = new THREE.Scene();

  const width = host.clientWidth || 760;
  const height = host.clientHeight || 500;

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
  camera.position.set(0, 0.16, 6.85);

  const renderer = createBaseRenderer(host, width, height);

  const ambientLight = new THREE.AmbientLight(0xffffff, 1.35);
  const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.4);
  keyLight.position.set(3, 5, 4);
  const rimLight = new THREE.PointLight(0xf472b6, 1.6, 16);
  rimLight.position.set(-3, 2, 2);
  scene.add(ambientLight, keyLight, rimLight);

  const stageGroup = new THREE.Group();
  const isNarrow = width < 760;
  stageGroup.position.set(isNarrow ? 0 : 1.02, isNarrow ? -0.28 : -0.02, 0);
  scene.add(stageGroup);

  // --- Floating Charms & Confetti Sparkle Particles ---
  const { charms, dispose: disposeCharms } = createPlayfulCharms(stageGroup);

  const sparkleCount = 52;
  const sparklePos = new Float32Array(sparkleCount * 3);
  const sparkleScales = new Float32Array(sparkleCount);
  const sparkleColors = new Float32Array(sparkleCount * 3);
  const sparklePhases = new Float32Array(sparkleCount);
  const confettiPalette = [
    new THREE.Color('#0d9488'),
    new THREE.Color('#f43f5e'),
    new THREE.Color('#f59e0b'),
    new THREE.Color('#7c3aed'),
    new THREE.Color('#0284c7'),
  ];

  for (let i = 0; i < sparkleCount; i++) {
    sparklePos[i * 3] = (Math.random() - 0.5) * 9.8;
    sparklePos[i * 3 + 1] = (Math.random() - 0.5) * 5.0;
    sparklePos[i * 3 + 2] = (Math.random() - 0.5) * 4.5 - 0.8;
    sparkleScales[i] = 0.8 + Math.random() * 1.5;
    sparklePhases[i] = Math.random() * Math.PI * 2;
    const c = confettiPalette[i % confettiPalette.length];
    sparkleColors[i * 3] = c.r;
    sparkleColors[i * 3 + 1] = c.g;
    sparkleColors[i * 3 + 2] = c.b;
  }

  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePos, 3));
  sparkleGeo.setAttribute('aScale', new THREE.BufferAttribute(sparkleScales, 1));
  sparkleGeo.setAttribute('aColor', new THREE.BufferAttribute(sparkleColors, 3));
  sparkleGeo.setAttribute('aPhase', new THREE.BufferAttribute(sparklePhases, 1));

  const sparkleMat = new THREE.ShaderMaterial({
    vertexShader: SPARKLE_VERTEX_SHADER,
    fragmentShader: SPARKLE_FRAGMENT_SHADER,
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
  });
  const sparkles = new THREE.Points(sparkleGeo, sparkleMat);
  stageGroup.add(sparkles);

  // --- Toy Product Card Meshes & Textures ---
  const loader = new THREE.TextureLoader();
  const cardGeometry = new THREE.PlaneGeometry(2.1, 2.1);
  const textures = [];
  const toyMaterials = [];
  const toyMeshes = [];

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
      vertexShader: TOY_VERTEX_SHADER,
      fragmentShader: TOY_FRAGMENT_SHADER,
      uniforms: {
        uTexture: { value: texture },
        uOpacity: { value: index === 0 ? 1.0 : 0.0 },
      },
      transparent: true,
      depthWrite: false,
    });
    toyMaterials.push(mat);

    const mesh = new THREE.Mesh(cardGeometry, mat);
    mesh.userData = { unitIndex: index, aspectRef };
    stageGroup.add(mesh);
    toyMeshes.push(mesh);
  });

  // --- Pointer Interactions & Responsive Resize ---
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let springPos = targetStepRef.current;
  let springVel = 0;

  const unbindPointer = bindCarouselInteractions({
    host,
    containerEl,
    camera,
    pickables: toyMeshes,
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
    isPickableVisible: (obj) => obj.material.uniforms.uOpacity.value > 0.14,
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
    stageGroup.position.y = compact ? -0.22 : -0.02;
    camera.position.z = compact ? 7.5 : 6.85;
  });
  resizeObserver.observe(host);

  // --- Animation Loop (Spring Carousel, Floating & Render) ---
  const clock = new THREE.Clock();
  let frameId = 0;

  const animate = () => {
    frameId = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    pointer.x += (pointer.targetX - pointer.x) * 0.08;
    pointer.y += (pointer.targetY - pointer.y) * 0.08;

    const stiffness = 86;
    const damping = 12.2;
    const force = (targetStepRef.current - springPos) * stiffness;
    springVel = (springVel + force * dt) * Math.exp(-damping * dt);
    springPos += springVel * dt;

    switchPulseRef.current *= 0.92;

    const orbitStep = (Math.PI * 2) / count;
    for (let i = 0; i < count; i++) {
      const mesh = toyMeshes[i];
      const offset = wrapOffset(i, springPos, count);
      const absOffset = Math.abs(offset);

      const angle = offset * orbitStep;
      const x = Math.sin(angle) * 2.55;
      const z = Math.cos(angle) * 1.55 - 0.18;

      const focus = Math.max(0, 1 - absOffset / 1.85);
      const happyHop = Math.abs(Math.sin(elapsed * 2.55 + i * 0.7)) * 0.068 * focus;
      const rearArcLift = (1 - Math.cos(angle)) * 0.12;
      const y = -0.04 + happyHop + rearArcLift;

      mesh.position.set(x, y, z);

      const scale = 0.46 + Math.pow(focus, 1.3) * 0.52;
      const aspect = mesh.userData.aspectRef?.aspect || 1;
      mesh.scale.set(scale * aspect, scale, scale);

      const happyWiggle = Math.sin(elapsed * 2.1 + i * 1.1) * 0.042 * focus;
      const springTilt = Math.max(-0.22, Math.min(0.22, -springVel * 0.055));
      mesh.rotation.y = -Math.sin(angle) * 0.28 + pointer.x * 0.18 * focus;
      mesh.rotation.x = pointer.y * -0.06 * focus;
      mesh.rotation.z = happyWiggle + springTilt * (0.3 + focus * 0.7);

      mesh.renderOrder = Math.round((z + 5) * 100);

      // Hide rear companions cleanly so no semi-transparent overlaps appear behind the front toy
      const opacity = absOffset > 1.95 ? 0 : Math.pow(Math.max(0, 1 - absOffset / 1.95), 1.35);
      mesh.material.uniforms.uOpacity.value = opacity;
    }

    charms.forEach((c) => {
      c.mesh.position.y = c.basePos[1] + Math.sin(elapsed * c.speed + c.phase) * 0.18;
      c.mesh.position.x = c.basePos[0] + Math.cos(elapsed * c.speed * 0.7 + c.phase) * 0.09;
      c.mesh.rotation.x += 0.008 * c.speed;
      c.mesh.rotation.y += 0.011 * c.speed;
    });

    sparkleMat.uniforms.uTime.value = elapsed;

    camera.position.x = pointer.x * 0.32;
    camera.position.y = 0.16 + pointer.y * 0.18;
    camera.lookAt(stageGroup.position.x * 0.32, 0.0, 0);

    renderer.render(scene, camera);
  };

  animate();

  // --- Cleanup / Resource Disposal ---
  return () => {
    cancelAnimationFrame(frameId);
    resizeObserver.disconnect();
    unbindPointer();

    disposeCharms();
    sparkleGeo.dispose();
    sparkleMat.dispose();
    cardGeometry.dispose();
    textures.forEach((tex) => tex.dispose());
    toyMaterials.forEach((mat) => mat.dispose());
    renderer.dispose();
    if (renderer.domElement.parentNode === host) {
      host.removeChild(renderer.domElement);
    }
  };
}
