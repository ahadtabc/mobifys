// CategoryShareCard: Variable-Radius Coxcomb Donut with Category Names on Callouts

import { useState } from 'react';

const MOBIFYS_PALETTE = [
  '#ff5722', // Mobifys Signature Orange
  '#fb923c', // Warm Tangerine
  '#0f172a', // Mobifys Dark Slate
  '#2563eb', // Cobalt Blue
  '#f59e0b', // Amber Gold
];

const polarToXY = (cx, cy, r, deg) => {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
};

const annularSectorPath = (cx, cy, rInner, rOuter, startDeg, endDeg) => {
  const sweep = endDeg - startDeg;
  const largeArc = sweep > 180 ? 1 : 0;

  const oStart = polarToXY(cx, cy, rOuter, startDeg);
  const oEnd = polarToXY(cx, cy, rOuter, endDeg);
  const iEnd = polarToXY(cx, cy, rInner, endDeg);
  const iStart = polarToXY(cx, cy, rInner, startDeg);

  return [
    `M ${oStart.x.toFixed(2)} ${oStart.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${oEnd.x.toFixed(2)} ${oEnd.y.toFixed(2)}`,
    `L ${iEnd.x.toFixed(2)} ${iEnd.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${iStart.x.toFixed(2)} ${iStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
};

export default function CategoryShareCard({ categories = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const top = categories.slice(0, 5);
  const total = top.reduce((s, c) => s + Number(c.totalSold || 0), 0);
  const maxVal = Math.max(1, ...top.map((c) => Number(c.totalSold || 0)));

  const cx = 210;
  const cy = 145;
  const rInner = 27;
  const rShadow = 44;
  const rMinOuter = 62;
  const rMaxOuter = 104;

  const count = top.length;
  const stepDeg = count > 0 ? 360 / count : 360;
  const startOffset = -100;

  return (
    <div
      className="dash-card"
      style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '10px' }}
    >
      {/* Card Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '15px', color: '#0f172a' }}>Category Share</h3>
                  </div>
      </div>

      {/* Variable-Radius Coxcomb Donut with In-Chart Category Labels */}
      {total === 0 ? (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '44px 0', fontSize: '12px', color: '#64748b' }}>
          No category sales yet
        </div>
      ) : (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg
            viewBox="0 0 420 290"
            style={{ width: '100%', maxHeight: '295px', display: 'block', overflow: 'visible' }}
          >
            {top.map((cat, idx) => {
              const sold = Number(cat.totalSold || 0);
              const rOuter = rMinOuter + (sold / maxVal) * (rMaxOuter - rMinOuter);
              const startDeg = startOffset + idx * stepDeg;
              const endDeg = startDeg + stepDeg;
              const color = MOBIFYS_PALETTE[idx % MOBIFYS_PALETTE.length];
              const isHovered = hoveredIdx === idx;

              if (count === 1) {
                const ringR = (rInner + rOuter) / 2;
                return (
                  <circle
                    key={`${cat._id}-w-${idx}`}
                    className="dash-anim-area"
                    cx={cx}
                    cy={cy}
                    r={ringR}
                    fill="none"
                    stroke={color}
                    strokeWidth={rOuter - rInner}
                    style={{
                      cursor: 'pointer',
                      transition: 'transform 0.2s ease',
                      transformOrigin: `${cx}px ${cy}px`,
                      transform: isHovered ? 'scale(1.035)' : 'scale(1)',
                    }}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                );
              }

              return (
                <path
                  key={`${cat._id}-w-${idx}`}
                  className="dash-anim-area"
                  style={{
                    animationDelay: `${idx * 65}ms`,
                    cursor: 'pointer',
                    opacity: hoveredIdx !== null && !isHovered ? 0.55 : 1,
                    transition: 'opacity 0.18s ease, transform 0.2s ease',
                    transformOrigin: `${cx}px ${cy}px`,
                    transform: isHovered ? 'scale(1.035)' : 'scale(1)',
                  }}
                  d={annularSectorPath(cx, cy, rInner, rOuter, startDeg, endDeg)}
                  fill={color}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              );
            })}

            {/* Inner Translucent Depth Ring */}
            <circle
              cx={cx}
              cy={cy}
              r={(rInner + rShadow) / 2}
              fill="none"
              stroke="rgba(15, 23, 42, 0.1)"
              strokeWidth={rShadow - rInner}
              pointerEvents="none"
            />

            {/* Central White Donut Cutout */}
            <circle cx={cx} cy={cy} r={rInner} fill="#ffffff" pointerEvents="none" />
            <text x={cx} y={cy + 3} textAnchor="middle" fontSize="13" fontWeight="800" fill="#0f172a">
              {total}
            </text>
            <text x={cx} y={cy + 15} textAnchor="middle" fontSize="8" fontWeight="600" fill="#64748b">
              SOLD
            </text>

            {/* External Elbow Callouts with Category Name + % + Units */}
            {top.map((cat, idx) => {
              const sold = Number(cat.totalSold || 0);
              const pct = Math.round((sold / total) * 100);
              const rOuter = rMinOuter + (sold / maxVal) * (rMaxOuter - rMinOuter);
              const midDeg = startOffset + idx * stepDeg + stepDeg / 2;
              const color = MOBIFYS_PALETTE[idx % MOBIFYS_PALETTE.length];

              const pStart = polarToXY(cx, cy, rOuter - 8, midDeg);
              const pElbow = polarToXY(cx, cy, rOuter + 14, midDeg);
              const isRightSide = Math.cos((midDeg * Math.PI) / 180) >= 0;
              const pEndX = isRightSide ? pElbow.x + 18 : pElbow.x - 18;
              const pEndY = pElbow.y;
              const textX = isRightSide ? pEndX + 6 : pEndX - 6;
              const anchor = isRightSide ? 'start' : 'end';

              return (
                <g
                  key={`${cat._id}-c-${idx}`}
                  className="dash-anim-area"
                  style={{ animationDelay: `${idx * 65 + 150}ms`, cursor: 'pointer' }}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <polyline
                    points={`${pStart.x.toFixed(1)},${pStart.y.toFixed(1)} ${pElbow.x.toFixed(1)},${pElbow.y.toFixed(1)} ${pEndX.toFixed(1)},${pEndY.toFixed(1)}`}
                    fill="none"
                    stroke="#0f172a"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  <text
                    x={textX}
                    y={pEndY - 2}
                    textAnchor={anchor}
                    fontSize="11.5"
                    fontWeight="800"
                    fill="#0f172a"
                  >
                    {cat.name}
                  </text>
                  <text
                    x={textX}
                    y={pEndY + 11}
                    textAnchor={anchor}
                    fontSize="10.5"
                    fontWeight="700"
                    fill={color}
                  >
                    {pct}% ({sold} sold)
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Total Units — Modern Bold Footer */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'baseline',
          gap: '6px',
          paddingTop: '4px',
        }}
      >
        <span style={{ fontSize: '20px', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.02em' }}>
          {total}
        </span>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 700,
            color: '#64748b',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}
        >
          Total Units Sold
        </span>
      </div>
    </div>
  );
}
