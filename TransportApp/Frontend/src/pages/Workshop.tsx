import { ReportPreviewModal } from '../components/ReportPreviewModal';
import { useAuthStore } from '../store/authStore';
﻿import { toast } from 'react-hot-toast';

import { useEffect, useState, useMemo, useRef } from 'react';

import { Link } from 'react-router-dom';
import StockRequisitionModal from '../components/StockRequisitionModal';

import { Wrench, Plus, Loader2, PenTool, CheckCircle2, Clock, UserCheck, Trash2, Printer, Edit, RotateCcw, Search, Filter, X, ChevronDown, Check, Truck } from 'lucide-react';

import { workshopService } from '../services/workshopService';

import { fleetService } from '../services/fleetService';

import { staffService } from '../services/staffService';

import type { ServiceRequest, Vehicle, Driver, Mechanic, Trailer } from '../types';



export default function Workshop() {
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

  const { selectedCompany } = useAuthStore();

  const [requests, setRequests] = useState<ServiceRequest[]>([]);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  const [trailers, setTrailers] = useState<Trailer[]>([]);

  const [drivers, setDrivers] = useState<Driver[]>([]);

  const [mechanics, setMechanics] = useState<Mechanic[]>([]);

  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [showStockReqModal, setShowStockReqModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requestToDelete, setRequestToDelete] = useState<ServiceRequest | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  

  // Assignment State

  const [assigningReqId, setAssigningReqId] = useState<number | null>(null);

  const [selectedMechanicId, setSelectedMechanicId] = useState<number | ''>('');



  // Form state

  const [affectedUnit, setAffectedUnit] = useState<string>('');
  const [unitSearch, setUnitSearch] = useState<string>('');
  const [unitCategoryTab, setUnitCategoryTab] = useState<'all' | 'vehicles' | 'trailers'>('all');
  const [isUnitDropdownOpen, setIsUnitDropdownOpen] = useState<boolean>(false);
  const unitDropdownRef = useRef<HTMLDivElement>(null);
  const unitSearchInputRef = useRef<HTMLInputElement>(null);

  const [driverId, setDriverId] = useState<number | ''>('');
  const [driverSearch, setDriverSearch] = useState<string>('');
  const [isDriverDropdownOpen, setIsDriverDropdownOpen] = useState<boolean>(false);
  const driverDropdownRef = useRef<HTMLDivElement>(null);
  const driverSearchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (unitDropdownRef.current && !unitDropdownRef.current.contains(target)) {
        setIsUnitDropdownOpen(false);
      }
      if (driverDropdownRef.current && !driverDropdownRef.current.contains(target)) {
        setIsDriverDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const [repairType, setRepairType] = useState('Preventiva');
  const [roadsideLocation, setRoadsideLocation] = useState('');

  const [description, setDescription] = useState('');

  const [activities, setActivities] = useState<{ description: string }[]>([{ description: '' }]);



  const handleReopenService = async (id: number) => {
    if (!confirm(`¿Estás seguro de reabrir el Ticket #${id.toString().padStart(4, '0')}?\n\nEl estatus cambiará a 'En Revisión'.`)) return;
    try {
      await workshopService.reopenService(id);
      toast.success('Servicio reabierto exitosamente.');
      fetchData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Error al reabrir el servicio.');
    }
  };

  const fetchData = async () => {

    try {

      setLoading(true);

      const [reqData, vehData, trlData, drvData, mechData] = await Promise.all([

        workshopService.getRequests(),

        fleetService.getVehicles(),

        fleetService.getTrailers(),

        staffService.getDrivers(),

        staffService.getMechanics()

      ]);

      setRequests(reqData);

      setVehicles(vehData);

      setTrailers(trlData);

      setDrivers(drvData.filter(d => d.isActive));

      setMechanics(mechData.filter(m => m.isActive));

    } catch (error) {

      console.error('Error fetching workshop data:', error);

    } finally {

      setLoading(false);

    }

  };



  useEffect(() => {

    fetchData();

  }, [selectedCompany]);



    const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    let vId: number | undefined;
    let tId: number | undefined;
    if (affectedUnit.startsWith('v-')) vId = parseInt(affectedUnit.substring(2));
    if (affectedUnit.startsWith('t-')) tId = parseInt(affectedUnit.substring(2));

    setIsSubmitting(true);
    try {
      await workshopService.createRequest({
        vehicleId: vId,
        trailerId: tId,
        driverId: driverId === '' ? undefined : Number(driverId),
        repairType,
        roadsideLocation: repairType === 'Auxilio Vial' ? (roadsideLocation.trim() || undefined) : undefined,
        description,
        activities: activities.filter(a => a.description.trim() !== '')
      });
      toast.success('Ticket de taller generado exitosamente.');
      setShowForm(false);
      resetForm();
      fetchData();
    } catch (error: any) {
      console.error('Error creating service request:', error);
      toast.error(error.response?.data?.message || 'Error al generar ticket de taller.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRequest = async () => {
    if (!requestToDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      await workshopService.deleteRequest(requestToDelete.id);
      toast.success(`Solicitud #${requestToDelete.id.toString().padStart(4, '0')} eliminada exitosamente.`);
      setRequests(prev => prev.filter(r => r.id !== requestToDelete.id));
      setRequestToDelete(null);
    } catch (error: any) {
      console.error('Error deleting service request:', error);
      const msg = error.response?.data?.message || (typeof error.response?.data === 'string' ? error.response.data : null) || error.message || 'Error al eliminar la solicitud.';
      toast.error(msg, { duration: 5000 });
    } finally {
      setIsDeleting(false);
    }
  };

  const submitAssignMechanic = async (id: number) => {

    if (selectedMechanicId === '') return;

    try {

      await workshopService.assignMechanic(id, Number(selectedMechanicId));

      setAssigningReqId(null);

      setSelectedMechanicId('');

      fetchData();

    } catch (error) {

      console.error('Error assigning mechanic:', error);

    }

  };



  const resetForm = () => {

    setAffectedUnit('');
    setUnitSearch('');
    setUnitCategoryTab('all');
    setIsUnitDropdownOpen(false);

    setDriverId('');
    setDriverSearch('');
    setIsDriverDropdownOpen(false);

    setRepairType('Preventiva');
    setRoadsideLocation('');

    setDescription('');

    setActivities([{ description: '' }]);

  };



  const addActivityRow = () => {

    setActivities([...activities, { description: '' }]);

  };



  const updateActivityRow = (index: number, val: string) => {

    const newActs = [...activities];

    newActs[index].description = val;

    setActivities(newActs);

  };



  const removeActivityRow = (index: number) => {

    if (activities.length > 1) {

      setActivities(activities.filter((_, i) => i !== index));

    }

  };





  const [editingReqId, setEditingReqId] = useState<number | null>(null);

  const [editingActivities, setEditingActivities] = useState<{ description: string }[]>([]);



  const startEditingActivities = (req: any) => {

    setEditingReqId(req.id);

    if (req.activities && req.activities.length > 0) {

      setEditingActivities(req.activities.map((a: any) => ({ description: a.description })));

    } else {

      setEditingActivities([{ description: '' }]);

    }

  };



  const addEditActivityRow = () => {

    setEditingActivities([...editingActivities, { description: '' }]);

  };



  const updateEditActivityRow = (index: number, val: string) => {

    const newActs = [...editingActivities];

    newActs[index].description = val;

    setEditingActivities(newActs);

  };



  const removeEditActivityRow = (index: number) => {

    if (editingActivities.length > 1) {

      setEditingActivities(editingActivities.filter((_, i) => i !== index));

    }

  };



  const submitEditActivities = async () => {

    if (!editingReqId) return;

    try {

      await workshopService.updateActivities(

        editingReqId, 

        editingActivities.filter(a => a.description.trim() !== '').map(a => a.description)

      );

      setEditingReqId(null);

      setEditingActivities([]);

      toast.success('Actividades actualizadas correctamente');

      fetchData();

    } catch (error: any) {

      console.error('Error updating activities:', error);

      const msg = error?.response?.data?.message || (typeof error?.response?.data === 'string' ? error.response.data : 'Error al actualizar las actividades');

      toast.error(msg);

    }

  };



  // Smart & Per-Column Filters State
  const [globalSearch, setGlobalSearch] = useState('');
  const [colFilterTicket, setColFilterTicket] = useState('');
  const [colFilterRepairType, setColFilterRepairType] = useState('all');
  const [colFilterVehicle, setColFilterVehicle] = useState('');
  const [colFilterFault, setColFilterFault] = useState('');
  const [colFilterMechanic, setColFilterMechanic] = useState('');
  const [colFilterStatus, setColFilterStatus] = useState('all');

  const normalizeText = (val?: string | number | null) =>
    String(val ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const hasActiveFilters = Boolean(
    globalSearch.trim() ||
    colFilterTicket.trim() ||
    colFilterRepairType !== 'all' ||
    colFilterVehicle.trim() ||
    colFilterFault.trim() ||
    colFilterMechanic.trim() ||
    colFilterStatus !== 'all'
  );

  const clearAllFilters = () => {
    setGlobalSearch('');
    setColFilterTicket('');
    setColFilterRepairType('all');
    setColFilterVehicle('');
    setColFilterFault('');
    setColFilterMechanic('');
    setColFilterStatus('all');
  };

  const statusCounts = useMemo(() => {
    return {
      all: requests.length,
      pendiente: requests.filter(r => r.status === 'Pendiente').length,
      revision: requests.filter(r => r.status?.includes('Revisi')).length,
      completado: requests.filter(r => r.status === 'Completado').length,
    };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      const ticketIdPadded = req.id.toString().padStart(4, '0');
      const reqDateObj = new Date(req.dateRequested);
      const dateFormatted = reqDateObj.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
      const dateShort = reqDateObj.toLocaleDateString();
      const dateIso = !isNaN(reqDateObj.getTime()) ? reqDateObj.toISOString().split('T')[0] : '';
      const rType = req.repairType || 'Preventiva';

      const ticketText = normalizeText(`#${ticketIdPadded} ${req.id} ${rType} ${dateFormatted} ${dateShort} ${dateIso}`);

      const plate = req.vehicle ? req.vehicle.licensePlate : (req.trailer ? req.trailer.licensePlate : 'N/A');
      const unitDetails = req.vehicle
        ? `${req.vehicle.brand || ''} ${req.vehicle.model || ''}`
        : (req.trailer ? `${req.trailer.type || 'Remolque'}` : '');
      const driverName = req.driver?.name || 'Chofer Desconocido';
      const vehicleText = normalizeText(`${plate} ${unitDetails} ${driverName}`);

      const activitiesText = (req.activities || []).map(a => a.description).join(' ');
      const faultText = normalizeText(`${req.description || ''} ${req.roadsideLocation || ''} ${activitiesText}`);

      const mechanicName = req.mechanic?.name || 'Sin Asignar';
      const mechanicText = normalizeText(mechanicName);

      const statusText = normalizeText(req.status || '');

      // 1. Column Filter: Ticket / Fecha / Tipo
      if (colFilterTicket.trim()) {
        const tokens = normalizeText(colFilterTicket).split(/\s+/);
        if (!tokens.every(t => ticketText.includes(t))) return false;
      }

      if (colFilterRepairType !== 'all') {
        if (normalizeText(rType) !== normalizeText(colFilterRepairType)) return false;
      }

      // 2. Column Filter: Vehículo / Chofer
      if (colFilterVehicle.trim()) {
        const tokens = normalizeText(colFilterVehicle).split(/\s+/);
        if (!tokens.every(t => vehicleText.includes(t))) return false;
      }

      // 3. Column Filter: Falla Reportada / Actividades / Ubicación
      if (colFilterFault.trim()) {
        const tokens = normalizeText(colFilterFault).split(/\s+/);
        if (!tokens.every(t => faultText.includes(t))) return false;
      }

      // 4. Column Filter: Mecánico Asignado
      if (colFilterMechanic.trim()) {
        const tokens = normalizeText(colFilterMechanic).split(/\s+/);
        if (!tokens.every(t => mechanicText.includes(t))) return false;
      }

      // 5. Column Filter: Estatus
      if (colFilterStatus !== 'all') {
        if (colFilterStatus === 'En Revisión') {
          if (!statusText.includes('revisi')) return false;
        } else if (statusText !== normalizeText(colFilterStatus)) {
          return false;
        }
      }

      // 6. Global Smart Search across all columns
      if (globalSearch.trim()) {
        const fullRowText = `${ticketText} ${vehicleText} ${faultText} ${mechanicText} ${statusText}`;
        const tokens = normalizeText(globalSearch).split(/\s+/);
        if (!tokens.every(t => fullRowText.includes(t))) return false;
      }

      return true;
    });
  }, [
    requests,
    globalSearch,
    colFilterTicket,
    colFilterRepairType,
    colFilterVehicle,
    colFilterFault,
    colFilterMechanic,
    colFilterStatus
  ]);

  const getStatusBadge = (status: string) => {
    if (!status) return null;
    if (status === 'Pendiente') {
      return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800"><Clock size={12}/> Pendiente</span>;
    } else if (status.includes('Revisi')) {
      return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800"><PenTool size={12}/> En Revisión</span>;
    } else if (status === 'Completado') {
      return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800"><CheckCircle2 size={12}/> Completado</span>;
    }
    return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">{status}</span>;
  };



  return (

    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">

      <div className="flex justify-between items-center mb-8">

        <div>

          <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">

            <Wrench className="text-blue-600" size={32} />

            Taller Mecánico

          </h1>

          <p className="text-gray-500 mt-1">Gestión de tickets, atención de fallas y mantenimiento.</p>

        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/reports"
            className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 px-4 py-2 rounded-lg font-semibold text-sm flex items-center gap-2 transition-colors shadow-xs"
          >
            <Printer size={18} />
            Reporte Diario de Trabajo
          </Link>
          <button
            type="button"
            onClick={() => setShowStockReqModal(true)}
            className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors shadow-sm text-sm cursor-pointer"
            title="Solicitar artículos de reposición de stock para el almacén"
          >
            <Plus size={18} />
            Requisición de Stock
          </button>
          <button 
            onClick={() => setShowForm(!showForm)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors shadow-sm"
          >

          <Plus size={20} />

          {showForm ? 'Cancelar' : 'Nueva Solicitud'}
          </button>
        </div>
      </div>



      {showForm && (

        <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-md border border-gray-100 dark:border-gray-700 mb-8 animate-in fade-in slide-in-from-top-4">

          <h2 className="text-xl font-semibold mb-6 flex items-center gap-2 text-blue-700 dark:text-blue-400">

            Abrir Solicitud de Servicio

          </h2>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* Selector Inteligente con Filtro para Unidad Afectada */}
            <div className="relative" ref={unitDropdownRef}>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Unidad Afectada
              </label>
              {/* Input oculto para mantener validación HTML5 required */}
              <input
                type="text"
                required
                value={affectedUnit}
                onChange={() => {}}
                tabIndex={-1}
                className="sr-only"
              />
              {(() => {
                const selectedVeh = affectedUnit.startsWith('v-')
                  ? vehicles.find(v => `v-${v.id}` === affectedUnit)
                  : undefined;
                const selectedTrl = affectedUnit.startsWith('t-')
                  ? trailers.find(t => `t-${t.id}` === affectedUnit)
                  : undefined;

                const tokens = normalizeText(unitSearch).split(/\s+/).filter(Boolean);
                const matchingVehicles = vehicles.filter(v => {
                  const str = normalizeText(`${v.licensePlate} ${v.brand || ''} ${v.model || ''} ${v.fleetOwner?.name || ''} vehiculo chuto camion`);
                  return tokens.every(t => str.includes(t));
                });
                const matchingTrailers = trailers.filter(t => {
                  const str = normalizeText(`${t.licensePlate} ${t.type || ''} ${t.axlesCount || ''} ejes ${t.fleetOwner?.name || ''} remolque batea plataforma`);
                  return tokens.every(tok => str.includes(tok));
                });

                const showVehs = unitCategoryTab === 'all' || unitCategoryTab === 'vehicles';
                const showTrls = unitCategoryTab === 'all' || unitCategoryTab === 'trailers';

                return (
                  <>
                    <div
                      onClick={() => {
                        const next = !isUnitDropdownOpen;
                        setIsUnitDropdownOpen(next);
                        if (next) {
                          setTimeout(() => unitSearchInputRef.current?.focus(), 40);
                        }
                      }}
                      className={`w-full rounded-md border px-3 py-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white flex items-center justify-between cursor-pointer transition-all ${
                        isUnitDropdownOpen
                          ? 'border-blue-500 ring-2 ring-blue-500/20'
                          : 'border-gray-300 dark:border-gray-600 hover:border-blue-400'
                      }`}
                    >
                      <div className="truncate text-sm">
                        {selectedVeh ? (
                          <span className="flex items-center gap-2">
                            <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{selectedVeh.licensePlate}</span>
                            <span className="text-gray-700 dark:text-gray-200">— {selectedVeh.brand} {selectedVeh.model}</span>
                          </span>
                        ) : selectedTrl ? (
                          <span className="flex items-center gap-2">
                            <span className="font-mono font-bold text-amber-600 dark:text-amber-400">{selectedTrl.licensePlate}</span>
                            <span className="text-gray-700 dark:text-gray-200">— {selectedTrl.type} ({selectedTrl.axlesCount} Ejes)</span>
                          </span>
                        ) : (
                          <span className="text-gray-400">Seleccione o busque una unidad activa...</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0 ml-2">
                        {affectedUnit && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAffectedUnit('');
                            }}
                            className="p-0.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded"
                            title="Limpiar unidad seleccionada"
                          >
                            <X size={14} />
                          </button>
                        )}
                        <ChevronDown size={16} className={`text-gray-400 transition-transform ${isUnitDropdownOpen ? 'rotate-180' : ''}`} />
                      </div>
                    </div>

                    {isUnitDropdownOpen && (
                      <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 z-50 overflow-hidden animate-in fade-in duration-100">
                        <div className="p-2.5 border-b border-gray-100 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/50 space-y-2">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
                            <input
                              ref={unitSearchInputRef}
                              type="text"
                              value={unitSearch}
                              onChange={(e) => setUnitSearch(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  if (showVehs && matchingVehicles.length > 0) {
                                    setAffectedUnit(`v-${matchingVehicles[0].id}`);
                                    setIsUnitDropdownOpen(false);
                                  } else if (showTrls && matchingTrailers.length > 0) {
                                    setAffectedUnit(`t-${matchingTrailers[0].id}`);
                                    setIsUnitDropdownOpen(false);
                                  }
                                } else if (e.key === 'Escape') {
                                  setIsUnitDropdownOpen(false);
                                }
                              }}
                              placeholder="Buscar por placa, marca, modelo o tipo..."
                              className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                            />
                            {unitSearch && (
                              <button
                                type="button"
                                onClick={() => setUnitSearch('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                              >
                                <X size={13} />
                              </button>
                            )}
                          </div>

                          {/* Pestañas Rápidas: Todas / Vehículos / Remolques */}
                          <div className="flex items-center gap-1 text-[11px] font-semibold">
                            <button
                              type="button"
                              onClick={() => setUnitCategoryTab('all')}
                              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                                unitCategoryTab === 'all'
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-gray-200/70 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-300/70'
                              }`}
                            >
                              Todas ({matchingVehicles.length + matchingTrailers.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => setUnitCategoryTab('vehicles')}
                              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                                unitCategoryTab === 'vehicles'
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-gray-200/70 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-300/70'
                              }`}
                            >
                              Vehículos ({matchingVehicles.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => setUnitCategoryTab('trailers')}
                              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                                unitCategoryTab === 'trailers'
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-gray-200/70 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-300/70'
                              }`}
                            >
                              Remolques ({matchingTrailers.length})
                            </button>
                          </div>
                        </div>

                        <div className="max-h-64 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700/60">
                          {showVehs && matchingVehicles.length > 0 && (
                            <div>
                              <div className="px-3 py-1.5 bg-gray-100/80 dark:bg-gray-900/80 text-[10px] font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400 sticky top-0">
                                Vehículos ({matchingVehicles.length})
                              </div>
                              {matchingVehicles.map(v => {
                                const val = `v-${v.id}`;
                                const isSelected = affectedUnit === val;
                                return (
                                  <button
                                    key={val}
                                    type="button"
                                    onClick={() => {
                                      setAffectedUnit(val);
                                      setIsUnitDropdownOpen(false);
                                    }}
                                    className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer ${
                                      isSelected ? 'bg-blue-50/80 dark:bg-blue-950/60 font-bold' : ''
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <Truck size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                                      <span className="font-mono font-extrabold text-gray-900 dark:text-white">{v.licensePlate}</span>
                                      <span className="text-gray-600 dark:text-gray-300 truncate">— {v.brand} {v.model}</span>
                                    </div>
                                    {isSelected && <Check size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {showTrls && matchingTrailers.length > 0 && (
                            <div>
                              <div className="px-3 py-1.5 bg-gray-100/80 dark:bg-gray-900/80 text-[10px] font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400 sticky top-0">
                                Remolques ({matchingTrailers.length})
                              </div>
                              {matchingTrailers.map(t => {
                                const val = `t-${t.id}`;
                                const isSelected = affectedUnit === val;
                                return (
                                  <button
                                    key={val}
                                    type="button"
                                    onClick={() => {
                                      setAffectedUnit(val);
                                      setIsUnitDropdownOpen(false);
                                    }}
                                    className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer ${
                                      isSelected ? 'bg-amber-50/80 dark:bg-amber-950/60 font-bold' : ''
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="font-mono font-extrabold text-gray-900 dark:text-white">{t.licensePlate}</span>
                                      <span className="text-gray-600 dark:text-gray-300 truncate">— {t.type} ({t.axlesCount} Ejes)</span>
                                    </div>
                                    {isSelected && <Check size={15} className="text-amber-600 dark:text-amber-400 shrink-0" />}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {((!showVehs || matchingVehicles.length === 0) && (!showTrls || matchingTrailers.length === 0)) && (
                            <div className="p-6 text-center text-xs text-gray-400">
                              No se encontraron unidades con "{unitSearch}".
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            {/* Selector Inteligente con Filtro para Chofer Reportante */}
            <div className="relative" ref={driverDropdownRef}>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Chofer Reportante
              </label>
              {/* Input oculto para mantener validación HTML5 required */}
              <input
                type="text"
                required
                value={driverId === '' ? '' : String(driverId)}
                onChange={() => {}}
                tabIndex={-1}
                className="sr-only"
              />
              {(() => {
                const selectedDriver = driverId !== '' ? drivers.find(d => d.id === Number(driverId)) : undefined;
                const tokens = normalizeText(driverSearch).split(/\s+/).filter(Boolean);
                const matchingDrivers = drivers.filter(d => {
                  const str = normalizeText(`${d.name} ${d.licenseNumber || ''} ${d.phoneNumber || ''}`);
                  return tokens.every(t => str.includes(t));
                });

                return (
                  <>
                    <div
                      onClick={() => {
                        const next = !isDriverDropdownOpen;
                        setIsDriverDropdownOpen(next);
                        if (next) {
                          setTimeout(() => driverSearchInputRef.current?.focus(), 40);
                        }
                      }}
                      className={`w-full rounded-md border px-3 py-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white flex items-center justify-between cursor-pointer transition-all ${
                        isDriverDropdownOpen
                          ? 'border-blue-500 ring-2 ring-blue-500/20'
                          : 'border-gray-300 dark:border-gray-600 hover:border-blue-400'
                      }`}
                    >
                      <div className="truncate text-sm">
                        {selectedDriver ? (
                          <span className="flex items-center gap-2">
                            <span className="font-semibold text-gray-900 dark:text-white">{selectedDriver.name}</span>
                            {selectedDriver.licenseNumber && (
                              <span className="text-xs font-mono text-gray-500 dark:text-gray-400">({selectedDriver.licenseNumber})</span>
                            )}
                          </span>
                        ) : (
                          <span className="text-gray-400">Seleccione o busque un chofer de la lista...</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0 ml-2">
                        {driverId !== '' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDriverId('');
                            }}
                            className="p-0.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded"
                            title="Limpiar chofer seleccionado"
                          >
                            <X size={14} />
                          </button>
                        )}
                        <ChevronDown size={16} className={`text-gray-400 transition-transform ${isDriverDropdownOpen ? 'rotate-180' : ''}`} />
                      </div>
                    </div>

                    {isDriverDropdownOpen && (
                      <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 z-50 overflow-hidden animate-in fade-in duration-100">
                        <div className="p-2.5 border-b border-gray-100 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/50">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
                            <input
                              ref={driverSearchInputRef}
                              type="text"
                              value={driverSearch}
                              onChange={(e) => setDriverSearch(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  if (matchingDrivers.length > 0) {
                                    setDriverId(matchingDrivers[0].id);
                                    setIsDriverDropdownOpen(false);
                                  }
                                } else if (e.key === 'Escape') {
                                  setIsDriverDropdownOpen(false);
                                }
                              }}
                              placeholder="Buscar chofer por nombre, apellido o cédula/licencia..."
                              className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                            />
                            {driverSearch && (
                              <button
                                type="button"
                                onClick={() => setDriverSearch('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                              >
                                <X size={13} />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="max-h-64 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700/60">
                          {matchingDrivers.length > 0 ? (
                            matchingDrivers.map(d => {
                              const isSelected = Number(driverId) === d.id;
                              return (
                                <button
                                  key={d.id}
                                  type="button"
                                  onClick={() => {
                                    setDriverId(d.id);
                                    setIsDriverDropdownOpen(false);
                                  }}
                                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer ${
                                    isSelected ? 'bg-blue-50/80 dark:bg-blue-950/60 font-bold' : ''
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <UserCheck size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                                    <span className="font-semibold text-gray-900 dark:text-white truncate">{d.name}</span>
                                    {d.licenseNumber && (
                                      <span className="font-mono text-[11px] text-gray-500 dark:text-gray-400">({d.licenseNumber})</span>
                                    )}
                                  </div>
                                  {isSelected && <Check size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />}
                                </button>
                              );
                            })
                          ) : (
                            <div className="p-6 text-center text-xs text-gray-400">
                              No se encontraron choferes con "{driverSearch}".
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="md:col-span-2">

              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tipo de Reparación</label>

              <div className="flex gap-4 items-center">

                <label className="flex items-center gap-2 cursor-pointer">

                  <input type="radio" name="repairType" value="Preventiva" checked={repairType === 'Preventiva'} onChange={e => setRepairType(e.target.value)} className="text-blue-600 focus:ring-blue-500"/>

                  <span className="text-sm dark:text-gray-300">Preventiva</span>

                </label>

                <label className="flex items-center gap-2 cursor-pointer">

                  <input type="radio" name="repairType" value="Correctiva" checked={repairType === 'Correctiva'} onChange={e => setRepairType(e.target.value)} className="text-blue-600 focus:ring-blue-500"/>

                  <span className="text-sm dark:text-gray-300">Correctiva</span>

                </label>

                <label className="flex items-center gap-2 cursor-pointer">

                  <input type="radio" name="repairType" value="Preventiva / Correctiva" checked={repairType === 'Preventiva / Correctiva'} onChange={e => setRepairType(e.target.value)} className="text-blue-600 focus:ring-blue-500"/>

                  <span className="text-sm dark:text-gray-300">Ambas</span>

                </label>

                <label className="flex items-center gap-2 cursor-pointer">

                  <input type="radio" name="repairType" value="Auxilio Vial" checked={repairType === 'Auxilio Vial'} onChange={e => setRepairType(e.target.value)} className="text-amber-600 focus:ring-amber-500"/>

                  <span className="text-sm font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1">🚨 Auxilio Vial</span>

                </label>

              </div>

            </div>

            {repairType === 'Auxilio Vial' && (
              <div className="md:col-span-2 p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg animate-in fade-in">
                <label className="block text-xs font-bold text-amber-800 dark:text-amber-300 mb-1">
                  Ubicación / Tramo Vial del Incidente (Opcional):
                </label>
                <input
                  type="text"
                  placeholder="Ej: Autopista Regional del Centro, Km 72 sentido Valencia..."
                  value={roadsideLocation}
                  onChange={e => setRoadsideLocation(e.target.value)}
                  className="w-full text-sm border border-amber-300 dark:border-amber-700 rounded-md px-3 py-1.5 focus:ring-2 focus:ring-amber-500 dark:bg-gray-800 dark:text-white"
                />
              </div>
            )}

            <div className="md:col-span-2 bg-gray-50 dark:bg-gray-900/40 p-4 rounded-lg border border-gray-200 dark:border-gray-700">

              <h3 className="font-medium text-gray-900 dark:text-white mb-3 text-sm">Protocolo de Mantenimiento (Actividades a realizar)</h3>

              {activities.map((act, idx) => (

                <div key={idx} className="flex gap-2 mb-2">

                  <input 

                    type="text" required

                    value={act.description} onChange={(e) => updateActivityRow(idx, e.target.value)}

                    placeholder={`Actividad ${idx + 1}`}

                    className="flex-1 rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500 outline-none text-sm"

                  />

                  {activities.length > 1 && (

                    <button type="button" onClick={() => removeActivityRow(idx)} className="text-red-500 hover:text-red-700 px-2 flex items-center">

                      <Trash2 size={18} />

                    </button>

                  )}

                </div>

              ))}

              <button type="button" onClick={addActivityRow} className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1 mt-2">

                <Plus size={16} /> Agregar renglón

              </button>

            </div>



            <div className="md:col-span-2">

              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Observaciones Generales</label>

              <textarea 

                required rows={3}

                value={description} onChange={e => setDescription(e.target.value)}

                className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-transparent focus:ring-2 focus:ring-blue-500 outline-none"

                placeholder="ej. Cambio de aceite y revisión de tren delantero por sonido extraño..."

              />

            </div>

            <div className="flex justify-end md:col-span-2">

                            <button 
                type="submit"
                disabled={isSubmitting}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed text-white px-8 py-2.5 rounded-md font-medium transition-colors flex items-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                    <span>Generando Ticket...</span>
                  </>
                ) : (
                  <span>Generar Ticket de Taller</span>
                )}
              </button>

            </div>

          </form>

        </div>

      )}



      {/* Barra de Filtro Inteligente Global y Accesos Rápidos */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          {/* Buscador Inteligente Multi-columna */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Filtro inteligente: busca por # ticket, placa, chofer, falla, actividad, mecánico, fecha o estatus..."
              className="w-full pl-10 pr-9 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50/50 dark:bg-gray-900/50 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-gray-800 outline-none transition-all"
            />
            {globalSearch && (
              <button
                type="button"
                onClick={() => setGlobalSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                title="Limpiar búsqueda general"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Filtro Rápido por Tipo de Reparación y Botón Limpiar */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={colFilterRepairType}
              onChange={(e) => setColFilterRepairType(e.target.value)}
              className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-xs font-semibold text-gray-700 dark:text-gray-200 focus:ring-2 focus:ring-blue-500 outline-none"
              title="Filtrar por Tipo de Reparación"
            >
              <option value="all">Todos los tipos</option>
              <option value="Preventiva">Preventiva</option>
              <option value="Correctiva">Correctiva</option>
              <option value="Preventiva / Correctiva">Ambas (Prev. / Corr.)</option>
              <option value="Auxilio Vial">🚨 Auxilio Vial</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-3 py-2 rounded-lg text-xs font-semibold bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-950/50 dark:hover:bg-red-900/60 dark:text-red-300 border border-red-200 dark:border-red-800/60 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <X size={14} />
                Limpiar filtros
              </button>
            )}
          </div>
        </div>

        {/* Pestañas Rápidas de Estatus y Contador de Resultados */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 dark:border-gray-700/70">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1 mr-1">
              <Filter size={13} /> Estatus:
            </span>
            <button
              type="button"
              onClick={() => setColFilterStatus('all')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                colFilterStatus === 'all'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-gray-100 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              Todos ({statusCounts.all})
            </button>
            <button
              type="button"
              onClick={() => setColFilterStatus('Pendiente')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                colFilterStatus === 'Pendiente'
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70'
              }`}
            >
              <Clock size={11} /> Pendientes ({statusCounts.pendiente})
            </button>
            <button
              type="button"
              onClick={() => setColFilterStatus('En Revisión')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                colFilterStatus === 'En Revisión'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70'
              }`}
            >
              <PenTool size={11} /> En Revisión ({statusCounts.revision})
            </button>
            <button
              type="button"
              onClick={() => setColFilterStatus('Completado')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                colFilterStatus === 'Completado'
                  ? 'bg-green-600 text-white shadow-xs'
                  : 'bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300 hover:bg-green-100 dark:hover:bg-green-950/70'
              }`}
            >
              <CheckCircle2 size={11} /> Completados ({statusCounts.completado})
            </button>
          </div>

          <div className="text-xs text-gray-500 dark:text-gray-400">
            Mostrando <span className="font-bold text-gray-900 dark:text-white">{filteredRequests.length}</span> de{' '}
            <span className="font-bold text-gray-900 dark:text-white">{requests.length}</span> solicitudes
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">

        <div className="overflow-x-auto">

          <table className="w-full text-left border-collapse">

            <thead>

              <tr className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-500 uppercase tracking-wider">

                <th className="px-4 py-3.5 whitespace-nowrap">Ticket</th>

                <th className="px-4 py-3.5 whitespace-nowrap">Vehículo</th>

                <th className="px-4 py-3.5">Falla Reportada</th>

                <th className="px-4 py-3.5 whitespace-nowrap">Mecánico Asignado</th>

                <th className="px-4 py-3.5 whitespace-nowrap">Estatus</th>

                <th className="px-4 py-3.5 text-right whitespace-nowrap">Acciones</th>

              </tr>

              {/* Fila de Filtros Inteligentes por cada Columna */}
              <tr className="bg-gray-100/70 dark:bg-gray-800/90 border-b border-gray-200 dark:border-gray-700">
                {/* Columna 1: Ticket / Fecha / Tipo */}
                <th className="px-3 py-2 align-top">
                  <div className="relative">
                    <input
                      type="text"
                      value={colFilterTicket}
                      onChange={(e) => setColFilterTicket(e.target.value)}
                      placeholder="# Ticket, fecha o tipo..."
                      className="w-full min-w-[130px] rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2.5 py-1.5 pr-6 text-xs font-normal text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                    {colFilterTicket && (
                      <button
                        type="button"
                        onClick={() => setColFilterTicket('')}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                        title="Limpiar filtro de ticket"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </th>

                {/* Columna 2: Vehículo / Placa / Chofer */}
                <th className="px-3 py-2 align-top">
                  <div className="relative">
                    <input
                      type="text"
                      value={colFilterVehicle}
                      onChange={(e) => setColFilterVehicle(e.target.value)}
                      placeholder="Placa, unidad o chofer..."
                      className="w-full min-w-[150px] rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2.5 py-1.5 pr-6 text-xs font-normal text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                    {colFilterVehicle && (
                      <button
                        type="button"
                        onClick={() => setColFilterVehicle('')}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                        title="Limpiar filtro de vehículo"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </th>

                {/* Columna 3: Falla Reportada / Actividades / Ubicación */}
                <th className="px-3 py-2 align-top">
                  <div className="relative">
                    <input
                      type="text"
                      value={colFilterFault}
                      onChange={(e) => setColFilterFault(e.target.value)}
                      placeholder="Buscar falla, actividad o lugar..."
                      className="w-full min-w-[180px] rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2.5 py-1.5 pr-6 text-xs font-normal text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                    {colFilterFault && (
                      <button
                        type="button"
                        onClick={() => setColFilterFault('')}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                        title="Limpiar filtro de falla"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </th>

                {/* Columna 4: Mecánico Asignado */}
                <th className="px-3 py-2 align-top">
                  <div className="relative">
                    <input
                      type="text"
                      list="workshop-mechanics-filter-list"
                      value={colFilterMechanic}
                      onChange={(e) => setColFilterMechanic(e.target.value)}
                      placeholder="Mecánico o Sin asignar..."
                      className="w-full min-w-[150px] rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2.5 py-1.5 pr-6 text-xs font-normal text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                    <datalist id="workshop-mechanics-filter-list">
                      <option value="Sin Asignar" />
                      {mechanics.map((m) => (
                        <option key={m.id} value={m.name} />
                      ))}
                    </datalist>
                    {colFilterMechanic && (
                      <button
                        type="button"
                        onClick={() => setColFilterMechanic('')}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                        title="Limpiar filtro de mecánico"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </th>

                {/* Columna 5: Estatus */}
                <th className="px-3 py-2 align-top">
                  <select
                    value={colFilterStatus}
                    onChange={(e) => setColFilterStatus(e.target.value)}
                    className="w-full min-w-[130px] rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2.5 py-1.5 text-xs font-normal text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="all">Todos los estatus</option>
                    <option value="Pendiente">Pendiente</option>
                    <option value="En Revisión">En Revisión</option>
                    <option value="Completado">Completado</option>
                  </select>
                </th>

                {/* Columna 6: Acciones de Filtro */}
                <th className="px-3 py-2 align-middle text-right">
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 transition-colors cursor-pointer"
                      title="Restablecer todos los filtros de columnas"
                    >
                      <X size={12} /> Limpiar
                    </button>
                  ) : (
                    <span className="text-[11px] font-normal text-gray-400 dark:text-gray-500">
                      Filtros por columna
                    </span>
                  )}
                </th>
              </tr>

            </thead>

            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">

              {loading ? (

                <tr>

                  <td colSpan={6} className="px-6 py-12 text-center text-gray-500">

                    <Loader2 className="animate-spin mx-auto mb-2" size={24} />

                    Cargando solicitudes de taller...

                  </td>

                </tr>

              ) : filteredRequests.length === 0 ? (

                <tr>

                  <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                    {requests.length === 0 ? (
                      'No hay solicitudes de mantenimiento pendientes en este momento.'
                    ) : (
                      <div className="space-y-2">
                        <p className="font-medium text-gray-700 dark:text-gray-300">No se encontraron tickets que coincidan con los filtros aplicados.</p>
                        <button
                          type="button"
                          onClick={clearAllFilters}
                          className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          Limpiar todos los filtros
                        </button>
                      </div>
                    )}
                  </td>

                </tr>

              ) : (

                filteredRequests.map((req) => (

                  <tr key={req.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">

                    <td className="px-4 py-3.5 whitespace-nowrap">

                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-900 dark:text-white">#{req.id.toString().padStart(4, '0')}</span>
                        {req.repairType === 'Auxilio Vial' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                            🚨 Auxilio
                          </span>
                        ) : req.repairType === 'Correctiva' ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                            Corr.
                          </span>
                        ) : req.repairType === 'Preventiva / Correctiva' ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
                            Ambas
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Prev.
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-gray-500">{new Date(req.dateRequested).toLocaleDateString()}</div>

                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">

                      <div className="font-bold text-gray-900 dark:text-white uppercase">

                        {req.vehicle ? req.vehicle.licensePlate : (req.trailer ? req.trailer.licensePlate : 'N/A')}

                      </div>

                      <div className="text-xs text-gray-600">{req.driver?.name || 'Chofer Desconocido'}</div>

                    </td>

                    <td className="px-4 py-3.5 text-sm max-w-md">
                      <div className="truncate font-medium text-gray-800 dark:text-gray-200" title={req.description}>
                        {req.description}
                      </div>
                      {req.roadsideLocation && (
                        <div className="text-xs text-amber-700 dark:text-amber-400 font-semibold flex items-center gap-1 mt-0.5 truncate" title={req.roadsideLocation}>
                          <span>📍 {req.roadsideLocation}</span>
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-sm font-medium whitespace-nowrap">

                      {req.mechanic ? (

                        <span className="text-blue-600 dark:text-blue-400">{req.mechanic.name}</span>

                      ) : assigningReqId === req.id ? (

                        <div className="flex gap-2">

                          <select 

                            className="text-xs border rounded p-1 bg-white dark:bg-gray-800 text-gray-900 dark:text-white dark:border-gray-600"

                            value={selectedMechanicId}

                            onChange={(e) => setSelectedMechanicId(e.target.value === '' ? '' : parseInt(e.target.value))}

                          >

                            <option value="" className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">Seleccione...</option>

                            {mechanics.map(m => (

                              <option key={m.id} value={m.id} className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">{m.name}</option>

                            ))}

                          </select>

                          <button 

                            onClick={() => submitAssignMechanic(req.id)}

                            className="bg-blue-600 text-white px-2 py-1 rounded text-xs"

                          >

                            <UserCheck size={14} />

                          </button>

                          <button 

                            onClick={() => { setAssigningReqId(null); setSelectedMechanicId(''); }}

                            className="text-gray-500 text-xs px-2"

                          >

                            Volver

                          </button>

                        </div>

                      ) : (

                        <span className="text-gray-400 italic">Sin Asignar</span>

                      )}

                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">

                      {getStatusBadge(req.status)}

                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap">

                       <div className="flex justify-end gap-2">

                        {req.status === 'Pendiente' && (
                          <button
                            type="button"
                            onClick={() => setRequestToDelete(req)}
                            className="bg-red-50 hover:bg-red-100 text-red-600 text-xs px-2.5 py-1.5 rounded-md font-medium transition-colors flex items-center gap-1 border border-red-200 cursor-pointer shadow-xs"
                            title="Eliminar Solicitud Pendiente"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                        {req.status === 'Pendiente' && assigningReqId !== req.id && (

                          <button 

                            onClick={() => setAssigningReqId(req.id)}

                            className="bg-indigo-50 hover:bg-indigo-100 text-indigo-600 text-xs px-3 py-1.5 rounded-md font-medium transition-colors"

                          >

                            Asignar Mecánico

                          </button>

                        )}

                        <button
                          type="button"
                          onClick={() => setPreviewModal({
                            isOpen: true,
                            title: 'Resumen de Reporte de Averías',
                            subtitle: `Ticket #${req.id.toString().padStart(4, '0')} • ${req.vehicle?.licensePlate || req.trailer?.licensePlate || 'Sin Placa'} • ${req.vehicle?.brand || ''} ${req.vehicle?.model || ''}`,
                            src: `/print/ticket/${req.id}`,
                            footerText: 'Documento técnico oficial de averías y mantenimiento.'
                          })}
                          className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs px-3 py-1.5 rounded-md font-medium transition-colors flex items-center gap-1 border border-gray-200 cursor-pointer shadow-xs"
                          title="Ver / Imprimir Reporte de Averías"
                        >
                          <Printer size={14} /> Imprimir
                        </button>

                        

                          {(req.status === 'Pendiente' || req.status.includes('Revisi')) && (

                            <button 

                              onClick={() => startEditingActivities(req)}

                              className="bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs px-3 py-1.5 rounded-md font-medium transition-colors flex items-center gap-1 border border-amber-200"

                              title="Editar Actividades"

                            >

                              <Edit size={14} /> Editar

                            </button>

                          )}

{(req.status.includes('Revisi') || req.status === 'Completado') && (

                          <Link 

                            to={`/workshop/${req.id}`}

                            className="bg-green-50 hover:bg-green-100 text-green-700 text-xs px-3 py-1.5 rounded-md font-medium transition-colors border border-green-200"

                          >

                            Ver Expediente

                          </Link>
                        )}

                        {req.status === 'Completado' && (
                          <button
                            type="button"
                            onClick={() => handleReopenService(req.id)}
                            className="bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs px-2.5 py-1.5 rounded-md font-medium transition-colors border border-amber-200 flex items-center gap-1 cursor-pointer"
                            title="Reabrir servicio"
                          >
                            <RotateCcw size={12} /> Reabrir
                          </button>
                        )}

                       </div>

                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>

      </div>



      {/* Modal for editing activities */}

      {editingReqId && (

        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">

          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">

            <div className="p-6 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">

              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Editar Actividades del Servicio</h2>

              <button 

                onClick={() => { setEditingReqId(null); setEditingActivities([]); }}

                className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"

              >

                &times;

              </button>

            </div>

            

            <div className="p-6 overflow-y-auto flex-1">

              <div className="bg-gray-50 dark:bg-gray-900/40 p-4 rounded-lg border border-gray-200 dark:border-gray-700">

                <h3 className="font-medium text-gray-900 dark:text-white mb-3 text-sm">Actividades a realizar</h3>

                {editingActivities.map((act, idx) => (

                  <div key={idx} className="flex gap-2 mb-2">

                    <input 

                      type="text" required

                      value={act.description} onChange={(e) => updateEditActivityRow(idx, e.target.value)}

                      placeholder={`Actividad ${idx + 1}`}

                      className="flex-1 rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500 outline-none text-sm"

                    />

                    {editingActivities.length > 1 && (

                      <button type="button" onClick={() => removeEditActivityRow(idx)} className="text-red-500 hover:text-red-700 px-2 flex items-center">

                        <Trash2 size={18} />

                      </button>

                    )}

                  </div>

                ))}

                <button type="button" onClick={addEditActivityRow} className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1 mt-2">

                  <Plus size={16} /> Agregar renglón

                </button>

              </div>

            </div>



            <div className="p-6 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-3 bg-gray-50 dark:bg-gray-800/50 rounded-b-xl">

              <button

                type="button"

                onClick={() => { setEditingReqId(null); setEditingActivities([]); }}

                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 font-medium transition-colors"

              >

                Cancelar

              </button>

              <button

                type="button"

                onClick={submitEditActivities}

                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-md font-medium transition-colors shadow-sm"

              >

                Guardar Cambios

              </button>

            </div>

          </div>

        </div>

      )}



    
      {/* Universal Report Preview Modal */}
      
      {/* Modal de Confirmación para Eliminar Solicitud */}
      {requestToDelete && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl w-full max-w-md shadow-2xl border border-red-100 dark:border-gray-700">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400 mb-3">
              <div className="p-2.5 bg-red-100 dark:bg-red-900/40 rounded-xl">
                <Trash2 size={24} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">Eliminar Solicitud de Servicio</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">Esta acción no se puede deshacer.</p>
              </div>
            </div>

            <div className="bg-red-50 dark:bg-red-950/30 p-3.5 rounded-xl border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-300 my-4 space-y-1">
              <p className="font-semibold">¿Estás seguro de que deseas eliminar permanentemente el ticket:</p>
              <p className="font-bold text-sm text-red-900 dark:text-red-200">
                #{requestToDelete.id.toString().padStart(4, '0')} • {requestToDelete.vehicle?.licensePlate || requestToDelete.trailer?.licensePlate || 'Sin Placa'}
              </p>
              <p className="text-[11px] text-gray-600 dark:text-gray-400 pt-1 line-clamp-2">
                Motivo: {requestToDelete.description}
              </p>
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRequestToDelete(null)}
                disabled={isDeleting}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 rounded-xl text-sm font-medium transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDeleteRequest}
                disabled={isDeleting}
                className="bg-red-600 hover:bg-red-700 text-white px-5 py-2 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                {isDeleting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                    <span>Eliminando...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    <span>Eliminar Definitivamente</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <ReportPreviewModal
        isOpen={previewModal.isOpen}
        onClose={() => setPreviewModal(prev => ({ ...prev, isOpen: false }))}
        title={previewModal.title}
        subtitle={previewModal.subtitle}
        src={previewModal.src}
        footerText={previewModal.footerText}
      />
      <StockRequisitionModal
        isOpen={showStockReqModal}
        onClose={() => setShowStockReqModal(false)}
        onCreated={(count) => alert(`Se registraron ${count} requisición(es) de stock para almacén.`)}
      />
</div>

  );

}

