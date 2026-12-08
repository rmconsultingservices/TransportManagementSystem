import { ReportPreviewModal } from '../components/ReportPreviewModal';
﻿import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { workshopService } from '../services/workshopService';
import { inventoryService } from '../services/inventoryService';
import { ArrowLeft, Loader2, CheckCircle2, Clock, AlertCircle, ShoppingCart, Text, Box, Plus, Minus, X , Trash2, Wrench, Printer, RotateCcw, Pencil, Check } from 'lucide-react';
import type { ServiceRequest, SparePart } from '../types';
import { formatSparePartName, formatSpanishNumber } from '../types';
import SparePartSelector from '../components/SparePartSelector';

export default function ServiceExecutionDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [request, setRequest] = useState<ServiceRequest | null>(null);
  const [loading, setLoading] = useState(true);

  // Note State
  const [newNote, setNewNote] = useState('');
  const [editingLogId, setEditingLogId] = useState<number | null>(null);
  const [editingLogNote, setEditingLogNote] = useState('');
  const [savingLogEdit, setSavingLogEdit] = useState(false);
  // Requisition State
  const [showReqForm, setShowReqForm] = useState(false);
  const [reqDesc, setReqDesc] = useState('');
  const [reqQty, setReqQty] = useState(1);
  const [reqObs, setReqObs] = useState('');
  // Stock Consumption State
  const [spareParts, setSpareParts] = useState<SparePart[]>([]);
  const [selectedPartId, setSelectedPartId] = useState<number | ''>('');
  const [stockQtyInput, setStockQtyInput] = useState<string>('1');
  const [selectedUnitId, setSelectedUnitId] = useState<number | ''>('');
  const [showStockForm, setShowStockForm] = useState(false);

  // Cierre de ticket y modal de reporte
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closeMileage, setCloseMileage] = useState<number | ''>('');
  const [closeObservations, setCloseObservations] = useState('');
  const [submittingClose, setSubmittingClose] = useState(false);
  const [submittingReopen, setSubmittingReopen] = useState(false);

  const handleReopenService = async () => {
    if (!request) return;
    if (!confirm(`¿Estás seguro de reabrir el Ticket #${request.id.toString().padStart(4, '0')}?\n\nEl estatus cambiará a 'En Revisión' y se habilitará nuevamente la edición de repuestos, requisiciones y bitácora.`)) return;

    try {
      setSubmittingReopen(true);
      await workshopService.reopenService(request.id);
      await fetchData();
    } catch (error: any) {
      console.error('Error reopening service:', error);
      alert(error.response?.data?.message || 'Error al reabrir el servicio.');
    } finally {
      setSubmittingReopen(false);
    }
  };
  const [previewModal, setPreviewModal] = useState<{
    isOpen: boolean;
    title: string;
    subtitle?: string;
    src: string;
    footerText?: string;
  }>({
    isOpen: false,
    title: '',
    subtitle: '',
    src: '',
    footerText: ''
  });

  const fetchData = async () => {
    try {
      if (!id) return;
      setLoading(true);
      const [data, parts] = await Promise.all([
        workshopService.getRequestById(Number(id)),
        inventoryService.getSpareParts()
      ]);
      setRequest(data);
      setSpareParts(parts);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim() || !request) return;
    try {
      await workshopService.addLog(request.id, newNote);
      setNewNote('');
      fetchData();
    } catch (error) {
      console.error('Error adding log:', error);
    }
  };

  const handleStartEditLog = (logId: number, currentNote: string) => {
    setEditingLogId(logId);
    setEditingLogNote(currentNote);
  };

  const handleCancelEditLog = () => {
    setEditingLogId(null);
    setEditingLogNote('');
  };

  const handleSaveEditLog = async (e: React.FormEvent, logId: number) => {
    e.preventDefault();
    if (!request || !editingLogNote.trim()) return;
    try {
      setSavingLogEdit(true);
      await workshopService.updateLog(request.id, logId, editingLogNote.trim());
      setEditingLogId(null);
      setEditingLogNote('');
      await fetchData();
    } catch (error: any) {
      console.error('Error updating log:', error);
      alert(error?.response?.data?.message || 'Error al actualizar la anotación.');
    } finally {
      setSavingLogEdit(false);
    }
  };

  const handleDeleteLog = async (logId: number) => {
    if (!request) return;
    if (!confirm('¿Está seguro de eliminar esta anotación de la bitácora?')) return;
    try {
      await workshopService.deleteLog(request.id, logId);
      if (editingLogId === logId) {
        setEditingLogId(null);
        setEditingLogNote('');
      }
      await fetchData();
    } catch (error: any) {
      console.error('Error deleting log:', error);
      alert(error?.response?.data?.message || 'Error al eliminar la anotación.');
    }
  };

  const handleAddRequisition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqDesc.trim() || !request) return;
    try {
      await workshopService.addRequisition(request.id, reqDesc, reqQty, reqObs.trim() || undefined);
      setShowReqForm(false);
      setReqDesc('');
      setReqQty(1);
      setReqObs('');
      fetchData();
    } catch (error) {
      console.error('Error adding req:', error);
    }
  };


    const handleDeleteRequisition = async (reqId: number, partDesc?: string) => {
    const itemLabel = partDesc ? `"${partDesc}"` : 'esta requisición';
    if (!confirm(`¿Estás seguro de que deseas eliminar la requisición de ${itemLabel}?`)) return;
    try {
      await workshopService.deleteRequisition(reqId);
      fetchData();
    } catch (error: any) {
      alert(error.response?.data?.message || error.response?.data || 'Error al eliminar la requisición.');
      console.error('Error deleting req:', error);
    }
  };

  const handleSelectStockPart = (partId: number) => {
    setSelectedPartId(partId);
    const part = spareParts.find(p => p.id === Number(partId));
    const baseUomId = part?.unitOfMeasureId || part?.unitOfMeasure?.id || '';
    setSelectedUnitId(baseUomId);
  };

  const handleAdjustStockQty = (delta: number) => {
    const current = parseFloat(String(stockQtyInput).replace(',', '.'));
    const safeCurrent = isNaN(current) ? 0 : current;
    let next: number;
    if (delta < 0) {
      if (safeCurrent > 1) {
        next = Number((safeCurrent - 1).toFixed(4));
      } else if (safeCurrent > 0.5) {
        next = 0.5;
      } else {
        next = Math.max(0.1, Number((safeCurrent - 0.1).toFixed(4)));
      }
    } else {
      next = Number((safeCurrent + 1).toFixed(4));
    }
    setStockQtyInput(String(next));
  };

  const handleConsumeStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPartId || !request) return;
    const parsedQty = parseFloat(String(stockQtyInput).replace(',', '.'));
    if (isNaN(parsedQty) || parsedQty <= 0) {
      alert('Ingrese una cantidad válida mayor a cero.');
      return;
    }
    try {
      await workshopService.addUsedPart(
        request.id,
        Number(selectedPartId),
        parsedQty,
        selectedUnitId !== '' ? Number(selectedUnitId) : null
      );
      setShowStockForm(false);
      setSelectedPartId('');
      setSelectedUnitId('');
      setStockQtyInput('1');
      fetchData();
    } catch (error: any) {
      const msg = error?.response?.data?.message || (typeof error?.response?.data === 'string' ? error.response.data : null) || 'Error: Probablemente no hay stock suficiente.';
      alert(msg);
      console.error('Error consuming stock:', error);
    }
  };

  const handleRemoveUsedPart = async (usedPartId: number) => {
    if (!request) return;
    if (!confirm('¿Desea retirar este ítem del ticket? Si era un repuesto de almacén, se reintegrará al stock.')) return;
    try {
      await workshopService.removeUsedPart(request.id, usedPartId);
      fetchData();
    } catch (error) {
      console.error('Error removing used item:', error);
      alert('Error al retirar el ítem.');
    }
  };

  const handleOpenCloseModal = () => {
    if (!request) return;
    const currentKm = request.vehicle?.currentMileage || request.trailer?.currentMileage || '';
    setCloseMileage(currentKm);
    setCloseObservations(request.execution?.finalObservations || '');
    setShowCloseModal(true);
  };

  const handleConfirmClose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!request) return;

    try {
      setSubmittingClose(true);
      const mileage = closeMileage !== '' ? Number(closeMileage) : undefined;
      await workshopService.executeService(request.id, {
        finalObservations: closeObservations.trim() || undefined,
        mileageAtService: mileage && !isNaN(mileage) ? mileage : undefined
      });
      setShowCloseModal(false);
      await fetchData();
      setPreviewModal({
        isOpen: true,
        title: 'Reporte Oficial de Cierre de Servicio',
        subtitle: `Ticket #${request.id.toString().padStart(4, '0')} • ${request.vehicle?.licensePlate || request.trailer?.licensePlate || 'Sin Placa'} • Estatus: Completado`,
        src: `/print-closure/${request.id}`,
        footerText: 'El servicio ha sido concluido exitosamente y el odómetro de la unidad fue actualizado.'
      });
    } catch (error: any) {
      console.error('Error closing ticket:', error);
      const serverMsg = error.response?.data?.message || error.response?.data?.title || error.message;
      alert(`Error al cerrar el ticket${serverMsg ? `: ${serverMsg}` : '.'}`);
    } finally {
      setSubmittingClose(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-full p-12 text-gray-500">
        <Loader2 className="animate-spin mr-2" size={32} />
        Cargando expediente del servicio...
      </div>
    );
  }

  if (!request) {
    return <div className="p-12 text-center text-red-500">No se encontró la solicitud.</div>;
  }

  const allUsedItems = request.execution?.usedSpareParts || [];
  const physicalParts = allUsedItems.filter(p => p.itemType !== 'S' && p.sparePart?.itemType !== 'Servicio');
  const externalServices = allUsedItems.filter(p => p.itemType === 'S' || p.sparePart?.itemType === 'Servicio');


  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl 2xl:max-w-screen-2xl mx-auto space-y-6">
      <button 
        onClick={() => navigate('/workshop')}
        className="text-gray-500 hover:text-gray-900 dark:hover:text-white flex items-center gap-2 mb-4 transition-colors font-medium"
      >
        <ArrowLeft size={20} />
        Volver a la cola del taller
      </button>

      {/* Header Info */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3">
            Ticket #{request.id.toString().padStart(4, '0')}
            {request.status === 'Completado' ? (
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-800 border border-green-200"><CheckCircle2 size={14}/> Completado</span>
            ) : (
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200"><Clock size={14}/> En Proceso</span>
            )}
            {request.repairType === 'Auxilio Vial' ? (
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500 text-white shadow-xs">
                🚨 Auxilio Vial
              </span>
            ) : request.repairType === 'Correctiva' ? (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300">
                Correctiva
              </span>
            ) : request.repairType === 'Preventiva / Correctiva' ? (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200 dark:bg-purple-950/60 dark:text-purple-300">
                Ambas
              </span>
            ) : (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-900/60 dark:text-blue-300">
                Preventiva
              </span>
            )}
          </h1>
          <div className="text-gray-500 mt-2 flex gap-4 text-sm">
            <span>📅 {new Date(request.dateRequested).toLocaleDateString()}</span>
            <span>🚛 {request.vehicle?.licensePlate || request.trailer?.licensePlate || 'N/A'} ({request.vehicle?.brand || request.trailer?.type || ''})</span>
            <span><Wrench size={16} className="inline mr-1.5 text-gray-400" /> Mecánico: {request.mechanic?.name || 'Varios'}</span>
          </div>
          {request.roadsideLocation && (
            <div className="mt-3 text-xs bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 p-2.5 rounded-lg flex items-center gap-2">
              <span className="font-bold uppercase tracking-wider text-[10px] bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-100 px-2 py-0.5 rounded">
                📍 Ubicación Vial:
              </span>
              <span className="font-semibold">{request.roadsideLocation}</span>
            </div>
          )}
        </div>
        
        {request.status !== 'Completado' ? (
            <button 
              onClick={handleOpenCloseModal}
              className="bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-lg flex items-center gap-2 font-medium transition-colors shadow-sm cursor-pointer"
            >
              <CheckCircle2 size={18} />
              Concluir Servicio Definitivo
            </button>
                      ) : (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleReopenService}
                  disabled={submittingReopen}
                  className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2.5 rounded-lg flex items-center gap-2 font-medium transition-colors shadow-sm cursor-pointer disabled:opacity-50"
                  title="Reabrir este servicio para volver a editar repuestos y avance"
                >
                  <RotateCcw size={18} className={submittingReopen ? 'animate-spin' : ''} />
                  {submittingReopen ? 'Reabriendo...' : 'Reabrir Servicio'}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewModal({
                    isOpen: true,
                    title: 'Reporte Oficial de Cierre de Servicio',
                    subtitle: `Ticket #${request.id.toString().padStart(4, '0')} • ${request.vehicle?.licensePlate || request.trailer?.licensePlate || 'Sin Placa'} • Estatus: Completado`,
                    src: `/print-closure/${request.id}`,
                    footerText: 'El servicio ha sido concluido exitosamente y el odómetro de la unidad fue actualizado.'
                  })}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-lg flex items-center gap-2 font-medium transition-colors shadow-sm cursor-pointer"
                >
                  <Printer size={18} />
                  Ver Reporte de Cierre
                </button>
              </div>
            )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Progress & Requisitions */}
        <div className="lg:col-span-7 xl:col-span-7 space-y-6">
          
          {/* Progress Logs */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2 border-b border-gray-100 dark:border-gray-700 pb-3">
              <Text className="text-indigo-500" size={20}/>
              Bitácora de Progreso y Repuestos Utilizados
            </h2>
            
            {/* External Services Consumed List */}
            {externalServices.length > 0 && (
              <div className="mb-6">
                <h3 className="text-xs font-bold text-amber-800 dark:text-amber-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Wrench size={14} className="text-amber-600" />
                  Servicios y Trabajos Externos Facturados ({externalServices.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                   {externalServices.map(usp => {
                     const supplier = usp.purchaseInvoiceDetail?.purchaseInvoice?.supplier?.name;
                     const invNum = usp.purchaseInvoiceDetail?.purchaseInvoice?.invoiceNumber;
                     return (
                       <div key={usp.id} className="bg-amber-50/70 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-3 rounded-xl flex justify-between items-center animate-in fade-in zoom-in-95">
                          <div className="flex items-center gap-3">
                             <div className="bg-amber-500 text-white p-2 rounded-lg shadow-sm"><Wrench size={16}/></div>
                             <div>
                                <div className="text-sm font-bold text-amber-950 dark:text-amber-100 uppercase">{usp.description || usp.sparePart?.name || 'Servicio Externo'}</div>
                                <div className="text-xs text-amber-700 dark:text-amber-400 font-medium">
                                  {supplier ? `${supplier} (Fact. #${invNum})` : 'Servicio Facturado'}
                                </div>
                                <div className="text-xs font-bold text-amber-900 dark:text-amber-200 mt-0.5">
                                  ${(usp.unitCost || 0).toLocaleString(undefined, {minimumFractionDigits: 2})} c/u
                                </div>
                             </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="text-xl font-black text-amber-700 dark:text-amber-300">x{Number(usp.quantity)}</div>
                            {request.status !== 'Completado' && (
                              <button 
                                onClick={() => handleRemoveUsedPart(usp.id)}
                                className="text-gray-400 hover:text-red-500 p-1.5 hover:bg-white dark:hover:bg-gray-800 rounded-lg transition-all"
                                title="Retirar del ticket"
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                       </div>
                     );
                   })}
                </div>
              </div>
            )}

            {/* Physical Parts Consumed List */}
            {physicalParts.length > 0 && (
              <div className="mb-6">
                <h3 className="text-xs font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Box size={14} className="text-emerald-600" />
                  Repuestos Utilizados de Almacén ({physicalParts.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                   {physicalParts.map(usp => (
                     <div key={usp.id} className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800 p-3 rounded-xl flex justify-between items-center animate-in fade-in zoom-in-95">
                        <div className="flex items-center gap-3">
                           <div className="bg-emerald-500 text-white p-2 rounded-lg shadow-sm"><Box size={16}/></div>
                           <div>
                              <div className="text-sm font-bold text-emerald-900 dark:text-emerald-100 uppercase">{usp.sparePart?.code || '---'}</div>
                              <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">{usp.description || formatSparePartName(usp.sparePart)}</div>
                              <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 mt-0.5">
                                ${(usp.unitCost || 0).toLocaleString(undefined, {minimumFractionDigits: 2})} c/u
                              </div>
                           </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-right">
                            <div className="text-xl font-black text-emerald-600">
                              x{Number(usp.quantity)}
                              {(usp.unitOfMeasure?.abbreviation || usp.sparePart?.unitOfMeasure?.abbreviation) && (
                                <span className="ml-1 text-xs font-bold uppercase text-emerald-700 dark:text-emerald-300">
                                  {usp.unitOfMeasure?.abbreviation || usp.sparePart?.unitOfMeasure?.abbreviation}
                                </span>
                              )}
                            </div>
                          </div>
                          {request.status !== 'Completado' && (
                            <button 
                              onClick={() => handleRemoveUsedPart(usp.id)}
                              className="text-gray-400 hover:text-red-500 p-1.5 hover:bg-white dark:hover:bg-gray-800 rounded-lg transition-all"
                              title="Retirar y devolver a almacén"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                     </div>
                   ))}
                </div>
              </div>
            )}
            
            <div className="space-y-4 mb-6 relative before:absolute before:inset-0 before:-ml-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-gray-300 before:to-transparent">
              {(!request.logs || request.logs.length === 0) ? (
                <div className="text-gray-500 italic text-sm text-center py-4 relative z-10 bg-white dark:bg-gray-800">No hay entradas registradas aún.</div>
              ) : (
                request.logs.map(log => (
                  <div key={log.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                     <div className="flex items-center justify-center w-8 h-8 rounded-full border border-white bg-indigo-100 dark:bg-indigo-900 text-indigo-500 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 mr-3 md:mr-0">
                        <CheckCircle2 size={14} />
                    </div>
                    <div className="w-[calc(100%-3rem)] md:w-[calc(50%-2rem)] bg-gray-50 dark:bg-gray-700/50 p-4 rounded-xl border border-gray-200 dark:border-gray-600">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="text-xs text-gray-500 dark:text-gray-400">{new Date(log.createdAt).toLocaleString()}</div>
                        {request.status !== 'Completado' && editingLogId !== log.id && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEditLog(log.id, log.note)}
                              className="p-1 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-white dark:hover:bg-gray-800 rounded transition-colors"
                              title="Editar anotación"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteLog(log.id)}
                              className="p-1 text-gray-400 hover:text-red-500 hover:bg-white dark:hover:bg-gray-800 rounded transition-colors"
                              title="Eliminar anotación"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </div>

                      {editingLogId === log.id ? (
                        <form onSubmit={(e) => handleSaveEditLog(e, log.id)} className="space-y-2 mt-1">
                          <textarea
                            rows={2}
                            required
                            autoFocus
                            value={editingLogNote}
                            onChange={(e) => setEditingLogNote(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                handleCancelEditLog();
                              }
                            }}
                            className="w-full rounded-md border border-indigo-400 dark:border-indigo-500 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none resize-y"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={handleCancelEditLog}
                              disabled={savingLogEdit}
                              className="px-2.5 py-1 rounded text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors flex items-center gap-1"
                            >
                              <X size={13} /> Cancelar
                            </button>
                            <button
                              type="submit"
                              disabled={savingLogEdit || !editingLogNote.trim()}
                              className="px-3 py-1 rounded text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors flex items-center gap-1 disabled:opacity-50"
                            >
                              {savingLogEdit ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                              Guardar
                            </button>
                          </div>
                        </form>
                      ) : (
                        <p className="text-gray-800 dark:text-gray-200 text-sm whitespace-pre-wrap">{log.note}</p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {request.status !== 'Completado' && (
              <form onSubmit={handleAddLog} className="flex gap-2 isolate pt-4 border-t border-gray-100 dark:border-gray-700">
                <input 
                  type="text" required
                  value={newNote} onChange={e => setNewNote(e.target.value)}
                  placeholder="Ej. Se bajó la caja de velocidades para revisión..."
                  className="flex-1 rounded-md border border-gray-300 dark:border-gray-600 px-4 py-2 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-md font-medium transition-colors">
                  Anotar
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Right Column: Original Issue & Requisitions */}
        <div className="lg:col-span-5 xl:col-span-5 space-y-6">
          
          <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-200 dark:border-amber-800 p-5">
            <h3 className="font-semibold text-amber-800 dark:text-amber-500 flex items-center gap-2 mb-2">
              <AlertCircle size={18} /> Fallo Reportado Original
            </h3>
            <p className="text-amber-900 dark:text-amber-400 text-sm leading-relaxed">
              {request.description}
            </p>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex justify-between items-center mb-4 border-b border-gray-100 dark:border-gray-700 pb-3 gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <ShoppingCart className="text-blue-500 shrink-0" size={18}/>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white truncate">
                  Requisiciones
                </h2>
                {request.requisitions && request.requisitions.length > 0 && (
                  <span className="text-xs font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 px-2 py-0.5 rounded-full shrink-0">
                    {request.requisitions.length}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {request.requisitions && request.requisitions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPreviewModal({
                    isOpen: true,
                    title: 'Solicitud Oficial de Cotización',
                    subtitle: `Ticket OT #${request.id.toString().padStart(4, '0')} • ${request.vehicle?.licensePlate || request.trailer?.licensePlate || 'Sin Placa'}`,
                    src: `/print/quotation-request/${request.id}`,
                    footerText: 'Solicitud formal de cotización de repuestos para orden de trabajo.'
                  })}
                    className="p-1.5 rounded-lg border border-indigo-200 dark:border-indigo-700/60 bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors shadow-sm flex items-center justify-center cursor-pointer"
                    title="Imprimir Hoja de Solicitud de Cotización"
                  >
                    <Printer size={16} />
                  </button>
                )}
                {request.status !== 'Completado' && !showReqForm && (
                  <button 
                    onClick={() => setShowReqForm(true)}
                    className="text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1.5 rounded-lg flex items-center gap-1 transition-colors shadow-sm whitespace-nowrap cursor-pointer"
                  >
                    <Plus size={14} /> Pedir Repuesto
                  </button>
                )}
              </div>
            </div>

            {showReqForm && (
              <form onSubmit={handleAddRequisition} className="mb-4 bg-gray-50 dark:bg-gray-900 p-3.5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs space-y-2.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Nombre o Número de Parte <span className="text-red-500">*</span>
                  </label>
                  <input 
                    type="text" required
                    value={reqDesc} onChange={e => setReqDesc(e.target.value)}
                    className="w-full text-sm rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-1.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-white outline-none focus:border-indigo-500"
                    placeholder="ej. Filtro Aire F150"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Observaciones / Especificaciones <span className="text-gray-400 font-normal">(Opcional)</span>
                  </label>
                  <input 
                    type="text"
                    value={reqObs} onChange={e => setReqObs(e.target.value)}
                    className="w-full text-sm rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-1.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-white outline-none focus:border-indigo-500"
                    placeholder="ej. Medida, marca de preferencia, referencia o detalles"
                  />
                </div>

                <div className="flex items-end gap-3 pt-1">
                   <div className="w-28">
                     <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Cant.</label>
                     <input 
                        type="number" min="1" required
                        value={reqQty} onChange={e => setReqQty(Number(e.target.value))}
                        className="w-full text-sm rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-1.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-white outline-none focus:border-indigo-500 text-center font-bold"
                      />
                   </div>
                   <div className="flex-1 flex items-center justify-end gap-2">
                     <button 
                       type="button" 
                       onClick={() => { setShowReqForm(false); setReqObs(''); }} 
                       className="bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-xs px-3.5 py-2 rounded-lg font-medium hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors cursor-pointer"
                     >
                       Cancelar
                     </button>
                     <button 
                       type="submit" 
                       className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-4 py-2 rounded-lg font-bold transition-colors shadow-xs cursor-pointer"
                     >
                       Pedir
                     </button>
                   </div>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {(!request.requisitions || request.requisitions.length === 0) ? (
                <p className="text-sm text-gray-500 italic text-center py-2">Sin repuestos solicitados a compras.</p>
              ) : (
                request.requisitions.map(req => (
                  <div key={req.id} className="flex justify-between items-center p-3 rounded-lg border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                    <div>
                      <div className="font-medium text-sm">{req.partNameOrDescription} <span className="text-gray-500 font-normal">x{req.quantity}</span></div>
                      {req.observations && (
                        <div className="text-xs text-indigo-600 dark:text-indigo-400 font-medium italic mt-0.5">
                          Obs: {req.observations}
                        </div>
                      )}
                      <div className="text-xs text-gray-500 mt-0.5">{new Date(req.dateRequested).toLocaleDateString()}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button 
                        type="button"
                        onClick={() => setPreviewModal({
                        isOpen: true,
                        title: 'Solicitud Oficial de Cotización',
                        subtitle: `Ticket OT #${request.id.toString().padStart(4, '0')} • Requisición #${req.id.toString().padStart(4, '0')}`,
                        src: `/print/quotation-request/${request.id}?reqIds=${req.id}`,
                        footerText: 'Solicitud formal de cotización de repuestos para orden de trabajo.'
                      })}
                        className="text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-200 transition-colors p-1"
                        title="Imprimir solicitud de cotización para este repuesto"
                      >
                        <Printer size={15} />
                      </button>
                      <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded-full ${
                        req.status === 'Pendiente' ? 'bg-amber-100 text-amber-700' :
                        req.status === 'Aprobada' ? 'bg-blue-100 text-blue-700' :
                        req.status === 'Comprada' ? 'bg-green-100 text-green-700' :
                        'bg-gray-100 text-gray-700'
                      }`}>
                        {req.status}
                      </span>
                      {request.status !== 'Completado' && (
                        <button 
                          onClick={() => handleDeleteRequisition(req.id, req.partNameOrDescription)}
                          className="text-red-400 hover:text-red-600 transition-colors p-1"
                          title="Eliminar requisición"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {request.requisitions && request.requisitions.length > 0 && (
              <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-700">
                <button
                  type="button"
                  onClick={() => setPreviewModal({
                    isOpen: true,
                    title: 'Solicitud Oficial de Cotización',
                    subtitle: `Ticket OT #${request.id.toString().padStart(4, '0')} • ${request.vehicle?.licensePlate || request.trailer?.licensePlate || 'Sin Placa'}`,
                    src: `/print/quotation-request/${request.id}`,
                    footerText: 'Solicitud formal de cotización de repuestos para orden de trabajo.'
                  })}
                  className="w-full bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
                >
                  <Printer size={15} /> Imprimir Hoja de Cotización ({request.requisitions.length} {request.requisitions.length === 1 ? 'repuesto' : 'repuestos'})
                </button>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex justify-between items-center mb-4 border-b border-gray-100 dark:border-gray-700 pb-3">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Box className="text-emerald-500" size={18}/>
                Repuestos en Stock
              </h2>
              {request.status !== 'Completado' && !showStockForm && (
                <button 
                  onClick={() => setShowStockForm(true)}
                  className="text-xs font-medium text-emerald-600 hover:text-emerald-800 bg-emerald-50 px-2 py-1 rounded"
                >
                  + Usar de Almacén
                </button>
              )}
            </div>

            {showStockForm && (() => {
              const selectedPart = spareParts.find(p => p.id === Number(selectedPartId));
              const baseUomId = selectedPart?.unitOfMeasureId || selectedPart?.unitOfMeasure?.id;
              const baseAbbr = selectedPart?.unitOfMeasure?.abbreviation || 'UND';
              const baseName = selectedPart?.unitOfMeasure?.name || baseAbbr;

              const assignedUnits: Array<{
                id: number;
                abbrev: string;
                name: string;
                isBase: boolean;
                multiplierToBase: number;
                relationHint: string;
              }> = [];

              if (selectedPart && baseUomId) {
                assignedUnits.push({
                  id: baseUomId,
                  abbrev: baseAbbr,
                  name: baseName,
                  isBase: true,
                  multiplierToBase: 1,
                  relationHint: 'Principal / Base'
                });
              }

              if (selectedPart?.sparePartUnits && selectedPart.sparePartUnits.length > 0) {
                selectedPart.sparePartUnits.forEach(su => {
                  const uId = su.unitOfMeasure?.id || su.unitOfMeasureId;
                  if (!uId || assignedUnits.some(u => u.id === uId)) return;
                  const altAbbr = su.unitOfMeasure?.abbreviation || 'ALT';
                  const altName = su.unitOfMeasure?.name || altAbbr;
                  const eq = Number(su.equivalence) || 1;
                  const mult = su.isInverse ? (1 / eq) : eq;
                  const hint = su.isInverse
                    ? `1 ${baseAbbr} = ${eq} ${altAbbr}`
                    : `1 ${altAbbr} = ${eq} ${baseAbbr}`;
                  assignedUnits.push({
                    id: uId,
                    abbrev: altAbbr,
                    name: altName,
                    isBase: false,
                    multiplierToBase: mult,
                    relationHint: hint
                  });
                });
              }

              const activeUnit = assignedUnits.find(u => u.id === Number(selectedUnitId)) || assignedUnits[0];
              const parsedQty = parseFloat(String(stockQtyInput).replace(',', '.'));
              const validQty = !isNaN(parsedQty) && parsedQty > 0 ? parsedQty : 0;
              const baseQtyToDeduct = activeUnit ? Number((validQty * activeUnit.multiplierToBase).toFixed(4)) : validQty;
              const availableBaseStock = selectedPart ? Number(selectedPart.stockQuantity) : 0;
              const availableInSelectedUnit = (selectedPart && activeUnit && activeUnit.multiplierToBase > 0)
                ? Number((availableBaseStock / activeUnit.multiplierToBase).toFixed(4))
                : availableBaseStock;
              const exceedsStock = Boolean(
                selectedPart &&
                selectedPart.itemType !== 'Servicio' &&
                validQty > 0 &&
                baseQtyToDeduct > availableBaseStock
              );

              return (
                <form onSubmit={handleConsumeStock} className="mb-4 bg-emerald-50 dark:bg-emerald-900/30 p-4 rounded-lg border border-emerald-100 dark:border-emerald-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-emerald-700 dark:text-emerald-400 uppercase">
                      Seleccionar para Descontar
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowStockForm(false)}
                      className="text-gray-400 hover:text-red-500 transition-colors"
                      title="Cerrar"
                    >
                      <X size={18}/>
                    </button>
                  </div>

                  <div>
                    <SparePartSelector 
                      value={selectedPartId} 
                      spareParts={spareParts} 
                      onChange={handleSelectStockPart} 
                      placeholder="Escriba código o nombre..."
                    />
                  </div>

                  {/* Cantidad con soporte decimal + Selector de 2da Unidad si el artículo la posee */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex items-center bg-white dark:bg-gray-800 rounded-lg border border-emerald-200 dark:border-emerald-700 focus-within:ring-2 focus-within:ring-emerald-500/30 focus-within:border-emerald-500">
                      <button
                        type="button"
                        onClick={() => handleAdjustStockQty(-1)}
                        className="p-2 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/40 rounded-l-lg transition-colors"
                        title="Disminuir cantidad"
                      >
                        <Minus size={15}/>
                      </button>
                      <input
                        type="number"
                        step="any"
                        min="0.0001"
                        required
                        value={stockQtyInput}
                        onChange={(e) => setStockQtyInput(e.target.value)}
                        placeholder="Ej. 1 o 0.5"
                        className="w-20 text-center text-sm font-bold bg-transparent text-gray-900 dark:text-white outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleAdjustStockQty(1)}
                        className="p-2 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/40 rounded-r-lg transition-colors"
                        title="Aumentar cantidad"
                      >
                        <Plus size={15}/>
                      </button>
                    </div>

                    {selectedPart && assignedUnits.length > 1 ? (
                      <select
                        value={selectedUnitId || baseUomId || ''}
                        onChange={(e) => setSelectedUnitId(Number(e.target.value))}
                        title="Unidad de medida a descontar"
                        className="bg-white dark:bg-gray-800 border border-emerald-200 dark:border-emerald-700 rounded-lg px-2.5 py-2 text-xs font-bold text-emerald-900 dark:text-emerald-200 focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                      >
                        {assignedUnits.map(u => (
                          <option key={u.id} value={u.id} className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">
                            {u.abbrev} ({u.relationHint})
                          </option>
                        ))}
                      </select>
                    ) : selectedPart ? (
                      <span className="px-2.5 py-2 rounded-lg bg-emerald-100/80 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                        {baseAbbr}
                      </span>
                    ) : null}

                    <button
                      type="submit"
                      disabled={!selectedPartId || validQty <= 0 || exceedsStock}
                      className={`flex-1 min-w-[140px] py-2 px-4 rounded-lg font-bold text-sm transition-all shadow-sm ${
                        !selectedPartId || validQty <= 0 || exceedsStock
                          ? 'bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95 cursor-pointer'
                      }`}
                    >
                      Registrar Salida
                    </button>
                  </div>

                  {selectedPart && (
                    <div className={`text-[11px] px-2.5 py-1.5 rounded-md flex flex-wrap items-center justify-between gap-2 ${
                      exceedsStock
                        ? 'bg-rose-100/80 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-semibold'
                        : 'bg-white/70 dark:bg-gray-800/70 text-emerald-800 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-800/60'
                    }`}>
                      <span>
                        Disponible: <strong>{formatSpanishNumber(availableBaseStock)} {baseAbbr}</strong>
                        {activeUnit && !activeUnit.isBase && (
                          <span> (equiv. <strong>{formatSpanishNumber(availableInSelectedUnit)} {activeUnit.abbrev}</strong>)</span>
                        )}
                      </span>
                      {activeUnit && !activeUnit.isBase && validQty > 0 && (
                        <span>
                          Descuento en stock base: <strong>{formatSpanishNumber(baseQtyToDeduct)} {baseAbbr}</strong>
                        </span>
                      )}
                      {exceedsStock && (
                        <span>Stock insuficiente para esta salida</span>
                      )}
                    </div>
                  )}
                </form>
              );
            })()}

            <p className="text-xs text-gray-500 italic text-center">
              Selecciona repuestos que ya existen en inventario para registrar su uso inmediato.
            </p>
          </div>
        </div>

      </div>
    
      {/* Modal de Confirmación de Cierre del Ticket */}
      {showCloseModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 w-full max-w-lg overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50/60 dark:bg-slate-800/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded-xl">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-base">Concluir Servicio Definitivo</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Ticket #{request.id.toString().padStart(4, '0')}</p>
                </div>
              </div>
              <button onClick={() => setShowCloseModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmClose} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Kilometraje actual de la unidad ({request.vehicle?.licensePlate || request.trailer?.licensePlate || 'N/A'})
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  placeholder="ej. 145200"
                  value={closeMileage}
                  onChange={e => setCloseMileage(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Este kilometraje actualizará el odómetro {request.trailer ? 'del remolque' : 'del vehículo'} en el catálogo de flota.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Conclusión técnica / Observaciones finales
                </label>
                <textarea
                  rows={3}
                  placeholder="Detalles del trabajo final realizado, pruebas operativas, recomendaciones..."
                  value={closeObservations}
                  onChange={e => setCloseObservations(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCloseModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingClose}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-60"
                >
                  {submittingClose ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  <span>Cerrar Ticket y Ver Reporte</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Universal Report Preview Modal */}
      <ReportPreviewModal
        isOpen={previewModal.isOpen}
        onClose={() => setPreviewModal(prev => ({ ...prev, isOpen: false }))}
        title={previewModal.title}
        subtitle={previewModal.subtitle}
        src={previewModal.src}
        footerText={previewModal.footerText}
      />
    </div>
  );
}