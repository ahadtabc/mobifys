// AnimatedCharts: Dynamic Red (Low/Drop) -> Blue (Steady) -> Green (High Growth) Segmented Area Chart

import { useState } from 'react';

const COLORS = {
  red: '#ef4444',
  blue: '#3b82f6',
  green: '#10b981',
  text: '#0f172a',
  muted: '#64748b',
};

const formatINR = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`;

const getTrendState = (curr, prev, idx) => {
  if (idx === 0) {
    return Number(curr) > 0 ? 'blue' : 'red';
  }
  if (curr > prev) return 'green';
  if (curr < prev) return 'red';
  return 'blue';
};

export function AnimatedRevenueChart({ chartData = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const width = 760;
  const height = 286;
  const padL = 56;
  const padR = 26;
  const padT = 26;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const baseY = padT + plotH;

  const safeData = chartData.length
    ? chartData
    : [{ label: 'No Data', revenue: 0, orders: 0 }];
  const maxRev = Math.max(100, ...safeData.map((d) => Number(d.revenue || 0)));
  const slotW = plotW / safeData.length;

  const points = safeData.map((d, idx) => {
    const rev = Number(d.revenue || 0);
    const prevRev = idx > 0 ? Number(safeData[idx - 1].revenue || 0) : rev;
    const trend = getTrendState(rev, prevRev, idx);

    const xLeft = padL + idx * slotW;
    const xCenter = xLeft + slotW / 2;
    const xRight = xLeft + slotW;
    const y = baseY - (rev / maxRev) * (plotH - 12);
    return { ...d, rev, trend, color: COLORS[trend], xLeft, xCenter, xRight, y, idx };
  });

  const lastPt = points[points.length - 1];
  const arrowTip = { x: lastPt.xRight + 2, y: lastPt.y };
  const arrowPoints = `${arrowTip.x.toFixed(1)},${arrowTip.y.toFixed(1)} ${(arrowTip.x - 12).toFixed(1)},${(arrowTip.y - 5.5).toFixed(1)} ${(arrowTip.x - 8.5).toFixed(1)},${arrowTip.y.toFixed(1)} ${(arrowTip.x - 12).toFixed(1)},${(arrowTip.y + 5.5).toFixed(1)}`;

  const gridLevels = [0, 0.25, 0.5, 0.75, 1];
  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      {/* Trend Color Legend */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          marginBottom: '6px',
          fontSize: '11.5px',
          fontWeight: 600,
          color: COLORS.muted,
          flexWrap: 'wrap',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: COLORS.red }} />
          Low
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: COLORS.blue }} />
          Normal
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: COLORS.green }} />
          High
        </span>
      </div>

      {hovered && (
        <div
          style={{
            position: 'absolute',
            top: '0px',
            right: '8px',
            zIndex: 4,
            padding: '7px 12px',
            borderRadius: '10px',
            background: '#0f172a',
            color: '#ffffff',
            fontSize: '12px',
            boxShadow: '0 8px 20px rgba(15, 23, 42, 0.2)',
            pointerEvents: 'none',
          }}
        >
          <strong>{hovered.label}</strong>: {formatINR(hovered.revenue)} •{' '}
          <span style={{ color: hovered.color, fontWeight: 700 }}>{hovered.orders} orders</span>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: '286px', overflow: 'visible', display: 'block' }}
      >
        <defs>
          {['red', 'blue', 'green'].map((key) => (
            <linearGradient key={key} id={`grad-${key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={COLORS[key]} stopOpacity="0.46" />
              <stop offset="65%" stopColor={COLORS[key]} stopOpacity="0.16" />
              <stop offset="100%" stopColor={COLORS[key]} stopOpacity="0.02" />
            </linearGradient>
          ))}
        </defs>

        {/* Horizontal Grid + Y-Axis */}
        {gridLevels.map((lvl) => {
          const gy = baseY - lvl * (plotH - 12);
          const val = Math.round(maxRev * lvl);
          return (
            <g key={lvl}>
              <line
                x1={padL}
                y1={gy}
                x2={width - padR}
                y2={gy}
                stroke="rgba(15, 23, 42, 0.06)"
                strokeDasharray="4 4"
              />
              <text x={padL - 8} y={gy + 4} textAnchor="end" fontSize="10" fill={COLORS.muted}>
                {val >= 1000 ? `₹${(val / 1000).toFixed(0)}k` : `₹${val}`}
              </text>
            </g>
          );
        })}

        {/* Segmented Column Area Slices + Colored Top Trendline */}
        {points.map((pt, idx) => {
          const prevY = idx === 0 ? pt.y : (points[idx - 1].y + pt.y) / 2;
          const nextY = idx === points.length - 1 ? pt.y : (pt.y + points[idx + 1].y) / 2;
          const polyPoints = [
            `${pt.xLeft.toFixed(1)},${baseY}`,
            `${pt.xLeft.toFixed(1)},${prevY.toFixed(1)}`,
            `${pt.xCenter.toFixed(1)},${pt.y.toFixed(1)}`,
            `${pt.xRight.toFixed(1)},${nextY.toFixed(1)}`,
            `${pt.xRight.toFixed(1)},${baseY}`,
          ].join(' ');

          const isHovered = hoveredIdx === idx;
          const segLine = `M ${pt.xLeft.toFixed(1)} ${prevY.toFixed(1)} L ${pt.xCenter.toFixed(1)} ${pt.y.toFixed(1)} L ${pt.xRight.toFixed(1)} ${nextY.toFixed(1)}`;

          return (
            <g
              key={pt.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <polygon
                className="dash-anim-area"
                style={{
                  animationDelay: `${idx * 35}ms`,
                  opacity: isHovered ? 1 : 0.88,
                  transition: 'opacity 0.15s ease',
                }}
                points={polyPoints}
                fill={`url(#grad-${pt.trend})`}
                stroke="rgba(255, 255, 255, 0.85)"
                strokeWidth="1.2"
              />
              {idx > 0 && (
                <line
                  x1={pt.xLeft}
                  y1={prevY}
                  x2={pt.xLeft}
                  y2={baseY}
                  stroke="rgba(15, 23, 42, 0.12)"
                  strokeWidth="1.1"
                />
              )}
              <path
                className="dash-anim-line"
                d={segLine}
                fill="none"
                stroke={pt.color}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text
                x={pt.xCenter}
                y={height - 10}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight={isHovered ? '800' : '600'}
                fill={isHovered ? pt.color : COLORS.muted}
              >
                {pt.label}
              </text>
            </g>
          );
        })}

        {/* Modern Filled Dart Arrowhead */}
        <polygon
          className="dash-anim-area"
          style={{ animationDelay: '450ms' }}
          points={arrowPoints}
          fill={lastPt.color}
        />

        {/* Vertex Dots on Every Point */}
        {points.map((pt, idx) => (
          <circle
            key={`dot-${pt.label}`}
            className="dash-anim-dot"
            style={{ animationDelay: `${idx * 45}ms` }}
            cx={pt.xCenter}
            cy={pt.y}
            r={hoveredIdx === idx ? 6.5 : 4.2}
            fill="#ffffff"
            stroke={pt.color}
            strokeWidth="2.5"
            pointerEvents="none"
          />
        ))}
      </svg>
    </div>
  );
}
