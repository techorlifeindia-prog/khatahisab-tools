// [TL-DATACABLE-F-LIB: Ready Data Cable Assembly Costing Math]

export type CableSourceMode = "roll" | "auto_wire";

export interface SavedReadyCablePreset {
  id: string;
  customerName: string;
  customerMobile?: string;
  cableTitle: string;
  wireSpec?: string;
  color?: string;
  mouldImage?: string;
  mouldNote?: string;
  quotedPrice: number;
  costPrice: number;
  specSummary: string;
  input: DataCableAssemblyInput;
  updatedAt: string;
}

export type ProductionOrderStatus = "pending" | "in_progress" | "completed";

export interface ProductionOrder {
  id: string;
  customerName: string;
  cableTitle: string;
  wireSpec: string;
  color: string;
  cuttingLengthMm: number;
  rollLengthMeters: number;
  sideALabel: string;
  sideBLabel: string;
  mouldImage?: string;
  mouldNote?: string;
  qtyPcs: number;
  readyPcs: number;
  stageProgress?: Record<string, number>;
  stageRejects?: Record<string, number>;
  dueDate: string;
  note?: string;
  status: ProductionOrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ConnectorPreset {
  id: string;
  label: string;
  defaultRate: number;
}

export const SIDE_A_PRESETS: ConnectorPreset[] = [
  { id: "usb_a_2", label: "USB-A 2.0", defaultRate: 1.8 },
  { id: "usb_a_fast", label: "USB-A Fast / QC", defaultRate: 2.8 },
  { id: "type_c_a", label: "Type-C (C-to-C)", defaultRate: 4.5 },
];

export const SIDE_B_PRESETS: ConnectorPreset[] = [
  { id: "type_c_16", label: "Type-C (16 Pin)", defaultRate: 4.2 },
  { id: "type_c_24", label: "Type-C (24 Pin PD)", defaultRate: 6.5 },
  { id: "micro_v8", label: "Micro USB (V8)", defaultRate: 1.9 },
  { id: "lightning", label: "Lightning (iOS)", defaultRate: 6.5 },
];

export interface DataCableAssemblyInput {
  cableSourceMode: CableSourceMode;
  wireSpec?: string;
  outerOd?: string;
  color?: string;
  rollPriceInr: number;
  rollLengthMeters: number;
  cuttingLengthMm: number;
  strippingMm: number;
  sideAPresetId: string;
  sideALabel?: string;
  sideACost: number;
  sideBPresetId: string;
  sideBLabel?: string;
  sideBCost: number;
  solderingCost: number;
  innerMouldGrams: number;
  innerDanaRatePerKg: number;
  innerMouldLabour: number;
  outerMouldGrams: number;
  outerDanaRatePerKg: number;
  outerMouldLabour: number;
  testingCost: number;
  bandingCost: number;
  packingCost: number;
  directMouldPackTotal?: number | null;
  rejectionPct: number;
  profitMarginMode?: "percent" | "per_piece";
  profitMarginPct: number;
  gstPct?: number;
}

export const DEFAULT_DATA_CABLE_INPUT: DataCableAssemblyInput = {
  cableSourceMode: "roll",
  wireSpec: "30/10/42",
  outerOd: "4mm",
  color: "Red",
  rollPriceInr: 1400,
  rollLengthMeters: 200,
  cuttingLengthMm: 915,
  strippingMm: 16,
  sideAPresetId: "usb_a_fast",
  sideACost: 2.8,
  sideBPresetId: "type_c_16",
  sideBCost: 4.2,
  solderingCost: 0.35,
  innerMouldGrams: 1.25,
  innerDanaRatePerKg: 155,
  innerMouldLabour: 0.23,
  outerMouldGrams: 1.75,
  outerDanaRatePerKg: 200,
  outerMouldLabour: 0.23,
  testingCost: 0.05,
  bandingCost: 0.06,
  packingCost: 0,
  directMouldPackTotal: null,
  rejectionPct: 0,
  profitMarginMode: "per_piece",
  profitMarginPct: 3,
  gstPct: 18,
};

export interface DataCableAssemblyResult {
  cableRatePerMeter: number;
  totalMmPerPiece: number;
  netFinishedMm: number;
  effectiveMetersPerPiece: number;
  piecesPerBundle: number;
  bundleLengthMeters: number;
  wireCost: number;
  connectorsCost: number;
  solderingCost: number;
  innerMouldMaterialCost: number;
  innerMouldTotalCost: number;
  outerMouldMaterialCost: number;
  outerMouldTotalCost: number;
  mouldingTotalCost: number;
  testingCost: number;
  bandingPackingCost: number;
  autoMouldPackTotal: number;
  effectiveMouldPackTotal: number;
  isDirectMouldPack: boolean;
  subtotalCost: number;
  rejectionCost: number;
  totalCostPerPiece: number;
  cost100Pcs: number;
  sellingPricePerPiece: number;
  profitPerPiece: number;
  gstPct: number;
  gstAmountPerPiece: number;
  priceWithGstPerPiece: number;
  wireSharePct: number;
  connectorsSharePct: number;
  mouldSolderSharePct: number;
  packTestSharePct: number;
}

export function calculateDataCableAssembly(
  input: DataCableAssemblyInput,
  autoWireRatePerMeter: number,
  autoBundleLengthMeters = 200
): DataCableAssemblyResult {
  const safeRollLen = input.rollLengthMeters > 0 ? input.rollLengthMeters : 1;
  const rollRatePerMeter = Math.max(0, input.rollPriceInr) / safeRollLen;
  const cableRatePerMeter =
    input.cableSourceMode === "auto_wire"
      ? Math.max(0, autoWireRatePerMeter)
      : rollRatePerMeter;
  const bundleLengthMeters =
    input.cableSourceMode === "auto_wire"
      ? Math.max(1, autoBundleLengthMeters)
      : safeRollLen;

  const strippingMm = Math.max(0, input.strippingMm ?? 16);
  const totalMmPerPiece = Math.max(1, Math.max(0, input.cuttingLengthMm));
  const netFinishedMm = Math.max(0, totalMmPerPiece - strippingMm);
  const effectiveMetersPerPiece = totalMmPerPiece / 1000;
  const piecesPerBundle = Math.floor((bundleLengthMeters * 1000) / totalMmPerPiece);
  const wireCost = effectiveMetersPerPiece * cableRatePerMeter;

  const connectorsCost = Math.max(0, input.sideACost) + Math.max(0, input.sideBCost);
  const solderingCost = Math.max(0, input.solderingCost);

  const innerMouldMaterialCost =
    (Math.max(0, input.innerMouldGrams) / 1000) * Math.max(0, input.innerDanaRatePerKg);
  const innerMouldTotalCost = innerMouldMaterialCost + Math.max(0, input.innerMouldLabour);

  const outerMouldMaterialCost =
    (Math.max(0, input.outerMouldGrams) / 1000) * Math.max(0, input.outerDanaRatePerKg);
  const outerMouldTotalCost = outerMouldMaterialCost + Math.max(0, input.outerMouldLabour);

  const mouldingTotalCost = innerMouldTotalCost + outerMouldTotalCost;
  const testingCost = Math.max(0, input.testingCost);
  const bandingPackingCost = Math.max(0, input.bandingCost) + Math.max(0, input.packingCost);
  const autoMouldPackTotal = solderingCost + testingCost + mouldingTotalCost + bandingPackingCost;
  const isDirectMouldPack =
    typeof input.directMouldPackTotal === "number" &&
    Number.isFinite(input.directMouldPackTotal) &&
    input.directMouldPackTotal >= 0;
  const effectiveMouldPackTotal = isDirectMouldPack
    ? Math.max(0, input.directMouldPackTotal as number)
    : autoMouldPackTotal;

  const subtotalCost =
    wireCost +
    connectorsCost +
    effectiveMouldPackTotal;

  const rejectionCost = subtotalCost * (Math.max(0, input.rejectionPct) / 100);
  const totalCostPerPiece = subtotalCost + rejectionCost;
  const cost100Pcs = totalCostPerPiece * 100;

  const marginVal = Math.max(0, input.profitMarginPct);
  const sellingPricePerPiece =
    input.profitMarginMode === "per_piece"
      ? totalCostPerPiece + marginVal
      : totalCostPerPiece * (1 + marginVal / 100);
  const profitPerPiece = sellingPricePerPiece - totalCostPerPiece;
  const gstPct =
    typeof input.gstPct === "number" && Number.isFinite(input.gstPct) && input.gstPct >= 0
      ? input.gstPct
      : 18;
  const gstAmountPerPiece = sellingPricePerPiece * (gstPct / 100);
  const priceWithGstPerPiece = sellingPricePerPiece + gstAmountPerPiece;

  const denom = totalCostPerPiece > 0 ? totalCostPerPiece : 1;
  const wireSharePct = (wireCost / denom) * 100;
  const connectorsSharePct = (connectorsCost / denom) * 100;
  const mouldSolderSharePct =
    ((isDirectMouldPack ? effectiveMouldPackTotal : mouldingTotalCost + solderingCost) / denom) * 100;
  const packTestSharePct = Math.max(0, 100 - wireSharePct - connectorsSharePct - mouldSolderSharePct);

  return {
    cableRatePerMeter,
    totalMmPerPiece,
    netFinishedMm,
    effectiveMetersPerPiece,
    piecesPerBundle,
    bundleLengthMeters,
    wireCost,
    connectorsCost,
    solderingCost,
    innerMouldMaterialCost,
    innerMouldTotalCost,
    outerMouldMaterialCost,
    outerMouldTotalCost,
    mouldingTotalCost,
    testingCost,
    bandingPackingCost,
    autoMouldPackTotal,
    effectiveMouldPackTotal,
    isDirectMouldPack,
    subtotalCost,
    rejectionCost,
    totalCostPerPiece,
    cost100Pcs,
    sellingPricePerPiece,
    profitPerPiece,
    gstPct,
    gstAmountPerPiece,
    priceWithGstPerPiece,
    wireSharePct,
    connectorsSharePct,
    mouldSolderSharePct,
    packTestSharePct,
  };
}
