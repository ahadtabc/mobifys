import humanoid1 from '../assets/humanoids/humanoid-1.png';
import humanoid2 from '../assets/humanoids/humanoid-2.png';
import humanoid3 from '../assets/humanoids/humanoid-3.png';
import humanoid4 from '../assets/humanoids/humanoid-4.png';
import humanoid5 from '../assets/humanoids/humanoid-5.png';
import humanoid6 from '../assets/humanoids/humanoid-6.png';
import humanoid7 from '../assets/humanoids/humanoid-7.png';
import humanoid8 from '../assets/humanoids/humanoid-8.png';
import humanoid9 from '../assets/humanoids/humanoid-9.png';

import toy1 from '../assets/toys/toy-1.png';
import toy2 from '../assets/toys/toy-2.png';
import toy3 from '../assets/toys/toy-3.png';
import toy4 from '../assets/toys/toy-4.png';
import toy5 from '../assets/toys/toy-5.webp';
import toy6 from '../assets/toys/toy-6.png';

import quadruped1 from '../assets/quadrupeds/quadruped-1.jpg';
import quadruped2 from '../assets/quadrupeds/quadruped-2.jpg';
import quadruped3 from '../assets/quadrupeds/quadruped-3.jpg';
import quadruped4 from '../assets/quadrupeds/quadruped-4.png';
import quadruped5 from '../assets/quadrupeds/quadruped-5.png';

import vacuum1 from '../assets/vacuums/vacuum-1.jpg';
import vacuum2 from '../assets/vacuums/vacuum-2.png';
import vacuum3 from '../assets/vacuums/vacuum-3.png';
import vacuum4 from '../assets/vacuums/vacuum-4.webp';

export const HUMANOID_SHOWCASE = {
  id: 'humanoids',
  tabLabel: 'Humanoids',
  badge: '',
  titleLead: 'Human-Scale',
  titleAccent: 'Intelligence',
  subtitle:
    'Bipedal autonomy, spatial vision AI, and fluid human-scale motion crafted for next-generation environments.',
  ariaLabel: 'Humanoid robotics 3D showcase',
  units: [
    {
      id: 'unit-01',
      name: 'Unit H-01',
      tagline: 'Bipedal Flagship',
      accent: '#0f172a',
      image: humanoid1,
    },
    {
      id: 'unit-02',
      name: 'Unit H-02',
      tagline: 'Adaptive Motion',
      accent: '#ff5722',
      image: humanoid2,
    },
    {
      id: 'unit-03',
      name: 'Unit H-03',
      tagline: 'Vision Core',
      accent: '#3b82f6',
      image: humanoid3,
    },
    {
      id: 'unit-04',
      name: 'Unit H-04',
      tagline: 'Industrial Torque',
      accent: '#0ea5e9',
      image: humanoid4,
    },
    {
      id: 'unit-05',
      name: 'Unit H-05',
      tagline: 'Precision Dexterity',
      accent: '#6366f1',
      image: humanoid5,
    },
    {
      id: 'unit-06',
      name: 'Unit H-06',
      tagline: 'Autonomous Patrol',
      accent: '#14b8a6',
      image: humanoid6,
    },
    {
      id: 'unit-07',
      name: 'Unit H-07',
      tagline: 'Spatial AI',
      accent: '#f97316',
      image: humanoid7,
    },
    {
      id: 'unit-08',
      name: 'Unit H-08',
      tagline: 'Neural Balance',
      accent: '#475569',
      image: humanoid8,
    },
    {
      id: 'unit-09',
      name: 'Unit H-09',
      tagline: 'Studio Prototype',
      accent: '#64748b',
      image: humanoid9,
    },
  ],
};

export const TOYS_SHOWCASE = {
  id: 'toys',
  tabLabel: 'AI Toys',
  badge: '',
  titleLead: 'Playful',
  titleAccent: 'Companions',
  subtitle:
    'Expressive desktop buddies, bionic pets, and smart interactive playmates built to react, groove, and spark joy.',
  ariaLabel: 'AI toy robots 3D showcase',
  units: [
    {
      id: 'toy-01',
      name: 'Eilik',
      tagline: 'Desktop Buddy',
      accent: '#2dd4bf',
      image: toy1,
    },
    {
      id: 'toy-02',
      name: 'EMO Skate',
      tagline: 'Beatbox Cruiser',
      accent: '#8b5cf6',
      image: toy2,
    },
    {
      id: 'toy-03',
      name: 'MarsCat',
      tagline: 'Bionic Feline',
      accent: '#38bdf8',
      image: toy3,
    },
    {
      id: 'toy-04',
      name: 'Miko 3',
      tagline: 'Smart Playmate',
      accent: '#fb7185',
      image: toy4,
    },
    {
      id: 'toy-05',
      name: 'Sony aibo',
      tagline: 'Strawberry Milk',
      accent: '#f472b6',
      image: toy5,
    },
    {
      id: 'toy-06',
      name: 'AIBI Pocket',
      tagline: 'Pocket AI Pet',
      accent: '#4ade80',
      image: toy6,
    },
  ],
};

export const QUADRUPEDS_SHOWCASE = {
  id: 'quadrupeds',
  tabLabel: 'Quadrupeds',
  badge: '',
  titleLead: 'All-Terrain',
  titleAccent: 'Agility',
  subtitle:
    'Dynamic four-legged autonomy, 4D LiDAR terrain mapping, and rugged stability engineered for real-world exploration.',
  ariaLabel: 'Quadruped robotics 3D showcase',
  units: [
    {
      id: 'quad-01',
      name: 'Unitree Go2',
      tagline: '4D LiDAR Explorer',
      accent: '#38bdf8',
      image: quadruped1,
    },
    {
      id: 'quad-02',
      name: 'Boston Spot',
      tagline: 'Industrial Rover',
      accent: '#f59e0b',
      image: quadruped2,
    },
    {
      id: 'quad-03',
      name: 'D1 Bionic',
      tagline: 'Agile Companion',
      accent: '#10b981',
      image: quadruped3,
    },
    {
      id: 'quad-04',
      name: 'CyberDog 2',
      tagline: 'Bio-Inspired Core',
      accent: '#6366f1',
      image: quadruped4,
    },
    {
      id: 'quad-05',
      name: 'CyberDog',
      tagline: 'Vision Navigator',
      accent: '#ef4444',
      image: quadruped5,
    },
  ],
};

export const VACUUMS_SHOWCASE = {
  id: 'vacuums',
  tabLabel: 'Vacuums',
  badge: '',
  titleLead: 'Autonomous',
  titleAccent: 'Clean',
  subtitle:
    'Smart LiDAR floor mapping, self-emptying omni docks, and whisper-quiet precision care for modern homes.',
  ariaLabel: 'Autonomous vacuum robots 3D showcase',
  units: [
    {
      id: 'vac-01',
      name: 'Ecovacs T30 Omni',
      tagline: 'Dual-Tank Auto Wash',
      accent: '#0891b2',
      image: vacuum1,
    },
    {
      id: 'vac-02',
      name: 'Roborock Q7B',
      tagline: 'Precision LiDAR Sweep',
      accent: '#475569',
      image: vacuum2,
    },
    {
      id: 'vac-03',
      name: 'Narwal Freo X10',
      tagline: 'Adaptive Flow Dock',
      accent: '#0284c7',
      image: vacuum3,
    },
    {
      id: 'vac-04',
      name: 'Dreame X50 Ultra',
      tagline: 'Champagne Flagship Dock',
      accent: '#b45309',
      image: vacuum4,
    },
  ],
};

export const HERO_SHOWCASES = [
  HUMANOID_SHOWCASE,
  QUADRUPEDS_SHOWCASE,
  VACUUMS_SHOWCASE,
  TOYS_SHOWCASE,
];

export const HERO_SHOWCASE_BY_ID = {
  [HUMANOID_SHOWCASE.id]: HUMANOID_SHOWCASE,
  [QUADRUPEDS_SHOWCASE.id]: QUADRUPEDS_SHOWCASE,
  [VACUUMS_SHOWCASE.id]: VACUUMS_SHOWCASE,
  [TOYS_SHOWCASE.id]: TOYS_SHOWCASE,
};
