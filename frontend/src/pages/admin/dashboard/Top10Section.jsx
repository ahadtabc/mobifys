// Top10Section: Modern, colored analytics leaderboard for top products, categories, and brands

import { ArrowUpRight, Layers, Package, Tag } from 'lucide-react';

const formatINR = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`;

function RankCell({ idx, theme }) {
  const rank = idx + 1;
  if (rank === 1) {
    return (
      <span
        className="top10-rank top10-rank-1"
        style={{ background: theme.accent, boxShadow: `0 2px 8px ${theme.glow}` }}
      >
        01
      </span>
    );
  }
  if (rank <= 3) {
    return (
      <span
        className="top10-rank top10-rank-top"
        style={{
          background: theme.softBg,
          color: theme.accentText,
          borderColor: theme.softBorder,
        }}
      >
        {String(rank).padStart(2, '0')}
      </span>
    );
  }
  return <span className="top10-rank">{String(rank).padStart(2, '0')}</span>;
}

function TopCard({ title, icon: Icon, items = [], theme }) {
  const maxRevenue = items.reduce((max, item) => Math.max(max, Number(item.revenue || 0)), 0);

  return (
    <section
      className="dash-card top10-card"
      style={{ '--top10-accent': theme.accent }}
    >
      <header className="top10-card-header">
        <div className="top10-card-title-wrap">
          <span
            className="top10-card-icon"
            style={{
              background: theme.softBg,
              borderColor: theme.softBorder,
              color: theme.accentText,
            }}
            aria-hidden="true"
          >
            <Icon size={15} strokeWidth={2.1} />
          </span>
          <h3 className="top10-card-title">{title}</h3>
        </div>
        <span
          className="top10-count-pill"
          style={{
            background: theme.softBg,
            color: theme.accentText,
          }}
        >
          {items.length}
        </span>
      </header>

      {items.length === 0 ? (
        <div className="top10-empty">No sales data yet.</div>
      ) : (
        <div className="top10-list" role="list">
          {items.map((item, idx) => {
            const revenue = Number(item.revenue || 0);
            const pct = maxRevenue > 0 ? Math.max(8, Math.round((revenue / maxRevenue) * 100)) : 0;
            const isLeader = idx === 0;
            const barOpacity = isLeader ? 1 : idx < 3 ? 0.65 : 0.35;

            return (
              <div
                key={`${item._id}-${idx}`}
                role="listitem"
                className={`top10-row ${isLeader ? 'is-leader' : ''}`}
                style={
                  isLeader
                    ? {
                        background: theme.leaderBg,
                        borderColor: theme.softBorder,
                      }
                    : undefined
                }
              >
                <div className="top10-row-main">
                  <RankCell idx={idx} theme={theme} />
                  <div className="top10-item-info">
                    <div className="top10-item-name-row">
                      <span className="top10-item-name" title={item.name}>
                        {item.name}
                      </span>
                      {isLeader && (
                        <span
                          className="top10-leader-tag"
                          style={{
                            background: theme.softBg,
                            borderColor: theme.softBorder,
                            color: theme.accentText,
                          }}
                        >
                          <ArrowUpRight size={10} strokeWidth={2.5} />
                          Top
                        </span>
                      )}
                    </div>
                    <div className="top10-bar-track" aria-hidden="true">
                      <div
                        className="top10-bar-fill"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: theme.accent,
                          opacity: barOpacity,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="top10-metrics">
                  <span
                    className="top10-revenue"
                    style={isLeader ? { color: theme.accentText } : undefined}
                  >
                    {formatINR(revenue)}
                  </span>
                  <span className="top10-sold">{item.totalSold} sold</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function Top10Section({ topProducts = [], topCategories = [], topBrands = [] }) {
  const cards = [
    {
      key: 'products',
      title: 'Best Selling Products',
      icon: Package,
      items: topProducts,
      theme: {
        accent: '#ff5722',
        accentText: '#c2410c',
        softBg: '#fff3ed',
        softBorder: '#fed7aa',
        leaderBg: 'linear-gradient(135deg, #fffaf6 0%, #fff3ed 100%)',
        glow: 'rgba(255, 87, 34, 0.28)',
      },
    },
    {
      key: 'categories',
      title: 'Best Selling Categories',
      icon: Layers,
      items: topCategories,
      theme: {
        accent: '#6366f1',
        accentText: '#4338ca',
        softBg: '#eef2ff',
        softBorder: '#c7d2fe',
        leaderBg: 'linear-gradient(135deg, #fafaff 0%, #eef2ff 100%)',
        glow: 'rgba(99, 102, 241, 0.28)',
      },
    },
    {
      key: 'brands',
      title: 'Best Selling Brands',
      icon: Tag,
      items: topBrands,
      theme: {
        accent: '#10b981',
        accentText: '#047857',
        softBg: '#ecfdf5',
        softBorder: '#a7f3d0',
        leaderBg: 'linear-gradient(135deg, #f6fefb 0%, #ecfdf5 100%)',
        glow: 'rgba(16, 185, 129, 0.28)',
      },
    },
  ];

  return (
    <div className="dash-top-grid">
      {cards.map((c) => (
        <TopCard key={c.key} {...c} />
      ))}
    </div>
  );
}
