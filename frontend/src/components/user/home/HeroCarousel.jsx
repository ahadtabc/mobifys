// HeroCarousel: interactive 3D hero showcase with auto-switching categories

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import {
  HERO_SHOWCASES,
  HERO_SHOWCASE_BY_ID,
  HUMANOID_SHOWCASE,
  QUADRUPEDS_SHOWCASE,
  TOYS_SHOWCASE,
  VACUUMS_SHOWCASE,
} from '@/data/heroShowcases';
import { computeShortestStepDiff } from './heroScenes/carouselMath';

import '@/styles/components/user/home/HeroCarousel.css';

// --- Constants ---
const AUTO_SWITCH_MS = 3600;
const SHOWCASE_AUTO_SWITCH_MS = 12000;

// Scene modules (and the Three.js vendor chunk behind them) load lazily
// via dynamic import instead of statically with this component.
const SCENE_LOADERS = {
  [HUMANOID_SHOWCASE.id]: {
    load: () => import('./heroScenes/createHumanoidScene'),
    creator: 'createHumanoidScene',
  },
  [QUADRUPEDS_SHOWCASE.id]: {
    load: () => import('./heroScenes/createQuadrupedScene'),
    creator: 'createQuadrupedScene',
  },
  [VACUUMS_SHOWCASE.id]: {
    load: () => import('./heroScenes/createVacuumsScene'),
    creator: 'createVacuumsScene',
  },
  [TOYS_SHOWCASE.id]: {
    load: () => import('./heroScenes/createToysScene'),
    creator: 'createToysScene',
  },
};

const THEME_CLASS_BY_ID = {
  [HUMANOID_SHOWCASE.id]: 'is-humanoid-theme',
  [QUADRUPEDS_SHOWCASE.id]: 'is-quadrupeds-theme',
  [VACUUMS_SHOWCASE.id]: 'is-vacuums-theme',
  [TOYS_SHOWCASE.id]: 'is-toys-theme',
};

export default function HeroCarousel({ showcaseId: forcedShowcaseId = null }) {
  // --- State ---
  const [selectedId, setSelectedId] = useState(
    forcedShowcaseId && HERO_SHOWCASE_BY_ID[forcedShowcaseId]
      ? forcedShowcaseId
      : HUMANOID_SHOWCASE.id
  );

  const activeShowcaseId =
    forcedShowcaseId && HERO_SHOWCASE_BY_ID[forcedShowcaseId]
      ? forcedShowcaseId
      : selectedId;

  const showcase = HERO_SHOWCASE_BY_ID[activeShowcaseId] || HUMANOID_SHOWCASE;
  const isToysMode = showcase.id === TOYS_SHOWCASE.id;
  const isQuadrupedsMode = showcase.id === QUADRUPEDS_SHOWCASE.id;
  const isVacuumsMode = showcase.id === VACUUMS_SHOWCASE.id;
  const themeClass = THEME_CLASS_BY_ID[showcase.id] || 'is-humanoid-theme';
  const units = showcase.units;
  const count = units.length;

  const containerRef = useRef(null);
  const canvasHostRef = useRef(null);
  const targetStepRef = useRef(0);
  const switchPulseRef = useRef(0);
  const showcaseElapsedRef = useRef(0);
  const lastShowcaseIdRef = useRef(activeShowcaseId);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  // Three.js (and its scene chunks) only load once the hero is near the
  // viewport, and are skipped entirely on small screens / reduced motion
  // (static fallback image shows instead).
  const [sceneVisible, setSceneVisible] = useState(
    () => typeof IntersectionObserver === 'undefined'
  );
  const [skipScene] = useState(
    () =>
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(max-width: 767px)').matches ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );

  // --- Handlers ---
  const handleSelectShowcase = (nextId) => {
    if (nextId === activeShowcaseId) return;
    lastShowcaseIdRef.current = nextId;
    showcaseElapsedRef.current = 0;
    targetStepRef.current = 0;
    switchPulseRef.current = 1;
    setActiveIndex(0);
    setSelectedId(nextId);
  };

  // --- Effects ---
  useEffect(() => {
    if (forcedShowcaseId || HERO_SHOWCASES.length <= 1) return undefined;

    if (lastShowcaseIdRef.current !== activeShowcaseId) {
      lastShowcaseIdRef.current = activeShowcaseId;
      showcaseElapsedRef.current = 0;
    }

    if (isPaused) return undefined;

    const remaining = Math.max(50, SHOWCASE_AUTO_SWITCH_MS - showcaseElapsedRef.current);
    const startedAt = performance.now();

    const timerId = setTimeout(() => {
      showcaseElapsedRef.current = 0;
      const currentIdx = HERO_SHOWCASES.findIndex((item) => item.id === activeShowcaseId);
      const nextIdx = ((currentIdx >= 0 ? currentIdx : 0) + 1) % HERO_SHOWCASES.length;
      const nextId = HERO_SHOWCASES[nextIdx].id;

      lastShowcaseIdRef.current = nextId;
      targetStepRef.current = 0;
      switchPulseRef.current = 1;
      setActiveIndex(0);
      setSelectedId(nextId);
    }, remaining);

    return () => {
      clearTimeout(timerId);
      if (lastShowcaseIdRef.current === activeShowcaseId) {
        showcaseElapsedRef.current = Math.min(
          SHOWCASE_AUTO_SWITCH_MS,
          showcaseElapsedRef.current + (performance.now() - startedAt)
        );
      }
    };
  }, [activeShowcaseId, forcedShowcaseId, isPaused]);

  useEffect(() => {
    if (isPaused || count <= 1) return undefined;

    const intervalId = setInterval(() => {
      targetStepRef.current += 1;
      switchPulseRef.current = 1;
      setActiveIndex(((targetStepRef.current % count) + count) % count);
    }, AUTO_SWITCH_MS);

    return () => clearInterval(intervalId);
  }, [isPaused, count, activeShowcaseId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || sceneVisible || skipScene) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSceneVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '240px' }
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, [sceneVisible, skipScene]);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (skipScene) return undefined;
    if (!host || count === 0 || webglUnavailable || !sceneVisible) return undefined;

    const { load: loadScene, creator: creatorName } =
      SCENE_LOADERS[showcase.id] || SCENE_LOADERS[HUMANOID_SHOWCASE.id];
    let cancelled = false;
    let cleanup = null;

    const markUnavailable = () => {
      host.innerHTML = '';
      const frameId = requestAnimationFrame(() => {
        if (!cancelled) setWebglUnavailable(true);
      });
      return () => cancelAnimationFrame(frameId);
    };
    let cancelFallbackFrame = null;

    loadScene()
      .then((sceneModule) => {
        if (cancelled) return;
        try {
          cleanup = sceneModule[creatorName]({
            host,
            containerEl: containerRef.current,
            units,
            targetStepRef,
            switchPulseRef,
            onActiveChange: setActiveIndex,
          });
        } catch {
          cancelFallbackFrame = markUnavailable();
        }
      })
      .catch(() => {
        if (!cancelled) cancelFallbackFrame = markUnavailable();
      });

    return () => {
      cancelled = true;
      if (typeof cleanup === 'function') cleanup();
      if (cancelFallbackFrame) cancelFallbackFrame();
    };
  }, [showcase.id, units, count, webglUnavailable, sceneVisible, skipScene]);

  // --- Handlers & Lookups ---
  const handleSelectUnit = (targetIndex) => {
    const diff = computeShortestStepDiff(targetIndex, targetStepRef.current, count);
    if (diff === 0) return;
    targetStepRef.current += diff;
    switchPulseRef.current = 1;
    setActiveIndex(targetIndex);
  };

  const activeShowcaseIdx = HERO_SHOWCASES.findIndex((item) => item.id === showcase.id);
  const safeShowcaseIdx = activeShowcaseIdx >= 0 ? activeShowcaseIdx : 0;
  const prevShowcase =
    HERO_SHOWCASES[(safeShowcaseIdx - 1 + HERO_SHOWCASES.length) % HERO_SHOWCASES.length];
  const nextShowcase = HERO_SHOWCASES[(safeShowcaseIdx + 1) % HERO_SHOWCASES.length];

  // --- Render ---
  return (
    <section
      ref={containerRef}
      className={`hero-showcase-section ${themeClass}`}
      aria-label={showcase.ariaLabel}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* 3D Canvas & Backdrop */}
      <div className="hero-showcase-atmosphere" aria-hidden="true" />
      {isToysMode && <div className="hero-toys-aurora" aria-hidden="true" />}
      {isQuadrupedsMode && <div className="hero-quad-aurora" aria-hidden="true" />}
      {isVacuumsMode && <div className="hero-vacuums-aurora" aria-hidden="true" />}
      <div className="hero-showcase-canvas" ref={canvasHostRef} aria-hidden="true">
        {(webglUnavailable || skipScene) && units[activeIndex]?.image && (
          <div className="hero-fallback-stage">
            <img
              src={units[activeIndex].image}
              alt={units[activeIndex].name || showcase.tabLabel}
              className="hero-fallback-img"
            />
          </div>
        )}
      </div>

      {/* Overlay & Controls */}
      <div className="hero-showcase-overlay">
        <div className="hero-showcase-copy">
          {showcase.badge && (
            <div className="hero-showcase-pill">
              <span className="hero-humanoid-dot" aria-hidden="true" />
              <span>{showcase.badge}</span>
            </div>
          )}

          <h1 className="hero-showcase-title">
            <span className="hero-title-lead">{showcase.titleLead}</span>
            <span className="hero-title-accent">
              {showcase.titleAccent}
              <span className="hero-title-period">.</span>
            </span>
          </h1>

          <p className="hero-showcase-subtitle">{showcase.subtitle}</p>
        </div>

        <div className="hero-showcase-bottom-bar">
          <div
            className="hero-toys-dots hero-interactive-ui"
            role="tablist"
            aria-label={showcase.ariaLabel}
          >
            {units.map((unit, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={unit.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`${unit.name || `Item ${idx + 1}`} (${idx + 1} of ${count})`}
                  style={{ '--unit-accent': unit.accent }}
                  className={`hero-toys-pill-dot ${isActive ? 'is-active' : ''}`}
                  onClick={() => handleSelectUnit(idx)}
                />
              );
            })}
          </div>

          {!forcedShowcaseId && HERO_SHOWCASES.length > 1 && (
            <div className="hero-switch-pair hero-interactive-ui">
              <button
                type="button"
                className="hero-ring-switch-btn is-prev"
                aria-label={`Previous showcase: ${prevShowcase.tabLabel}`}
                title={`Previous: ${prevShowcase.tabLabel}`}
                onClick={() => handleSelectShowcase(prevShowcase.id)}
              >
                <ChevronLeft size={17} strokeWidth={2.2} />
              </button>

              <button
                type="button"
                className="hero-ring-switch-btn is-next"
                aria-label={`Next showcase: ${nextShowcase.tabLabel}`}
                title={`Next: ${nextShowcase.tabLabel}`}
                onClick={() => handleSelectShowcase(nextShowcase.id)}
              >
                <svg className="hero-ring-progress" viewBox="0 0 42 42" aria-hidden="true">
                  <circle className="hero-ring-track" cx="21" cy="21" r="19" />
                  <circle
                    key={activeShowcaseId}
                    className="hero-ring-fill"
                    cx="21"
                    cy="21"
                    r="19"
                    pathLength="100"
                    style={{
                      animationDuration: `${SHOWCASE_AUTO_SWITCH_MS}ms`,
                      animationPlayState: isPaused ? 'paused' : 'running',
                    }}
                  />
                </svg>
                <ChevronRight size={17} strokeWidth={2.2} />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
