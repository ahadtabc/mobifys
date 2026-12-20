// Timeless Loader Variants Registry: 20 logo-free, seamless geometric loop animations

export const TIMELESS_LOADER_VARIANTS = [
  {
    id: 'swiss-arc',
    number: '01',
    name: 'Swiss Precision Arc',
    category: 'Circular & Rings',
    description: 'Clean hairline track with a variable-length precision arc sweep.',
  },
  {
    id: 'dual-orbit',
    number: '02',
    name: 'Dual Counter Orbit',
    category: 'Circular & Rings',
    description: 'Inner and outer arcs rotating smoothly in opposite directions.',
  },
  {
    id: 'eclipse-ring',
    number: '03',
    name: 'Eclipse Track',
    category: 'Circular & Rings',
    description: 'Single luminous satellite gliding around a refined circular track.',
  },
  {
    id: 'pulse-ripple',
    number: '04',
    name: 'Concentric Ripple',
    category: 'Waves & Pulses',
    description: 'Three calm concentric rings expanding outward from the center.',
  },
  {
    id: 'newton-dots',
    number: '05',
    name: 'Kinetic Trio',
    category: 'Dots & Grids',
    description: 'Three balanced dots rising and settling in a smooth harmonic wave.',
  },
  {
    id: 'infinity-trace',
    number: '06',
    name: 'Infinity Trace',
    category: 'Geometric & Morph',
    description: 'Continuous figure-eight ribbon traced in a seamless endless loop.',
  },
  {
    id: 'gyro-rings',
    number: '07',
    name: '3D Gyroscope',
    category: 'Circular & Rings',
    description: 'Three tilted orbital rings spinning in synchronized 3D planes.',
  },
  {
    id: 'pendulum-arc',
    number: '08',
    name: 'Metronome Swing',
    category: 'Geometric & Morph',
    description: 'Weighted pendulum arc oscillating smoothly across a balanced pivot.',
  },
  {
    id: 'equalizer-bars',
    number: '09',
    name: 'Harmonic Bars',
    category: 'Bars & Linear',
    description: 'Five crisp vertical pills flowing in a continuous phase wave.',
  },
  {
    id: 'square-morph',
    number: '10',
    name: 'Circle-Square Morph',
    category: 'Geometric & Morph',
    description: 'Minimalist frame morphing effortlessly between square and circle.',
  },
  {
    id: 'orbital-trio',
    number: '11',
    name: 'Tri-Satellite Orbit',
    category: 'Dots & Grids',
    description: 'Three equidistant nodes orbiting a calm central anchor point.',
  },
  {
    id: 'breathing-halo',
    number: '12',
    name: 'Breathing Halo',
    category: 'Waves & Pulses',
    description: 'Soft expanding halo ring breathing in sync with a steady core.',
  },
  {
    id: 'radar-sweep',
    number: '13',
    name: 'Chrono Sweep',
    category: 'Circular & Rings',
    description: 'Seamless conic gradient sweep rotating inside a crisp thin bezel.',
  },
  {
    id: 'dot-matrix',
    number: '14',
    name: '3×3 Matrix Wave',
    category: 'Dots & Grids',
    description: 'Nine precision dots pulsing diagonally in a calm sequential grid.',
  },
  {
    id: 'dna-helix',
    number: '15',
    name: 'Dual Helix Wave',
    category: 'Dots & Grids',
    description: 'Counter-phased twin dot pairs weaving smoothly along a wave.',
  },
  {
    id: 'elastic-chase',
    number: '16',
    name: 'Elastic Chase',
    category: 'Circular & Rings',
    description: 'Four staggered dots chasing around a ring with elastic easing.',
  },
  {
    id: 'segmented-wheel',
    number: '17',
    name: 'Chronograph Wheel',
    category: 'Circular & Rings',
    description: 'Classic 12-tick radial dial with crisp sequential opacity fade.',
  },
  {
    id: 'linear-shuttle',
    number: '18',
    name: 'Horizon Shuttle',
    category: 'Bars & Linear',
    description: 'Sleek pill track with an indeterminate capsule gliding end-to-end.',
  },
  {
    id: 'diamond-rotate',
    number: '19',
    name: 'Nested Diamonds',
    category: 'Geometric & Morph',
    description: 'Two nested geometric frames rotating in crisp harmonic steps.',
  },
  {
    id: 'ripple-core',
    number: '20',
    name: 'Double Beacon Core',
    category: 'Waves & Pulses',
    description: 'Steady anchor dot framed by alternating outward pulse rings.',
  },
];

export const TIMELESS_CATEGORIES = [
  'All',
  'Circular & Rings',
  'Dots & Grids',
  'Waves & Pulses',
  'Bars & Linear',
  'Geometric & Morph',
];

const VARIANT_MAP = new Map(TIMELESS_LOADER_VARIANTS.map((v) => [v.id, v]));

export const getTimelessVariant = (variantId = 'swiss-arc') =>
  VARIANT_MAP.get(variantId) || TIMELESS_LOADER_VARIANTS[0];
