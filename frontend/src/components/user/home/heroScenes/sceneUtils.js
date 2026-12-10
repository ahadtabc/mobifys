// Scene Utils: shared Three.js helpers for hero 3D carousels

import * as THREE from 'three';

// --- Carousel Math ---

export function wrapOffset(index, currentPos, total) {
  let diff = (((index - currentPos) % total) + total) % total;
  if (diff > total / 2) diff -= total;
  return diff;
}

export function computeShortestStepDiff(targetIndex, currentStep, count) {
  const currentMod = ((currentStep % count) + count) % count;
  let diff = targetIndex - currentMod;
  if (diff > count / 2) diff -= count;
  if (diff < -count / 2) diff += count;
  return diff;
}

// --- Renderer & Stage ---

export function createBaseRenderer(host, width, height) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  return renderer;
}

export function applyResponsiveStagePlacement(
  stageGroup,
  camera,
  width,
  {
    desktopX = 1.02,
    tabletX = 1.15,
    desktopY = 0.04,
    compactY = -0.18,
    narrowY = -0.34,
    desktopZ = 6.95,
    compactZ = 7.55,
    narrowZ = 8.35,
  } = {}
) {
  if (width < 520) {
    stageGroup.position.x = 0;
    stageGroup.position.y = narrowY;
    camera.position.z = narrowZ;
  } else if (width < 760) {
    stageGroup.position.x = 0;
    stageGroup.position.y = compactY;
    camera.position.z = compactZ;
  } else if (width < 1024) {
    stageGroup.position.x = tabletX;
    stageGroup.position.y = desktopY;
    camera.position.z = desktopZ + 0.4;
  } else {
    stageGroup.position.x = desktopX;
    stageGroup.position.y = desktopY;
    camera.position.z = desktopZ;
  }
}

// --- Pointer Interactions ---

export function bindCarouselInteractions({
  host,
  containerEl,
  camera,
  pickables,
  count,
  ignoreSelector,
  pointer,
  onStepDelta,
  onFocusIndex,
  isPickableVisible = () => true,
}) {
  const raycaster = new THREE.Raycaster();
  const ndcPointer = new THREE.Vector2();

  let isDragging = false;
  let dragStartX = 0;
  let totalDragDist = 0;

  const handlePointerMove = (event) => {
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
    pointer.targetX = Math.max(-1, Math.min(1, nx));
    pointer.targetY = Math.max(-1, Math.min(1, ny));

    if (isDragging && count > 1) {
      const deltaX = event.clientX - dragStartX;
      totalDragDist += Math.abs(deltaX);
      if (Math.abs(deltaX) > 48) {
        onStepDelta(deltaX > 0 ? -1 : 1);
        dragStartX = event.clientX;
      }
    }
  };

  const handlePointerDown = (event) => {
    if (event.target?.closest(ignoreSelector)) return;
    isDragging = true;
    dragStartX = event.clientX;
    totalDragDist = 0;
  };

  const handlePointerUp = (event) => {
    const wasClick = isDragging && totalDragDist < 8;
    isDragging = false;

    if (!wasClick || event.target?.closest(ignoreSelector)) return;

    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    ndcPointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    ndcPointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);

    raycaster.setFromCamera(ndcPointer, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    const visibleHit = hits.find((hit) => isPickableVisible(hit.object));

    if (visibleHit && typeof visibleHit.object.userData.unitIndex === 'number') {
      onFocusIndex(visibleHit.object.userData.unitIndex);
    }
  };

  const handlePointerLeave = () => {
    isDragging = false;
    pointer.targetX = 0;
    pointer.targetY = 0;
  };

  containerEl?.addEventListener('pointermove', handlePointerMove);
  containerEl?.addEventListener('pointerdown', handlePointerDown);
  window.addEventListener('pointerup', handlePointerUp);
  containerEl?.addEventListener('pointerleave', handlePointerLeave);

  return () => {
    containerEl?.removeEventListener('pointermove', handlePointerMove);
    containerEl?.removeEventListener('pointerdown', handlePointerDown);
    window.removeEventListener('pointerup', handlePointerUp);
    containerEl?.removeEventListener('pointerleave', handlePointerLeave);
  };
}
