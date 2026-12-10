// React Page: About Mobifys — Displays the public "About Us" page introducing Mobifys, key...

import { Link } from 'react-router-dom';
import { ArrowRight, Bot, Cpu, ShieldCheck, Sparkles, Truck, Wrench } from 'lucide-react';
import '@/styles/infoPages.css';

// --- Config / Constants ---
const HIGHLIGHTS = [
  { label: 'Verified Robotics Brands', value: '25+' },
  { label: 'Pin Codes Served Across India', value: '14,000+' },
  { label: 'Hardware Pre-Ship Checks', value: '100%' },
  { label: 'Dedicated Warranty Support', value: '1–2 Yrs' },
];

const PILLARS = [
  {
    icon: Bot,
    title: 'Autonomous Humanoids & Quadrupeds',
    description:
      'Industrial and research-ready bipedal and quadruped platforms sourced directly from certified robotics manufacturers.',
  },
  {
    icon: Sparkles,
    title: 'Smart Home & LiDAR Cleaning Fleet',
    description:
      'High-suction autonomous vacuums and mopping systems engineered for multi-floor Indian homes.',
  },
  {
    icon: Cpu,
    title: 'AI Desktop Companions & STEM Kits',
    description:
      'Interactive desk pets and programmable educational robotics kits for creators, students, and hobbyists.',
  },
  {
    icon: Wrench,
    title: 'Authorized Calibration & Warranty',
    description:
      'Every unit passes diagnostic verification at our Cochin hub with genuine spare parts and transparent returns.',
  },
];

// --- Component Definition ---
export default function AboutPage() {
  // --- UI Render (JSX) ---
  return (
    <div className="store-info-page">
      <section className="info-hero-card">
        <span className="info-eyebrow">ABOUT MOBIFYS</span>
        <h1>Smart Robots for a Smarter Future.</h1>
        <p>
          Founded in Cochin, Kerala, Mobifys is India&apos;s dedicated marketplace for intelligent
          consumer, educational, and enterprise robotics—making next-generation automation accessible
          with verified quality and local warranty care.
        </p>
        <div className="info-hero-actions">
          <Link to="/" className="info-btn-primary">
            Explore Robotics Catalog <ArrowRight size={15} />
          </Link>
          <Link to="/contact" className="info-btn-secondary">
            Contact Our Team
          </Link>
        </div>
      </section>

      <div className="info-grid-4">
        {HIGHLIGHTS.map((item) => (
          <div key={item.label} className="info-card" style={{ gap: '6px' }}>
            <span className="info-stat-value">{item.value}</span>
            <p>{item.label}</p>
          </div>
        ))}
      </div>

      {/* Product & service pillars grid */}
      <div className="info-grid-2">
        {PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div key={pillar.title} className="info-card">
              <div className="info-icon-badge">
                <Icon size={20} />
              </div>
              <h3>{pillar.title}</h3>
              <p>{pillar.description}</p>
            </div>
          );
        })}
      </div>

      <div className="info-card">
        <div className="info-grid-2">
          <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
            <div className="info-icon-badge">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h3>Quality &amp; Safety Assurance</h3>
              <p style={{ marginTop: '4px' }}>
                All lithium-powered hardware and autonomous actuators are inspected against BIS and
                manufacturer safety benchmarks before dispatch.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
            <div className="info-icon-badge">
              <Truck size={20} />
            </div>
            <div>
              <h3>Insured Pan-India Logistics</h3>
              <p style={{ marginTop: '4px' }}>
                Shock-cushioned packaging, real-time tracking, and hassle-free replacement coverage
                from our Kerala fulfillment center to your doorstep.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
