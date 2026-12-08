import {
  Drivetrain,
  EngineSoundProfile,
  OwnedVehicleState,
  UpgradeKey,
  UpgradeLevels,
  VehicleCategory,
  VehicleCustomization,
  VehicleSpec,
  VehicleTuning,
} from '../types/game';

export const VEHICLE_CATEGORIES: VehicleCategory[] = [
  'City Car',
  'Sports Car',
  'Supercar',
  'Hypercar',
  'GT Racing',
  'Touring Car',
  'Prototype Racing',
  'Electric Racing Car',
];

export interface UpgradeMetadata {
  key: UpgradeKey;
  label: string;
  shortDesc: string;
  baseCost: number;
}

export const UPGRADE_METADATA: UpgradeMetadata[] = [
  { key: 'engine', label: 'Mesin', shortDesc: 'Meningkatkan output tenaga (HP) & torsi puncak', baseCost: 3500 },
  { key: 'turbo', label: 'Turbo / ERS', shortDesc: 'Dorongan akselerasi mid-range & kapasitas Nitro', baseCost: 3200 },
  { key: 'brakes', label: 'Rem Keramik', shortDesc: 'Daya henti lebih tajam & tahan panas saat tikungan', baseCost: 2400 },
  { key: 'suspension', label: 'Suspensi Coilover', shortDesc: 'Stabilitas menikung & respons transfer bobot', baseCost: 2600 },
  { key: 'gearbox', label: 'Gearbox Sekuensial', shortDesc: 'Perpindahan gigi kilat & rasio optimal', baseCost: 2900 },
  { key: 'aero', label: 'Aerodinamika', shortDesc: 'Downforce kecepatan tinggi & stabilitas tikungan', baseCost: 3000 },
  { key: 'tires', label: 'Ban Kompon Balap', shortDesc: 'Grip mekanikal di lintasan kering maupun basah', baseCost: 2800 },
  { key: 'ecu', label: 'ECU Remap', shortDesc: 'Kurva tenaga optimal & rev limiter lebih tinggi', baseCost: 2500 },
  { key: 'weight', label: 'Reduksi Bobot', shortDesc: 'Panel serat karbon untuk rasio tenaga-bobot unggul', baseCost: 3400 },
];

interface CategoryTemplate {
  category: VehicleCategory;
  brands: string[];
  models: string[];
  variants: string[];
  hpRange: [number, number];
  weightRange: [number, number];
  speedRange: [number, number];
  handlingRange: [number, number];
  downforceRange: [number, number];
  priceRange: [number, number];
  tierRequired: number;
  drivetrains: Drivetrain[];
  sounds: EngineSoundProfile[];
  palette: Array<[string, string]>;
}

const CATEGORY_TEMPLATES: CategoryTemplate[] = [
  {
    category: 'City Car',
    brands: ['Kuroda', 'Veloce', 'Nusantara', 'Bavaria', 'Sakura', 'Solis', 'Veritas'],
    models: ['Civic-R', 'Swift GT', 'Brio RS', 'Polo GTI', 'Yaris GR', 'Alto Turbo', 'Hatch R'],
    variants: ['Street', 'RS', 'Cup', 'Clubsport'],
    hpRange: [145, 295],
    weightRange: [980, 1260],
    speedRange: [205, 258],
    handlingRange: [62, 78],
    downforceRange: [25, 42],
    priceRange: [18000, 48000],
    tierRequired: 1,
    drivetrains: ['FWD', 'AWD'],
    sounds: ['i4-turbo'],
    palette: [
      ['#e11d48', '#f8fafc'],
      ['#2563eb', '#0f172a'],
      ['#f59e0b', '#1e293b'],
      ['#f8fafc', '#dc2626'],
    ],
  },
  {
    category: 'Sports Car',
    brands: ['Fujiwara', 'Bavaria', 'Stuttgart', 'Cobra', 'Kyoto', 'Milan', 'Aurelia'],
    models: ['Supra MK-X', 'M4 Coupe', 'Cayman GTS', 'Z-Proto', 'RX-9 Apex', 'Mustang Mach', 'Alpine A110'],
    variants: ['S', 'Competition', 'Track', 'Black Series'],
    hpRange: [340, 560],
    weightRange: [1220, 1520],
    speedRange: [268, 315],
    handlingRange: [70, 86],
    downforceRange: [40, 62],
    priceRange: [62000, 145000],
    tierRequired: 1,
    drivetrains: ['RWD', 'AWD'],
    sounds: ['v6-twinturbo', 'v8-na', 'i4-turbo'],
    palette: [
      ['#0284c7', '#e2e8f0'],
      ['#ea580c', '#090d16'],
      ['#10b981', '#0f172a'],
      ['#dc2626', '#fbbf24'],
    ],
  },
  {
    category: 'Supercar',
    brands: ['Maranello', 'SantAgata', 'Woking', 'Ingolstadt', 'Stuttgart', 'Modena', 'Solari'],
    models: ['F8 Stradale', 'Huracan Evo', '720S Apex', 'R8 V10', '911 GT3', 'MC20 Corsa', 'GTS-R'],
    variants: ['Speciale', 'Performante', 'SV', 'Pista'],
    hpRange: [590, 810],
    weightRange: [1260, 1480],
    speedRange: [322, 355],
    handlingRange: [80, 93],
    downforceRange: [62, 80],
    priceRange: [220000, 480000],
    tierRequired: 2,
    drivetrains: ['RWD', 'AWD'],
    sounds: ['v10-screamer', 'v8-na', 'v6-twinturbo'],
    palette: [
      ['#ef4444', '#111827'],
      ['#facc15', '#0f172a'],
      ['#f97316', '#f8fafc'],
      ['#38bdf8', '#0f172a'],
    ],
  },
  {
    category: 'Hypercar',
    brands: ['Koenig', 'Bugatti', 'Pagani', 'Woking', 'Maranello', 'Valkyrie', 'Rimac'],
    models: ['Jesko Absolut', 'Chiron Pur', 'Huayra R', 'Senna GTR', 'LaFerrari Evo', 'AMR Pro', 'Agera RS'],
    variants: ['Carbon', 'One:1', 'Evo', 'Ultima'],
    hpRange: [950, 1650],
    weightRange: [1080, 1420],
    speedRange: [375, 445],
    handlingRange: [86, 97],
    downforceRange: [78, 94],
    priceRange: [750000, 2200000],
    tierRequired: 3,
    drivetrains: ['AWD', 'RWD'],
    sounds: ['v12-hyper', 'v8-na'],
    palette: [
      ['#1e293b', '#f97316'],
      ['#b91c1c', '#fcd34d'],
      ['#06b6d4', '#0f172a'],
      ['#e2e8f0', '#ef4444'],
    ],
  },
  {
    category: 'GT Racing',
    brands: ['Porsche', 'Ferrari', 'Aston', 'BMW', 'Mercedes', 'Lexus', 'Corvette'],
    models: ['911 GT3-R', '296 GT3', 'Vantage GTE', 'M4 GT3', 'AMG GT3', 'RC-F GT3', 'C8.R GTLM'],
    variants: ['FIA GT3', 'LeMans GTE', 'Endurance', 'Works'],
    hpRange: [540, 660],
    weightRange: [1180, 1290],
    speedRange: [305, 336],
    handlingRange: [88, 97],
    downforceRange: [82, 95],
    priceRange: [340000, 620000],
    tierRequired: 2,
    drivetrains: ['RWD'],
    sounds: ['v8-na', 'v10-screamer', 'v6-twinturbo'],
    palette: [
      ['#f97316', '#0f172a'],
      ['#16a34a', '#fef08a'],
      ['#1d4ed8', '#f8fafc'],
      ['#dc2626', '#ffffff'],
    ],
  },
  {
    category: 'Touring Car',
    brands: ['Honda', 'Hyundai', 'Audi', 'Alfa', 'Lynk', 'Peugeot', 'Renault'],
    models: ['Civic TCR', 'Elantra N-TCR', 'RS3 LMS', 'Giulietta TCR', '03 TCR', '308 Racing', 'Megane RS-TC'],
    variants: ['TCR', 'WTCR', 'BTCC', 'Super2000'],
    hpRange: [340, 420],
    weightRange: [1140, 1265],
    speedRange: [262, 294],
    handlingRange: [82, 92],
    downforceRange: [65, 82],
    priceRange: [115000, 210000],
    tierRequired: 1,
    drivetrains: ['FWD', 'RWD'],
    sounds: ['i4-turbo'],
    palette: [
      ['#dc2626', '#f8fafc'],
      ['#0ea5e9', '#1e293b'],
      ['#eab308', '#090d16'],
      ['#f8fafc', '#2563eb'],
    ],
  },
  {
    category: 'Prototype Racing',
    brands: ['Toyota', 'Porsche', 'Ferrari', 'Cadillac', 'Peugeot', 'Alpine', 'Acura'],
    models: ['GR010 Hybrid', '963 LMDh', '499P LMH', 'V-Series.R', '9X8 Hyper', 'A424 Beta', 'ARX-06'],
    variants: ['LMH', 'LMDh', 'LMP1', 'Works Spec'],
    hpRange: [720, 980],
    weightRange: [890, 1030],
    speedRange: [345, 392],
    handlingRange: [94, 100],
    downforceRange: [92, 100],
    priceRange: [1100000, 2600000],
    tierRequired: 4,
    drivetrains: ['AWD', 'RWD'],
    sounds: ['lmp-hybrid', 'v8-na'],
    palette: [
      ['#dc2626', '#f8fafc'],
      ['#f8fafc', '#e11d48'],
      ['#f59e0b', '#0f172a'],
      ['#2563eb', '#f97316'],
    ],
  },
  {
    category: 'Electric Racing Car',
    brands: ['Porsche', 'Jaguar', 'Nissan', 'Maserati', 'Rimac', 'NIO', 'Lotus'],
    models: ['Taycan GT-E', 'I-Type 6', 'e-4ORCE Gen3', 'Tipo Folgore', 'Nevera R', 'EP9 Track', 'Evija X'],
    variants: ['Gen3', 'Attack Mode', 'Track EV', 'Apex-E'],
    hpRange: [640, 1914],
    weightRange: [1040, 1680],
    speedRange: [305, 412],
    handlingRange: [82, 95],
    downforceRange: [70, 92],
    priceRange: [280000, 1850000],
    tierRequired: 2,
    drivetrains: ['AWD', 'RWD'],
    sounds: ['ev-whine'],
    palette: [
      ['#06b6d4', '#f8fafc'],
      ['#3b82f6', '#22d3ee'],
      ['#a855f7', '#0f172a'],
      ['#10b981', '#ecfeff'],
    ],
  },
];

function lerpVal(range: [number, number], t: number): number {
  return Math.round(range[0] + (range[1] - range[0]) * t);
}

// Generate 224 unique vehicles (8 categories x 28 vehicles = 224)
function buildVehicleCatalog(): VehicleSpec[] {
  const list: VehicleSpec[] = [];
  for (const tpl of CATEGORY_TEMPLATES) {
    let idx = 0;
    for (let m = 0; m < tpl.models.length; m++) {
      for (let v = 0; v < tpl.variants.length; v++) {
        const t = idx / 27;
        const brand = tpl.brands[(m + v) % tpl.brands.length];
        const model = tpl.models[m];
        const variant = tpl.variants[v];
        const hp = lerpVal(tpl.hpRange, t);
        const weightKg = lerpVal([tpl.weightRange[1], tpl.weightRange[0]], t * 0.85);
        const topSpeedKmh = lerpVal(tpl.speedRange, t);
        const handling = lerpVal(tpl.handlingRange, t);
        const downforce = lerpVal(tpl.downforceRange, t);
        const price = Math.round(lerpVal(tpl.priceRange, t) / 500) * 500;
        const palette = tpl.palette[(m + v) % tpl.palette.length];
        const year = 2022 + ((m + v) % 5);
        const accel0100 = Number(Math.max(1.7, 7.2 - (hp / weightKg) * 4.9).toFixed(1));
        const torqueNm = Math.round(hp * (tpl.category === 'Electric Racing Car' ? 1.45 : 1.08));

        list.push({
          id: `${tpl.category.toLowerCase().replace(/\s+/g, '-')}-${idx + 1}`,
          name: `${brand} ${model} ${variant}`,
          brand,
          category: tpl.category,
          year,
          price,
          tierRequired: Math.min(4, tpl.tierRequired + (v === 3 && tpl.tierRequired < 4 ? 1 : 0)),
          hp,
          torqueNm,
          weightKg,
          topSpeedKmh,
          accel0100,
          handling,
          downforce,
          drivetrain: tpl.drivetrains[(m + v) % tpl.drivetrains.length],
          engineSound: tpl.sounds[(m + v) % tpl.sounds.length],
          defaultColor: palette[0],
          accentColor: palette[1],
        });
        idx++;
      }
    }
  }
  return list;
}

export const VEHICLE_CATALOG: VehicleSpec[] = buildVehicleCatalog();

export function getVehicleById(id: string): VehicleSpec {
  return VEHICLE_CATALOG.find((v) => v.id === id) || VEHICLE_CATALOG[0];
}

export function createDefaultUpgrades(): UpgradeLevels {
  return {
    engine: 0,
    turbo: 0,
    brakes: 0,
    suspension: 0,
    gearbox: 0,
    aero: 0,
    tires: 0,
    ecu: 0,
    weight: 0,
  };
}

export function createDefaultCustomization(spec: VehicleSpec): VehicleCustomization {
  const isDefaultHero = spec.id === 'sports-car-2' || spec.id === 'city-car-2';
  return {
    bodyColor: isDefaultHero ? '#0c0f14' : spec.defaultColor,
    secondaryColor: isDefaultHero ? '#e11d48' : spec.accentColor,
    rimColor: '#0f172a',
    headlightTint: '#e0f2fe',
    livery: 'mp4x-concept',
    rimStyle: 'aero-disc',
    bodyKit: 'endurance-carbon',
    sticker: 'MP4-X',
    racingNumber: '07',
    metallic: 0.9,
    roughness: 0.14,
  };
}

export function createDefaultTuning(): VehicleTuning {
  return {
    downforceBias: 55,
    gearRatioBias: 50,
    suspensionStiffness: 60,
    brakeBalance: 58,
  };
}

export function createOwnedVehicleState(vehicleId: string): OwnedVehicleState {
  const spec = getVehicleById(vehicleId);
  return {
    vehicleId,
    upgrades: createDefaultUpgrades(),
    customization: createDefaultCustomization(spec),
    tuning: createDefaultTuning(),
  };
}

export interface EffectiveVehicleStats {
  hp: number;
  weightKg: number;
  topSpeedKmh: number;
  handling: number;
  downforce: number;
  braking: number;
  nitroCapacity: number;
  gearShiftSpeed: number;
}

export function computeEffectiveStats(
  spec: VehicleSpec,
  owned?: OwnedVehicleState,
): EffectiveVehicleStats {
  const u = owned?.upgrades ?? createDefaultUpgrades();
  const t = owned?.tuning ?? createDefaultTuning();

  const hp = Math.round(spec.hp * (1 + u.engine * 0.065 + u.turbo * 0.055 + u.ecu * 0.04));
  const weightKg = Math.round(spec.weightKg * (1 - u.weight * 0.032));
  const gearTopBoost = (t.gearRatioBias - 50) * 0.25;
  const aeroDragPenalty = (t.downforceBias - 50) * 0.14;
  const topSpeedKmh = Math.round(
    spec.topSpeedKmh + u.engine * 4.5 + u.gearbox * 3.5 + u.ecu * 3 + gearTopBoost - aeroDragPenalty,
  );
  const handling = Math.min(
    100,
    Math.round(spec.handling + u.suspension * 2.2 + u.tires * 2.4 + u.weight * 1.4 + (t.suspensionStiffness - 50) * 0.08),
  );
  const downforce = Math.min(
    100,
    Math.round(spec.downforce + u.aero * 3.2 + (t.downforceBias - 50) * 0.3),
  );
  const braking = Math.min(100, 62 + u.brakes * 6.5 + u.tires * 1.5);
  const nitroCapacity = 100 + u.turbo * 16 + u.ecu * 8;
  const gearShiftSpeed = 0.22 - u.gearbox * 0.03;

  return {
    hp,
    weightKg,
    topSpeedKmh,
    handling,
    downforce,
    braking,
    nitroCapacity,
    gearShiftSpeed,
  };
}

export function getUpgradeCost(baseCost: number, currentLevel: number, carPrice: number): number {
  const carFactor = Math.max(0.75, Math.min(2.8, carPrice / 120000));
  return Math.round((baseCost * (currentLevel + 1) * carFactor) / 100) * 100;
}
