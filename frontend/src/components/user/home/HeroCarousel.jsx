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
import { createHumanoidScene } from './heroScenes/createHumanoidScene';
import { createQuadrupedScene } from './heroScenes/createQuadrupedScene';
import { createToysScene } from './heroScenes/createToysScene';
import { createVacuumsScene } from './heroScenes/createVacuumsScene';
import { computeShortestStepDiff } from './heroScenes/sceneUtils';

import './HeroCarousel.css';

const AUTO_SWITCH_MS = 3600;

const SCENE_CREATORS = {
  [HUMANOID_SHOWCASE.id]: createHumanoidScene,
  [QUADRUPEDS_SHOWCASE.id]: createQuadrupedScene,
  [VACUUMS_SHOWCASE.id]: createVacuumsScene,
  [TOYS_SHOWCASE.id]: createToysScene,
};

const THEME_CLASS_BY_ID = {
  [HUMANOID_SHOWCASE.id]: 'is-humanoid-theme',
  [QUADRUPEDS_SHOWCASE.id]: 'is-quadrupeds-theme',
  [VACUUMS_SHOWCASE.id]: 'is-vacuums-theme',
  [TOYS_SHOWCASE.id]: 'is-toys-theme',
};

export default function HeroCarousel({ showcaseId: forcedShowcaseId = null }) {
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
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const handleSelectShowcase = (nextId) => {
    if (nextId === activeShowcaseId) return;
    targetStepRef.current = 0;
    switchPulseRef.current = 1;
    setActiveIndex(0);
    setSelectedId(nextId);
  };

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
    const host = canvasHostRef.current;
    if (!host || count === 0) return undefined;

    const createScene = SCENE_CREATORS[showcase.id] || createHumanoidScene;

    return createScene({
      host,
      containerEl: containerRef.current,
      units,
      targetStepRef,
      switchPulseRef,
      onActiveChange: setActiveIndex,
    });
  }, [showcase.id, units, count]);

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

  return (
    <section
      ref={containerRef}
      className={`hero-showcase-section ${themeClass}`}
      aria-label={showcase.ariaLabel}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="hero-showcase-atmosphere" aria-hidden="true" />
      {isToysMode && <div className="hero-toys-aurora" aria-hidden="true" />}
      {isQuadrupedsMode && <div className="hero-quad-aurora" aria-hidden="true" />}
      {isVacuumsMode && <div className="hero-vacuums-aurora" aria-hidden="true" />}
      <div className="hero-showcase-canvas" ref={canvasHostRef} aria-hidden="true" />

      {!forcedShowcaseId && HERO_SHOWCASES.length > 1 && (
        <>
          <button
            type="button"
            className="hero-side-switch-btn is-prev hero-interactive-ui"
            aria-label={`Previous showcase: ${prevShowcase.tabLabel}`}
            title={prevShowcase.tabLabel}
            onClick={() => handleSelectShowcase(prevShowcase.id)}
          >
            <ChevronLeft size={19} strokeWidth={2.2} />
          </button>

          <button
            type="button"
            className="hero-side-switch-btn is-next hero-interactive-ui"
            aria-label={`Next showcase: ${nextShowcase.tabLabel}`}
            title={nextShowcase.tabLabel}
            onClick={() => handleSelectShowcase(nextShowcase.id)}
          >
            <ChevronRight size={19} strokeWidth={2.2} />
          </button>
        </>
      )}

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
      </div>
    </section>
  );
}
