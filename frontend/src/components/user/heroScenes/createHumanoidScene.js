// 3D Scene Builder (Three.js Utility)

import * as THREE from 'three';
import {
  bindCarouselInteractions,
  computeShortestStepDiff,
  createBaseRenderer,
  wrapOffset,
} from './sceneUtils';

// --- GLSL Shaders (GPU Programs) ---
const ROBOT_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ROBOT_FRAGMENT_SHADER = `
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

    // Preserve 100% of white armor highlights on transparent PNG cutouts
    float whiteMask = smoothstep(0.955, 0.992, minC) * (1.0 - smoothstep(0.015, 0.055, chroma));
    float keyFactor = mix(1.0 - whiteMask, 1.0, hasTransparentBg);

    float edgeX = smoothstep(0.0, 0.02, vUv.x) * smoothstep(1.0, 0.98, vUv.x);
    float edgeY = smoothstep(1.0, 0.98, vUv.y);
    float alpha = tex.a * keyFactor * edgeX * edgeY * uOpacity;

    if (alpha < 0.01) discard;
    gl_FragColor = vec4(tex.rgb, alpha);
  }
`;

const AURA_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uPulse;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv - vec2(0.5, 0.52);
    float dist = length(p * vec2(1.0, 1.18));

    float coreGlow = exp(-dist * dist * 6.5);
    float warmShift = sin(uTime * 0.55) * 0.04;
    float accentGlow = exp(-length(p - vec2(0.08 + warmShift, -0.06)) * 4.4);

    vec3 studioLight = vec3(1.0, 1.0, 1.0);
    vec3 warmAccent = vec3(1.0, 0.42, 0.22);

    vec3 color = mix(studioLight, warmAccent, accentGlow * (0.14 + uPulse * 0.12));
    float alpha = coreGlow * (0.48 + uPulse * 0.16);

    gl_FragColor = vec4(color, alpha);
  }
`;

const MOTE_VERTEX_SHADER = `
  attribute float aScale;
  uniform float uTime;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.y = mod(pos.y + uTime * 0.11 + 2.2, 4.4) - 2.2;
    pos.x += sin(uTime * 0.3 + position.z * 1.4) * 0.08;
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aScale * (120.0 / -mvPosition.z);
    vAlpha = smoothstep(-2.2, -0.9, pos.y) * (1.0 - smoothstep(0.9, 2.2, pos.y));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const MOTE_FRAGMENT_SHADER = `
  varying float vAlpha;

  void main() {
    float dist = distance(gl_PointCoord, vec2(0.5));
    if (dist > 0.5) discard;
    float soft = pow(1.0 - dist * 2.0, 1.8);
    gl_FragColor = vec4(0.38, 0.45, 0.56, soft * vAlpha * 0.22);
  }
`;

/**
 * Mounts the architectural silver-slate 3D Humanoid gallery scene.
 */
export function createHumanoidScene({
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

  // --- Background Aura & Floating Particles ---
  const auraGeo = new THREE.PlaneGeometry(7.4, 5.4);
  const auraMat = new THREE.ShaderMaterial({
    vertexShader: ROBOT_VERTEX_SHADER,
    fragmentShader: AURA_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uPulse: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
  });
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.position.set(0, 0.1, -1.6);
  stageGroup.add(auraMesh);

  const moteCount = 34;
  const motePositions = new Float32Array(moteCount * 3);
  const moteScales = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 9.5;
    motePositions[i * 3 + 1] = (Math.random() - 0.5) * 4.4;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 4.2 - 0.6;
    moteScales[i] = 0.6 + Math.random() * 1.1;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('aScale', new THREE.BufferAttribute(moteScales, 1));
  const moteMat = new THREE.ShaderMaterial({
    vertexShader: MOTE_VERTEX_SHADER,
    fragmentShader: MOTE_FRAGMENT_SHADER,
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
  const robotMaterials = [];
  const robotMeshes = [];

  units.forEach((unit, index) => {
    const texture = loader.load(unit.image);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    textures.push(texture);

    const robotMat = new THREE.ShaderMaterial({
      vertexShader: ROBOT_VERTEX_SHADER,
      fragmentShader: ROBOT_FRAGMENT_SHADER,
      uniforms: {
        uTexture: { value: texture },
        uOpacity: { value: index === 0 ? 1.0 : 0.3 },
      },
      transparent: true,
      depthWrite: false,
    });
    robotMaterials.push(robotMat);

    const robotMesh = new THREE.Mesh(cardGeometry, robotMat);
    robotMesh.userData = { unitIndex: index };
    stageGroup.add(robotMesh);
    robotMeshes.push(robotMesh);
  });

  // --- Mouse / Drag Interactions & Resize Handling ---
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let continuousPos = targetStepRef.current;

  const unbindPointer = bindCarouselInteractions({
    host,
    containerEl,
    camera,
    pickables: robotMeshes,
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
      const mesh = robotMeshes[i];

      const offset = wrapOffset(i, continuousPos, count);
      const absOffset = Math.abs(offset);

      const arcAngle = offset * 0.56;
      const x = Math.sin(arcAngle) * 3.25;
      const z = 1.68 - (1 - Math.cos(arcAngle)) * 3.85 - absOffset * 0.35;
      const focus = Math.max(0, 1 - absOffset / 2.2);

      const floatY = Math.sin(elapsed * 1.35 + i * 0.85) * 0.028 * (0.3 + focus * 0.7);
      const y = 0.02 + floatY + absOffset * 0.045;

      mesh.position.set(x, y, z);

      const scale = 0.52 + Math.pow(focus, 1.35) * 0.56;
      mesh.scale.setScalar(scale);

      mesh.rotation.y = -arcAngle * 0.42 + pointer.x * 0.14 * focus;
      mesh.rotation.x = pointer.y * -0.045 * focus;
      mesh.rotation.z = bankTilt * (0.25 + focus * 0.75);
      mesh.renderOrder = Math.round((10 - absOffset) * 100);

      const opacity = absOffset > 2.35 ? 0 : Math.pow(Math.max(0, 1 - absOffset / 2.35), 1.45);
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
    robotMaterials.forEach((mat) => mat.dispose());
    renderer.dispose();
    if (renderer.domElement.parentNode === host) {
      host.removeChild(renderer.domElement);
    }
  };
}
