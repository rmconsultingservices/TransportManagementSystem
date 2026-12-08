import api from '../lib/api';
import type { PurchaseRequisition, Supplier, Quotation, PurchaseOrder, PurchaseInvoice, ExpensesSheetResponse } from '../types';

export const purchasingService = {
  // Suppliers
  getSuppliers: async (): Promise<Supplier[]> => {
    const response = await api.get<Supplier[]>('/suppliers');
    return response.data;
  },
  createSupplier: async (supplier: Partial<Supplier>): Promise<Supplier> => {
    const response = await api.post<Supplier>('/suppliers', supplier);
    return response.data;
  },
  updateSupplier: async (id: number, supplier: Supplier): Promise<void> => {
    await api.put(`/suppliers/${id}`, supplier);
  },
  deleteSupplier: async (id: number): Promise<void> => {
    await api.delete(`/suppliers/${id}`);
  },

  // Requisitions & Quotations
  getRequisitions: async (): Promise<PurchaseRequisition[]> => {
    const response = await api.get<PurchaseRequisition[]>('/purchaserequisitions');
    return response.data;
  },
  createStockRequisitionsBatch: async (payload: {
    mechanicId?: number | null;
    generalNotes?: string;
    items: Array<{
      sparePartId?: number | null;
      partNameOrDescription: string;
      quantity: number;
      unitOfMeasureId?: number | null;
      observations?: string;
    }>;
  }): Promise<PurchaseRequisition[]> => {
    const response = await api.post<PurchaseRequisition[]>('/purchaserequisitions/StockBatch', payload);
    return response.data;
  },
  addQuotation: async (requisitionId: number, quotation: Partial<Quotation>): Promise<Quotation> => {
    const response = await api.post<Quotation>(`/purchaserequisitions/${requisitionId}/Quotes`, quotation);
    return response.data;
  },
  deleteRequisition: async (id: number): Promise<void> => {
    await api.delete(`/purchaserequisitions/${id}`);
  },

  selectQuotation: async (requisitionId: number, quotationId: number): Promise<void> => {
    await api.put(`/purchaserequisitions/${requisitionId}/SelectQuote/${quotationId}`);
  },

  // Purchase Orders
  cancelPurchaseOrder: async (id: number): Promise<void> => {
    await api.post(`/purchaseorders/${id}/cancel`);
  },

  getPurchaseOrders: async (): Promise<PurchaseOrder[]> => {
    const response = await api.get<PurchaseOrder[]>('/purchaseorders');
    return response.data;
  },
  generateFromRequisitions: async (supplierId: number, requisitionIds: number[]): Promise<PurchaseOrder> => {
    const response = await api.post<PurchaseOrder>('/purchaseorders/GenerateFromRequisitions', { supplierId, requisitionIds });
    return response.data;
  },
  updatePurchaseOrderStatus: async (id: number, status: string): Promise<PurchaseOrder> => {
    const response = await api.put<PurchaseOrder>(`/purchaseorders/${id}/status`, JSON.stringify(status), {
      headers: { 'Content-Type': 'application/json' }
    });
    return response.data;
  },

  // Invoices (Receiving)
  getPurchaseInvoices: async (): Promise<PurchaseInvoice[]> => {
    const response = await api.get<PurchaseInvoice[]>('/purchaseinvoices');
    return response.data;
  },
  createPurchaseInvoice: async (invoice: Partial<PurchaseInvoice>): Promise<PurchaseInvoice> => {
    const response = await api.post<PurchaseInvoice>('/purchaseinvoices', invoice);
    return response.data;
  },
  updatePurchaseInvoice: async (id: number, invoice: PurchaseInvoice): Promise<void> => {
    await api.put(`/purchaseinvoices/${id}`, invoice);
  },
  cancelPurchaseInvoice: async (id: number): Promise<void> => {
    await api.post(`/purchaseinvoices/${id}/cancel`);
  },
  reactivatePurchaseInvoice: async (id: number): Promise<void> => {
    await api.post(`/purchaseinvoices/${id}/reactivate`);
  },
  uploadInvoiceAttachment: async (id: number, file: File): Promise<{ attachmentUrl: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post<{ attachmentUrl: string }>(`/purchaseinvoices/${id}/attachment`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
  },

  // Payments / CXP
  recordPayment: async (
    invoiceId: number, 
    paymentData: { paymentDate: string; paymentMethod: string; paymentReference?: string; amountPaid: number }
  ): Promise<PurchaseInvoice> => {
    const response = await api.post<PurchaseInvoice>(`/purchaseinvoices/${invoiceId}/record-payment`, paymentData);
    return response.data;
  },

  // Get Expenses Sheet Data (Structured for modal & viewer)
  getExpensesSheet: async (startDate?: string, endDate?: string): Promise<ExpensesSheetResponse> => {
    const params: Record<string, string> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    const response = await api.get<ExpensesSheetResponse>('/purchaseinvoices/expenses-sheet', { params });
    return response.data;
  },

  // Export Expenses Sheet (Client exact Excel)
  exportExpensesExcel: async (startDate?: string, endDate?: string): Promise<Blob> => {
    const params: Record<string, string> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    const response = await api.get('/purchaseinvoices/export-expenses-sheet', {
      params,
      responseType: 'blob'
    });
    return response.data;
  }
};
