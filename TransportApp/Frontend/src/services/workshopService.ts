import api from '../lib/api';
import type { ServiceRequest, ServiceExecution } from '../types/workshop';

export const workshopService = {
  getRequests: async (): Promise<ServiceRequest[]> => {
    const response = await api.get<ServiceRequest[]>('/servicerequests');
    return response.data;
  },

  getRequestById: async (id: number): Promise<ServiceRequest> => {
    const response = await api.get<ServiceRequest>(`/servicerequests/${id}`);
    return response.data;
  },

  createRequest: async (request: Partial<ServiceRequest>): Promise<ServiceRequest> => {
    const response = await api.post<ServiceRequest>('/servicerequests', request);
    return response.data;
  },

  deleteRequest: async (id: number): Promise<void> => {
    await api.post(`/servicerequests/${id}/delete`);
  },

    updateActivities: async (id: number, activities: string[]) => {
    const response = await api.put('/ServiceRequests/' + id + '/Activities', { activities });
    return response.data;
  },
  assignMechanic: async (id: number, mechanicId: number): Promise<void> => {
    await api.put(`/servicerequests/${id}/AssignMechanic`, { mechanicId });
  },

  addLog: async (id: number, note: string): Promise<void> => {
    await api.post(`/servicerequests/${id}/Logs`, { note });
  },

  updateLog: async (requestId: number, logId: number, note: string): Promise<void> => {
    await api.put(`/servicerequests/${requestId}/Logs/${logId}`, { note });
  },

  deleteLog: async (requestId: number, logId: number): Promise<void> => {
    await api.delete(`/servicerequests/${requestId}/Logs/${logId}`);
  },

  addRequisition: async (id: number, partNameOrDescription: string, quantity: number, observations?: string): Promise<void> => {
    await api.post(`/servicerequests/${id}/Requisitions`, { partNameOrDescription, quantity, observations });
  },

  addUsedPart: async (id: number, sparePartId: number, quantity: number, unitOfMeasureId?: number | null): Promise<void> => {
    await api.post(`/servicerequests/${id}/UsedParts`, {
      sparePartId,
      quantity,
      unitOfMeasureId: unitOfMeasureId || null
    });
  },

  removeUsedPart: async (requestId: number, usedPartId: number): Promise<void> => {
    await api.delete(`/servicerequests/${requestId}/UsedParts/${usedPartId}`);
  },

  deleteRequisition: async (id: number): Promise<void> => {
    await api.delete(`/purchaserequisitions/${id}`);
  },

  executeService: async (id: number, execution: Partial<ServiceExecution>): Promise<void> => {
    await api.post(`/servicerequests/${id}/Execute`, execution);
  },

  reopenService: async (id: number): Promise<void> => {
    await api.post(`/servicerequests/${id}/reopen`);
  }
};



