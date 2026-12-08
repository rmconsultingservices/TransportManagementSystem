import type { ServiceRequest } from './workshop';
import type { Quotation } from './purchasing';
import type { Mechanic } from './staff';
import type { SparePart, UnitOfMeasure } from './inventory';

export interface ServiceLog {
  id: number;
  serviceRequestId: number;
  createdAt: string;
  note: string;
  createdBy?: string;
}

export interface PurchaseRequisition {
  id: number;
  serviceRequestId?: number | null;
  serviceRequest?: ServiceRequest;
  mechanicId?: number | null;
  mechanic?: Mechanic;
  sparePartId?: number | null;
  sparePart?: SparePart;
  unitOfMeasureId?: number | null;
  unitOfMeasure?: UnitOfMeasure;
  dateRequested: string;
  partNameOrDescription: string;
  quantity: number;
  observations?: string;
  status: string; // 'Pendiente', 'Cotizando', 'Aprobada', 'Comprada', 'Rechazada'
  quotations?: Quotation[];
}