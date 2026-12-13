// [TL-CABLE-F-LIB: Cable Engineering, Weight & Costing Math]
// Pure cable engineering, material weight, and factory costing calculations

export interface SwgEntry {
  swg: number;
  mm: number;
  microns: number; // Micrometer reading (e.g. 100 = 0.100 mm)
}

export const SWG_TABLE: SwgEntry[] = [
  { swg: 24, mm: 0.559, microns: 559 },
  { swg: 26, mm: 0.457, microns: 457 },
  { swg: 28, mm: 0.376, microns: 376 },
  { swg: 30, mm: 0.315, microns: 315 },
  { swg: 32, mm: 0.274, microns: 274 },
  { swg: 34, mm: 0.234, microns: 234 },
  { swg: 36, mm: 0.193, microns: 193 },
  { swg: 37, mm: 0.173, microns: 173 },
  { swg: 38, mm: 0.152, microns: 152 },
  { swg: 39, mm: 0.132, microns: 132 },
  { swg: 40, mm: 0.122, microns: 122 },
  { swg: 41, mm: 0.112, microns: 112 },
  { swg: 42, mm: 0.100, microns: 100 }, // Factory standard 42 SWG (exact 0.1016 mm, micrometer 100)
  { swg: 43, mm: 0.091, microns: 91 },
  { swg: 44, mm: 0.081, microns: 81 },
  { swg: 45, mm: 0.071, microns: 71 },
  { swg: 46, mm: 0.061, microns: 61 },
];

export interface MaterialPreset {
  id: string;
  label: string;
  density: number; // g/cm³
  defaultRatePerKg: number; // INR
}

export const CONDUCTOR_PRESETS: MaterialPreset[] = [
  { id: "copper", label: "Pure Copper (EC Grade)", density: 8.89, defaultRatePerKg: 920 },
  { id: "tinned-copper", label: "Tin-Plated Copper", density: 8.85, defaultRatePerKg: 960 },
  { id: "cca", label: "CCA (Copper Clad Aluminium)", density: 3.63, defaultRatePerKg: 420 },
];

export const INNER_DANA_PRESETS: MaterialPreset[] = [
  { id: "ldpe", label: "LD / LDPE (Inner Hard)", density: 0.93, defaultRatePerKg: 125 },
  { id: "hdpe", label: "HDPE / PP (Hard Core)", density: 0.95, defaultRatePerKg: 120 },
  { id: "hard-pvc", label: "Hard / Semi-Rigid PVC", density: 1.38, defaultRatePerKg: 110 },
  { id: "sr-pvc", label: "SR-PVC (Semi-Rigid)", density: 1.40, defaultRatePerKg: 115 },
];

export const OUTER_DANA_PRESETS: MaterialPreset[] = [
  { id: "dop-pvc", label: "DOP / DOBP Soft PVC", density: 1.34, defaultRatePerKg: 105 },
  { id: "tpe", label: "TPE (Matte / Soft Touch)", density: 1.18, defaultRatePerKg: 185 },
  { id: "rohs-pvc", label: "RoHS Virgin Soft PVC", density: 1.36, defaultRatePerKg: 120 },
  { id: "silicone", label: "Silicone Rubber", density: 1.15, defaultRatePerKg: 260 },
];

export type LabourMode = "percent" | "per_meter";
export type StrandMetal = "copper" | "cca";

export interface StrandMixItem {
  id: string;
  strands: number;
  metal: StrandMetal;
  wireDiameterMm: number;
}

export interface CableSpecInput {
  presetName: string;
  // Group A: Main / Primary cores
  powerCores: number;
  powerStrands: number;
  powerInnerOdMm: number;
  // Group B: Extra / Secondary cores (set 0 for single/uniform cable)
  dataCores: number;
  dataStrands: number;
  dataInnerOdMm: number;
  // Optional mixed metal / gauge mode
  isMixMode: boolean;
  powerMixItems: StrandMixItem[];
  dataMixItems: StrandMixItem[];
  ccaDensity: number; // g/cm³ (default 3.63)
  ccaRatePerKg: number; // ₹/kg
  // Conductor wire size (used in simple mode)
  wireDiameterMm: number; // e.g., 0.100 mm = 100 microns = 42 SWG
  conductorDensity: number; // g/cm³
  conductorRatePerKg: number; // ₹/kg
  // Outer jacket
  outerOdMm: number; // e.g., 4.0 mm
  // Inner Dana (LD / Hard PVC)
  innerDensity: number; // g/cm³
  innerRatePerKg: number; // ₹/kg
  // Outer Dana (DOP / DOBP PVC)
  outerDensity: number; // g/cm³
  outerRatePerKg: number; // ₹/kg
  // Process & Overhead
  copperLayPercent: number; // Twisting/bunching allowance % (typical 2%)
  copperWastagePercent: number; // Scrap/drawing wastage %
  danaWastagePercent: number; // Extrusion wastage %
  labourMode: LabourMode; // "%" on raw material or fixed "₹/m"
  labourValue: number; // Percentage (e.g. 10) or ₹/meter (e.g. 0.5)
  bundleLengthMeters: number; // Standard bundle length (default 200m)
  actualBundleWeightKg: number | null; // Optional actual scale weight for bundle (adjusts Outer PVC)
  customLengthMeters: number; // User-defined length (e.g. 90m, 500m, or 1.2m)
  pieceCount: number; // Number of pieces/coils for custom batch
}

export type CableCategory = "data" | "house_wire" | "power";

export interface CablePreset {
  id: string;
  category?: CableCategory;
  name: string;
  code: string;
  subtitle: string;
  spec: Partial<CableSpecInput>;
}

export const CABLE_PRESETS: CablePreset[] = [
  {
    id: "30-10-42",
    category: "data",
    name: "4 Core (2×30 + 2×10)",
    code: "30/10/42",
    subtitle: "4 Core (2×30 + 2×10), 42 SWG (100μm), 1mm Inner, 4mm Outer OD",
    spec: {
      presetName: "4 Core (2×30 + 2×10)",
      powerCores: 2,
      powerStrands: 30,
      powerInnerOdMm: 1.0,
      dataCores: 2,
      dataStrands: 10,
      dataInnerOdMm: 1.0,
      wireDiameterMm: 0.100,
      outerOdMm: 4.0,
      bundleLengthMeters: 200,
    },
  },
  {
    id: "45-12-42",
    category: "data",
    name: "4 Core Fast Charge (2×45 + 2×12)",
    code: "45/12/42",
    subtitle: "4 Core (2×45 + 2×12), 42 SWG, 4.2mm Outer OD",
    spec: {
      presetName: "4 Core Fast Charge (2×45 + 2×12)",
      powerCores: 2,
      powerStrands: 45,
      powerInnerOdMm: 1.15,
      dataCores: 2,
      dataStrands: 12,
      dataInnerOdMm: 0.95,
      wireDiameterMm: 0.100,
      outerOdMm: 4.2,
      bundleLengthMeters: 200,
    },
  },
  {
    id: "60-15-42",
    category: "data",
    name: "4 Core Heavy (2×60 + 2×15)",
    code: "60/15/42",
    subtitle: "4 Core (2×60 + 2×15), 42 SWG, 4.5mm Outer OD",
    spec: {
      presetName: "4 Core Heavy (2×60 + 2×15)",
      powerCores: 2,
      powerStrands: 60,
      powerInnerOdMm: 1.25,
      dataCores: 2,
      dataStrands: 15,
      dataInnerOdMm: 0.95,
      wireDiameterMm: 0.100,
      outerOdMm: 4.5,
      bundleLengthMeters: 200,
    },
  },
  {
    id: "hw-1-0",
    category: "house_wire",
    name: "1 Core House Wire (14/0.30mm)",
    code: "1.0 sq.mm",
    subtitle: "1 Core Multistrand FR/PVC Wire, 14 Strands × 0.30mm, 2.8mm OD, 90m Coil",
    spec: {
      presetName: "1 Core House Wire (14/0.30mm)",
      powerCores: 1,
      powerStrands: 14,
      powerInnerOdMm: 2.8,
      dataCores: 0,
      dataStrands: 0,
      dataInnerOdMm: 0,
      wireDiameterMm: 0.300,
      outerOdMm: 2.8,
      bundleLengthMeters: 90,
    },
  },
  {
    id: "hw-1-5",
    category: "house_wire",
    name: "1 Core House Wire (22/0.30mm)",
    code: "1.5 sq.mm",
    subtitle: "1 Core Multistrand FR/PVC Wire, 22 Strands × 0.30mm, 3.1mm OD, 90m Coil",
    spec: {
      presetName: "1 Core House Wire (22/0.30mm)",
      powerCores: 1,
      powerStrands: 22,
      powerInnerOdMm: 3.1,
      dataCores: 0,
      dataStrands: 0,
      dataInnerOdMm: 0,
      wireDiameterMm: 0.300,
      outerOdMm: 3.1,
      bundleLengthMeters: 90,
    },
  },
  {
    id: "hw-2-5",
    category: "house_wire",
    name: "1 Core House Wire (36/0.30mm)",
    code: "2.5 sq.mm",
    subtitle: "1 Core Multistrand FR/PVC Wire, 36 Strands × 0.30mm, 3.6mm OD, 90m Coil",
    spec: {
      presetName: "1 Core House Wire (36/0.30mm)",
      powerCores: 1,
      powerStrands: 36,
      powerInnerOdMm: 3.6,
      dataCores: 0,
      dataStrands: 0,
      dataInnerOdMm: 0,
      wireDiameterMm: 0.300,
      outerOdMm: 3.6,
      bundleLengthMeters: 90,
    },
  },
  {
    id: "2-core-dc",
    category: "power",
    name: "2 Core DC / Flexible",
    code: "2C × 24/40",
    subtitle: "2 Core (2×24 Strands), 40 SWG (0.122mm), 1.4mm Inner, 3.8mm Outer OD",
    spec: {
      presetName: "2 Core DC / Flexible",
      powerCores: 2,
      powerStrands: 24,
      powerInnerOdMm: 1.4,
      dataCores: 0,
      dataStrands: 0,
      dataInnerOdMm: 0,
      wireDiameterMm: 0.122,
      outerOdMm: 3.8,
      bundleLengthMeters: 100,
    },
  },
  {
    id: "3-core-round",
    category: "power",
    name: "3 Core Mains Round Cable",
    code: "3C × 24/36",
    subtitle: "3 Core (3×24 Strands), 36 SWG (0.193mm), 2.1mm Inner, 6.2mm Outer OD",
    spec: {
      presetName: "3 Core Mains Round Cable",
      powerCores: 3,
      powerStrands: 24,
      powerInnerOdMm: 2.1,
      dataCores: 0,
      dataStrands: 0,
      dataInnerOdMm: 0,
      wireDiameterMm: 0.193,
      outerOdMm: 6.2,
      bundleLengthMeters: 100,
    },
  },
  {
    id: "3-core-1-5",
    category: "power",
    name: "3 Core Power (22/0.30mm)",
    code: "3C × 1.5sq",
    subtitle: "3 Core Flexible Power Cable, 3×22 Strands × 0.30mm, 3.0mm Inner, 8.0mm Outer OD",
    spec: {
      presetName: "3 Core Power (22/0.30mm)",
      powerCores: 3,
      powerStrands: 22,
      powerInnerOdMm: 3.0,
      dataCores: 0,
      dataStrands: 0,
      dataInnerOdMm: 0,
      wireDiameterMm: 0.300,
      outerOdMm: 8.0,
      bundleLengthMeters: 100,
    },
  },
];

export const DEFAULT_CABLE_SPEC: CableSpecInput = {
  presetName: "4 Core (2×30 + 2×10)",
  powerCores: 2,
  powerStrands: 30,
  powerInnerOdMm: 1.0,
  dataCores: 2,
  dataStrands: 10,
  dataInnerOdMm: 1.0,
  isMixMode: false,
  powerMixItems: [
    { id: "p1", strands: 15, metal: "copper", wireDiameterMm: 0.100 },
    { id: "p2", strands: 15, metal: "cca", wireDiameterMm: 0.100 },
  ],
  dataMixItems: [{ id: "d1", strands: 10, metal: "cca", wireDiameterMm: 0.100 }],
  ccaDensity: 3.63,
  ccaRatePerKg: 420,
  wireDiameterMm: 0.100,
  conductorDensity: 8.89,
  conductorRatePerKg: 920,
  outerOdMm: 4.0,
  innerDensity: 0.93, // LD / LDPE default
  innerRatePerKg: 125,
  outerDensity: 1.34, // DOP / DOBP Soft PVC default
  outerRatePerKg: 105,
  copperLayPercent: 2,
  copperWastagePercent: 1,
  danaWastagePercent: 2,
  labourMode: "percent",
  labourValue: 0,
  bundleLengthMeters: 200,
  actualBundleWeightKg: null,
  customLengthMeters: 100,
  pieceCount: 1,
};

export interface LengthBreakdown {
  label: string;
  meters: number;
  powerCopperGrams: number;
  dataCopperGrams: number;
  totalCopperGrams: number;
  powerCcaGrams: number;
  dataCcaGrams: number;
  totalCcaGrams: number;
  innerDanaGrams: number;
  outerDanaGrams: number;
  totalCableGrams: number;
  copperCost: number;
  ccaCost: number;
  innerDanaCost: number;
  outerDanaCost: number;
  overheadCost: number;
  totalCost: number;
}

export interface CableCalculationResult {
  microns: number;
  nearestSwg: SwgEntry | null;
  totalCores: number;
  powerTotalStrands: number;
  dataTotalStrands: number;
  totalStrands: number;
  hasCca: boolean;
  singleStrandAreaMm2: number;
  powerCoreCopperAreaMm2: number;
  dataCoreCopperAreaMm2: number;
  totalCopperAreaMm2: number;
  innerInsulationAreaMm2: number;
  outerJacketAreaMm2: number;
  powerBundleDiaMm: number;
  dataBundleDiaMm: number;
  minPackedCoresDiaMm: number;
  approxJacketWallMm: number;
  warnings: string[];
  isSingleLayerInsulation: boolean;
  // Bundle scale match metadata
  isBundleWeightOverridden: boolean;
  theoreticalBundleWeightKg: number;
  actualOrFormulaBundleWeightKg: number;
  outerWeightDiffKg: number;
  effectiveOverheadPerMeter: number;
  // Per meter base values (gross with lay + wastage)
  copperCostSharePct: number;
  ccaCostSharePct: number;
  innerCostSharePct: number;
  outerCostSharePct: number;
  overheadCostSharePct: number;
  per1m: LengthBreakdown;
  per100m: LengthBreakdown;
  perBundle: LengthBreakdown;
  per1000m: LengthBreakdown;
  customBatch: LengthBreakdown;
}

function circleArea(diameterMm: number): number {
  const d = Math.max(0, diameterMm);
  return (Math.PI / 4) * d * d;
}

/**
 * Estimates minimum circumscribing circle diameter for packing inner cores inside a round jacket.
 */
function estimateMinCorePackDiameter(
  powerCores: number,
  powerOd: number,
  dataCores: number,
  dataOd: number
): number {
  const diameters: number[] = [];
  for (let i = 0; i < powerCores; i++) diameters.push(Math.max(0, powerOd));
  for (let i = 0; i < dataCores; i++) diameters.push(Math.max(0, dataOd));
  if (diameters.length === 0) return 0;
  if (diameters.length === 1) return diameters[0];
  const avgOd = diameters.reduce((sum, v) => sum + v, 0) / diameters.length;
  const maxOd = Math.max(...diameters);
  if (diameters.length === 2) return diameters[0] + diameters[1];
  if (diameters.length === 3) return avgOd * 2.155;
  if (diameters.length === 4) return maxOd * (1 + Math.SQRT2);
  // General approximation for 5+ cores
  return maxOd * (1 + 1 / Math.sin(Math.PI / diameters.length));
}

function findNearestSwg(diameterMm: number): SwgEntry | null {
  if (diameterMm <= 0) return null;
  let best = SWG_TABLE[0];
  let minDiff = Math.abs(best.mm - diameterMm);
  for (const entry of SWG_TABLE) {
    const diff = Math.abs(entry.mm - diameterMm);
    if (diff < minDiff) {
      best = entry;
      minDiff = diff;
    }
  }
  return minDiff <= 0.005 ? best : null;
}

function buildBreakdown(
  label: string,
  meters: number,
  perMeter: {
    powerCopperGrams: number;
    dataCopperGrams: number;
    powerCcaGrams: number;
    dataCcaGrams: number;
    innerDanaGrams: number;
    outerDanaGrams: number;
    copperRatePerKg: number;
    ccaRatePerKg: number;
    innerRatePerKg: number;
    outerRatePerKg: number;
    overheadPerMeter: number;
  }
): LengthBreakdown {
  const powerCopperGrams = perMeter.powerCopperGrams * meters;
  const dataCopperGrams = perMeter.dataCopperGrams * meters;
  const totalCopperGrams = powerCopperGrams + dataCopperGrams;
  const powerCcaGrams = perMeter.powerCcaGrams * meters;
  const dataCcaGrams = perMeter.dataCcaGrams * meters;
  const totalCcaGrams = powerCcaGrams + dataCcaGrams;
  const innerDanaGrams = perMeter.innerDanaGrams * meters;
  const outerDanaGrams = perMeter.outerDanaGrams * meters;
  const totalCableGrams = totalCopperGrams + totalCcaGrams + innerDanaGrams + outerDanaGrams;

  const copperCost = (totalCopperGrams / 1000) * perMeter.copperRatePerKg;
  const ccaCost = (totalCcaGrams / 1000) * perMeter.ccaRatePerKg;
  const innerDanaCost = (innerDanaGrams / 1000) * perMeter.innerRatePerKg;
  const outerDanaCost = (outerDanaGrams / 1000) * perMeter.outerRatePerKg;
  const overheadCost = perMeter.overheadPerMeter * meters;
  const totalCost = copperCost + ccaCost + innerDanaCost + outerDanaCost + overheadCost;

  return {
    label,
    meters,
    powerCopperGrams,
    dataCopperGrams,
    totalCopperGrams,
    powerCcaGrams,
    dataCcaGrams,
    totalCcaGrams,
    innerDanaGrams,
    outerDanaGrams,
    totalCableGrams,
    copperCost,
    ccaCost,
    innerDanaCost,
    outerDanaCost,
    overheadCost,
    totalCost,
  };
}

interface GroupConductorStats {
  strandsPerCore: number;
  coreMetalAreaMm2: number;
  copperGramsPerM: number;
  ccaGramsPerM: number;
  bundleDiaMm: number;
  usesCca: boolean;
}

function computeGroupConductor(
  cores: number,
  items: StrandMixItem[],
  copperDensity: number,
  ccaDensity: number,
  conductorFactor: number
): GroupConductorStats {
  if (cores <= 0) {
    return { strandsPerCore: 0, coreMetalAreaMm2: 0, copperGramsPerM: 0, ccaGramsPerM: 0, bundleDiaMm: 0, usesCca: false };
  }
  let strandsPerCore = 0;
  let coreMetalAreaMm2 = 0;
  let coreCopperGrams = 0;
  let coreCcaGrams = 0;
  let usesCca = false;

  for (const item of items) {
    const count = Math.max(0, Math.round(item.strands || 0));
    const dia = Math.max(0, item.wireDiameterMm || 0);
    if (count <= 0 || dia <= 0) continue;
    const area = count * circleArea(dia);
    strandsPerCore += count;
    coreMetalAreaMm2 += area;
    if (item.metal === "cca") {
      usesCca = true;
      coreCcaGrams += area * ccaDensity * conductorFactor;
    } else {
      coreCopperGrams += area * copperDensity * conductorFactor;
    }
  }

  const bundleDiaMm =
    strandsPerCore <= 0
      ? 0
      : strandsPerCore === 1
        ? 2 * Math.sqrt(coreMetalAreaMm2 / Math.PI)
        : 1.155 * 2 * Math.sqrt(coreMetalAreaMm2 / Math.PI);

  return {
    strandsPerCore,
    coreMetalAreaMm2,
    copperGramsPerM: cores * coreCopperGrams,
    ccaGramsPerM: cores * coreCcaGrams,
    bundleDiaMm,
    usesCca,
  };
}

export function calculateCableMetrics(input: CableSpecInput): CableCalculationResult {
  const powerCores = Math.max(0, Math.round(input.powerCores || 0));
  const dataCores = Math.max(0, Math.round(input.dataCores || 0));
  const wireDiameterMm = Math.max(0, input.wireDiameterMm || 0);
  const powerInnerOdMm = powerCores > 0 ? Math.max(0, input.powerInnerOdMm || 0) : 0;
  const dataInnerOdMm = dataCores > 0 ? Math.max(0, input.dataInnerOdMm || 0) : 0;
  const outerOdMm = Math.max(0, input.outerOdMm || 0);

  const copperFactor =
    (1 + Math.max(0, input.copperLayPercent || 0) / 100) *
    (1 + Math.max(0, input.copperWastagePercent || 0) / 100);
  const danaFactor = 1 + Math.max(0, input.danaWastagePercent || 0) / 100;

  const copperDensity = Math.max(0, input.conductorDensity || 0);
  const ccaDensity = Math.max(0, input.ccaDensity ?? 3.63);

  const powerItems: StrandMixItem[] = input.isMixMode
    ? input.powerMixItems || []
    : [{ id: "simple-p", strands: Math.max(0, Math.round(input.powerStrands || 0)), metal: "copper", wireDiameterMm }];
  const dataItems: StrandMixItem[] = input.isMixMode
    ? input.dataMixItems || []
    : [{ id: "simple-d", strands: Math.max(0, Math.round(input.dataStrands || 0)), metal: "copper", wireDiameterMm }];

  const powerStats = computeGroupConductor(powerCores, powerItems, copperDensity, ccaDensity, copperFactor);
  const dataStats = computeGroupConductor(dataCores, dataItems, copperDensity, ccaDensity, copperFactor);

  const singleStrandAreaMm2 = circleArea(wireDiameterMm);
  const powerCoreCopperAreaMm2 = powerStats.coreMetalAreaMm2;
  const dataCoreCopperAreaMm2 = dataStats.coreMetalAreaMm2;
  const totalCopperAreaMm2 =
    powerCores * powerCoreCopperAreaMm2 + dataCores * dataCoreCopperAreaMm2;

  const powerCoreOuterArea = circleArea(powerInnerOdMm);
  const dataCoreOuterArea = circleArea(dataInnerOdMm);
  const totalInnerCoresOccupiedArea =
    powerCores * powerCoreOuterArea + dataCores * dataCoreOuterArea;

  const powerInsulationArea =
    powerCores * Math.max(0, powerCoreOuterArea - powerCoreCopperAreaMm2);
  const dataInsulationArea =
    dataCores * Math.max(0, dataCoreOuterArea - dataCoreCopperAreaMm2);
  const innerInsulationAreaMm2 = powerInsulationArea + dataInsulationArea;

  const cableOuterArea = circleArea(outerOdMm);
  const outerJacketAreaMm2 = Math.max(0, cableOuterArea - totalInnerCoresOccupiedArea);

  const powerCopperGramsPerM = powerStats.copperGramsPerM;
  const dataCopperGramsPerM = dataStats.copperGramsPerM;
  const powerCcaGramsPerM = powerStats.ccaGramsPerM;
  const dataCcaGramsPerM = dataStats.ccaGramsPerM;

  const theoreticalInnerDanaGramsPerM =
    innerInsulationAreaMm2 * Math.max(0, input.innerDensity || 0) * danaFactor;
  const theoreticalOuterDanaGramsPerM =
    outerJacketAreaMm2 * Math.max(0, input.outerDensity || 0) * danaFactor;

  const isSingleLayerInsulation = outerJacketAreaMm2 <= 0.0001;
  const bundleMeters = Math.max(1, input.bundleLengthMeters || 200);
  const metalOnlyGramsPerM =
    powerCopperGramsPerM + dataCopperGramsPerM + powerCcaGramsPerM + dataCcaGramsPerM;
  const fixedGramsPerM = metalOnlyGramsPerM + theoreticalInnerDanaGramsPerM;
  const theoreticalBundleWeightKg = ((fixedGramsPerM + theoreticalOuterDanaGramsPerM) * bundleMeters) / 1000;

  const isBundleWeightOverridden =
    input.actualBundleWeightKg !== null &&
    Number.isFinite(input.actualBundleWeightKg) &&
    input.actualBundleWeightKg > 0;

  let innerDanaGramsPerM = theoreticalInnerDanaGramsPerM;
  let outerDanaGramsPerM = theoreticalOuterDanaGramsPerM;
  let outerWeightDiffKg = 0;

  const powerBundleDiaMm = powerStats.bundleDiaMm;
  const dataBundleDiaMm = dataStats.bundleDiaMm;
  const minPackedCoresDiaMm = estimateMinCorePackDiameter(
    powerCores,
    powerInnerOdMm,
    dataCores,
    dataInnerOdMm
  );
  const approxJacketWallMm = Math.max(0, (outerOdMm - minPackedCoresDiaMm) / 2);

  const warnings: string[] = [];
  if (isBundleWeightOverridden && input.actualBundleWeightKg !== null) {
    const targetGramsPerM = (input.actualBundleWeightKg * 1000) / bundleMeters;
    if (isSingleLayerInsulation) {
      innerDanaGramsPerM = Math.max(0, targetGramsPerM - metalOnlyGramsPerM);
      outerDanaGramsPerM = 0;
      outerWeightDiffKg =
        ((innerDanaGramsPerM - theoreticalInnerDanaGramsPerM) * bundleMeters) / 1000;
      if (targetGramsPerM < metalOnlyGramsPerM) {
        const minBundleKg = (metalOnlyGramsPerM * bundleMeters) / 1000;
        warnings.push(
          `बंडल वजन (${input.actualBundleWeightKg.toFixed(2)} kg) कंडक्टर वजन (${minBundleKg.toFixed(2)} kg) से कम है — PVC 0 माना गया है।`
        );
      }
    } else {
      outerDanaGramsPerM = Math.max(0, targetGramsPerM - fixedGramsPerM);
      outerWeightDiffKg =
        ((outerDanaGramsPerM - theoreticalOuterDanaGramsPerM) * bundleMeters) / 1000;
      if (targetGramsPerM < fixedGramsPerM) {
        const minBundleKg = (fixedGramsPerM * bundleMeters) / 1000;
        warnings.push(
          `बंडल वजन (${input.actualBundleWeightKg.toFixed(2)} kg) कंडक्टर + इनर LD (${minBundleKg.toFixed(2)} kg) से कम है — आउटर PVC 0 माना गया है।`
        );
      }
    }
  }
  if (powerCores > 0 && powerStats.strandsPerCore > 0 && powerInnerOdMm > 0 && powerInnerOdMm < powerBundleDiaMm) {
    warnings.push(
      `Main Core Inner OD (${powerInnerOdMm.toFixed(2)} mm) तार के बंडल (${powerBundleDiaMm.toFixed(2)} mm) से छोटा है।`
    );
  }
  if (dataCores > 0 && dataStats.strandsPerCore > 0 && dataInnerOdMm > 0 && dataInnerOdMm < dataBundleDiaMm) {
    warnings.push(
      `Extra Core Inner OD (${dataInnerOdMm.toFixed(2)} mm) तार के बंडल (${dataBundleDiaMm.toFixed(2)} mm) से छोटा है।`
    );
  }
  if (outerOdMm > 0 && minPackedCoresDiaMm > outerOdMm) {
    warnings.push(
      `Outer OD (${outerOdMm.toFixed(2)} mm) अंदर की कोर (${minPackedCoresDiaMm.toFixed(2)} mm) से छोटा है।`
    );
  }

  const copperRatePerKg = Math.max(0, input.conductorRatePerKg || 0);
  const ccaRatePerKg = Math.max(0, input.ccaRatePerKg ?? 420);
  const innerRatePerKg = Math.max(0, input.innerRatePerKg || 0);
  const outerRatePerKg = Math.max(0, input.outerRatePerKg || 0);

  const rawMaterialCostPerM =
    ((powerCopperGramsPerM + dataCopperGramsPerM) / 1000) * copperRatePerKg +
    ((powerCcaGramsPerM + dataCcaGramsPerM) / 1000) * ccaRatePerKg +
    (innerDanaGramsPerM / 1000) * innerRatePerKg +
    (outerDanaGramsPerM / 1000) * outerRatePerKg;

  const labourVal = Math.max(0, input.labourValue || 0);
  const labourMode: LabourMode = input.labourMode === "per_meter" ? "per_meter" : "percent";
  const effectiveOverheadPerMeter =
    labourMode === "percent" ? rawMaterialCostPerM * (labourVal / 100) : labourVal;

  const perMeterRates = {
    powerCopperGrams: powerCopperGramsPerM,
    dataCopperGrams: dataCopperGramsPerM,
    powerCcaGrams: powerCcaGramsPerM,
    dataCcaGrams: dataCcaGramsPerM,
    innerDanaGrams: innerDanaGramsPerM,
    outerDanaGrams: outerDanaGramsPerM,
    copperRatePerKg,
    ccaRatePerKg,
    innerRatePerKg,
    outerRatePerKg,
    overheadPerMeter: effectiveOverheadPerMeter,
  };

  const per1m = buildBreakdown("1 Meter", 1, perMeterRates);
  const per100m = buildBreakdown("100 Meters (1 Coil)", 100, perMeterRates);
  const perBundle = buildBreakdown(`${bundleMeters}m Bundle`, bundleMeters, perMeterRates);
  const per1000m = buildBreakdown("1000 Meters (1 km)", 1000, perMeterRates);

  const customLen = Math.max(0.1, input.customLengthMeters || 1);
  const pcs = Math.max(1, Math.round(input.pieceCount || 1));
  const totalCustomMeters = customLen * pcs;
  const customLabel =
    pcs > 1 ? `${customLen}m × ${pcs} pcs (${totalCustomMeters.toFixed(1)}m)` : `${customLen} Meters`;
  const customBatch = buildBreakdown(customLabel, totalCustomMeters, perMeterRates);

  const safeTotal = per1m.totalCost > 0 ? per1m.totalCost : 1;
  const hasCca = Boolean(input.isMixMode && (powerStats.usesCca || dataStats.usesCca));

  return {
    microns: Math.round(wireDiameterMm * 1000),
    nearestSwg: findNearestSwg(wireDiameterMm),
    totalCores: powerCores + dataCores,
    powerTotalStrands: powerStats.strandsPerCore,
    dataTotalStrands: dataStats.strandsPerCore,
    totalStrands: powerCores * powerStats.strandsPerCore + dataCores * dataStats.strandsPerCore,
    hasCca,
    singleStrandAreaMm2,
    powerCoreCopperAreaMm2,
    dataCoreCopperAreaMm2,
    totalCopperAreaMm2,
    innerInsulationAreaMm2,
    outerJacketAreaMm2,
    powerBundleDiaMm,
    dataBundleDiaMm,
    minPackedCoresDiaMm,
    approxJacketWallMm,
    warnings,
    isSingleLayerInsulation,
    isBundleWeightOverridden,
    theoreticalBundleWeightKg,
    actualOrFormulaBundleWeightKg: isBundleWeightOverridden && input.actualBundleWeightKg
      ? input.actualBundleWeightKg
      : theoreticalBundleWeightKg,
    outerWeightDiffKg,
    effectiveOverheadPerMeter,
    copperCostSharePct: (per1m.copperCost / safeTotal) * 100,
    ccaCostSharePct: (per1m.ccaCost / safeTotal) * 100,
    innerCostSharePct: (per1m.innerDanaCost / safeTotal) * 100,
    outerCostSharePct: (per1m.outerDanaCost / safeTotal) * 100,
    overheadCostSharePct: (per1m.overheadCost / safeTotal) * 100,
    per1m,
    per100m,
    perBundle,
    per1000m,
    customBatch,
  };
}

export function formatWeight(grams: number): string {
  if (grams >= 1000) {
    return `${(grams / 1000).toFixed(3)} kg`;
  }
  return `${grams.toFixed(2)} g`;
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
