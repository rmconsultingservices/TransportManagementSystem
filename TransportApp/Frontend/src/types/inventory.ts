export interface SparePartUnit {
  id?: number;
  sparePartId?: number;
  unitOfMeasureId: number;
  unitOfMeasure?: UnitOfMeasure;
  isPrimary: boolean;
  equivalence: number;
  isInverse: boolean;
}
export interface SparePartCategory {
  id: number;
  name: string;
  description: string;
  isActive: boolean;
  sparePartUnits?: SparePartUnit[];
}

export interface UnitOfMeasure {
  id: number;
  name: string;
  abbreviation: string;
  isActive: boolean;
  sparePartUnits?: SparePartUnit[];
}

export interface SparePart {
  id: number;
  itemType?: string;
  code: string;
  name: string;
  brand?: string;
  model?: string;
  presentation?: string;
  categoryId?: number;
  category?: SparePartCategory;
  estimatedLifeSpanKm?: number;
  estimatedLifeSpanMonths?: number;
  stockQuantity: number;
  unitCost: number;
  unitOfMeasureId?: number;
  unitOfMeasure?: UnitOfMeasure;
  warehouseId?: number;
  warehouse?: { id: number; name: string };
  locationId?: number;
  location?: { id: number; name: string };
  imageUrl?: string;
  registrationDate?: string;
  isActive: boolean;
  sparePartUnits?: SparePartUnit[];
}

export interface InventoryAdjustmentDetail {
  id?: number;
  sparePartId: number;
  sparePart?: SparePart;
  type: 'ENTRADA' | 'SALIDA';
  quantity: number;
  unitCost: number;
  totalCost: number;
}

export interface InventoryAdjustment {
  id?: number;
  date: string;
  remarks: string;
  createdBy?: string;
  details: InventoryAdjustmentDetail[];
}

export interface PhysicalInventoryDetail {
  id?: number;
  physicalInventoryId?: number;
  sparePartId: number;
  sparePart?: SparePart;
  theoreticalStock: number;
  realStock?: number | null;
    unitOfMeasureId?: number | null;
  unitCost: number;
}

export interface PhysicalInventory {
  id?: number;
  number: string;
  description: string;
  warehouseId: number;
  warehouse?: { id: number; name: string };
  locationId?: number;
  location?: { id: number; name: string };
  dateStarted: string;
  dateProcessed?: string;
  status: 'INITIATED' | 'PROCESSED' | 'CANCELLED';
  details: PhysicalInventoryDetail[];
}



export function formatSparePartName(part?: { name?: string | null; brand?: string | null; model?: string | null } | null): string {
  if (!part) return '';
  const name = (part.name || '').trim();
  const brand = (part.brand || '').trim();
  const model = (part.model || '').trim();

  const tokens: string[] = [];
  if (name) tokens.push(name);
  if (brand && !name.toLowerCase().includes(brand.toLowerCase())) {
    tokens.push(brand);
  }
  if (model && !name.toLowerCase().includes(model.toLowerCase())) {
    tokens.push(model);
  }
  return tokens.join(' ');
}

export function formatSpanishNumber(value: number | string | null | undefined, maxDecimals = 4): string {
  const num = Number(value ?? 0);
  if (isNaN(num)) return '0';
  const rounded = Number(num.toFixed(maxDecimals));
  return rounded.toLocaleString('es-ES', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals
  });
}

export interface SparePartStockDisplay {
  primaryQtyFormatted: string;
  primaryUnit: string;
  primaryText: string;
  secondaryItems: Array<{ qtyFormatted: string; unit: string; text: string }>;
  fullText: string;
}

export function formatSparePartStock(part?: Partial<SparePart> | null): SparePartStockDisplay {
  const baseQty = Number(part?.stockQuantity ?? 0);
  const primaryUnit = (part?.unitOfMeasure?.abbreviation || '').trim();
  const primaryQtyFormatted = formatSpanishNumber(baseQty);
  const primaryText = primaryUnit ? `${primaryQtyFormatted} ${primaryUnit}` : primaryQtyFormatted;

  const secondaryItems: Array<{ qtyFormatted: string; unit: string; text: string }> = [];
  const baseUomId = part?.unitOfMeasureId || part?.unitOfMeasure?.id;

  if (part?.sparePartUnits && part.sparePartUnits.length > 0) {
    part.sparePartUnits.forEach(su => {
      const uId = su.unitOfMeasure?.id || su.unitOfMeasureId;
      if (!uId || (baseUomId && uId === baseUomId)) return;
      const altUnit = (su.unitOfMeasure?.abbreviation || '').trim();
      if (!altUnit) return;
      const eq = Number(su.equivalence) || 1;
      const multiplierToBase = su.isInverse ? (1 / (eq === 0 ? 1 : eq)) : eq;
      if (multiplierToBase <= 0) return;
      const altQty = baseQty / multiplierToBase;
      const qtyFormatted = formatSpanishNumber(altQty);
      secondaryItems.push({
        qtyFormatted,
        unit: altUnit,
        text: `${qtyFormatted} ${altUnit}`
      });
    });
  }

  const secondarySummary = secondaryItems.map(s => s.text).join(' • ');
  const fullText = secondarySummary ? `${primaryText} (${secondarySummary})` : primaryText;

  return {
    primaryQtyFormatted,
    primaryUnit,
    primaryText,
    secondaryItems,
    fullText
  };
}
