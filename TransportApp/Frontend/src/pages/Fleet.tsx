import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Truck, Plus, Loader2, Trash2, History, AlertTriangle, CheckCircle2, Container, UserPlus, Search, Calendar as CalendarIcon, Edit, Building2, ChevronDown, ChevronRight, Printer, Download } from 'lucide-react';
import { fleetService } from '../services/fleetService';
import { maintenanceService } from '../services/maintenanceService';
import { useAuthStore } from '../store/authStore';
import type { Vehicle, Trailer, MaintenanceOrder, FleetOwner } from '../types';

export default function Fleet() {
  const { selectedCompany } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'vehicles' | 'trailers' | 'owners' | 'expedientes'>('vehicles');
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [trailers, setTrailers] = useState<Trailer[]>([]);
  const [owners, setOwners] = useState<FleetOwner[]>([]);
  const [expedientes, setExpedientes] = useState<MaintenanceOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  
  // Filters
  const [filterUnit, setFilterUnit] = useState('');
  const [filterUnitOwnerId, setFilterUnitOwnerId] = useState<string>('all');
  const [filterVehicle, setFilterVehicle] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterRecord, setFilterRecord] = useState('');
  
  // Unit Form state
  const [editingUnitId, setEditingUnitId] = useState<number | null>(null);
  const [licensePlate, setLicensePlate] = useState('');
  const [fleetOwnerId, setFleetOwnerId] = useState<any>('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [type, setType] = useState('');
  const [axlesCount, setAxlesCount] = useState<number>(2);
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [currentMileage, setCurrentMileage] = useState<number>(0);
  const [maintenanceInterval, setMaintenanceInterval] = useState<number>(10000);

  // Owner Form state
  const [editingOwnerId, setEditingOwnerId] = useState<number | null>(null);
  const [ownerName, setOwnerName] = useState('');
  const [ownerDescription, setOwnerDescription] = useState('');

  const fetchData = async () => {
    try {
      setLoading(true);
      const [vData, tData, oData, eData] = await Promise.all([
        fleetService.getVehicles(),
        fleetService.getTrailers(),
        fleetService.getFleetOwners(),
        maintenanceService.getMaintenanceOrders()
      ]);
      setVehicles(vData);
      setTrailers(tData);
      setOwners(oData);
      setExpedientes(eData || []);
    } catch (error) {
      console.error('Error fetching fleet data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedCompany]);

  const resetForm = () => {
    setEditingUnitId(null);
    setLicensePlate(''); setBrand(''); setModel(''); setType(''); setFleetOwnerId('');
    setAxlesCount(2); setYear(new Date().getFullYear());
    setCurrentMileage(0); setMaintenanceInterval(activeTab === 'vehicles' ? 10000 : 15000);
  };

  const resetOwnerForm = () => {
    setEditingOwnerId(null);
    setOwnerName('');
    setOwnerDescription('');
  };

  const handleEditUnit = (unit: any) => {
    setEditingUnitId(unit.id);
    setLicensePlate(unit.licensePlate);
    setFleetOwnerId(unit.fleetOwnerId || '');
    setCurrentMileage(unit.currentMileage);
    setMaintenanceInterval(unit.maintenanceInterval);
    
    if (activeTab === 'vehicles') {
      setBrand(unit.brand);
      setModel(unit.model);
      setYear(unit.year);
    } else {
      setType(unit.type);
      setAxlesCount(unit.axlesCount);
    }
    setShowForm(true);
  };

  const handleEditOwner = (owner: FleetOwner) => {
    setEditingOwnerId(owner.id);
    setOwnerName(owner.name);
    setOwnerDescription(owner.description || '');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const activeCompanyId = selectedCompany?.id ?? (selectedCompany as any)?.Id ?? (selectedCompany as any)?.companyId;
      if (activeTab === 'vehicles') {
        const current = editingUnitId ? vehicles.find(v => v.id === editingUnitId) : null;
        const payload = {
          licensePlate, brand, model, year, currentMileage,
          lastMaintenanceMileage: current?.lastMaintenanceMileage || currentMileage, maintenanceInterval,
          fleetOwnerId: fleetOwnerId ? Number(fleetOwnerId) : undefined,
          companyId: current?.companyId || activeCompanyId
        };
        if (editingUnitId) {
          await fleetService.updateVehicle(editingUnitId, { ...payload, id: editingUnitId, isActive: true } as any);
        } else {
          await fleetService.createVehicle(payload as any);
        }
      } else {
        const current = editingUnitId ? trailers.find(t => t.id === editingUnitId) : null;
        const payload = {
          licensePlate, type, axlesCount, currentMileage,
          lastMaintenanceMileage: current?.lastMaintenanceMileage || currentMileage, maintenanceInterval,
          fleetOwnerId: fleetOwnerId ? Number(fleetOwnerId) : undefined,
          companyId: current?.companyId || activeCompanyId
        };
        if (editingUnitId) {
          await fleetService.updateTrailer(editingUnitId, { ...payload, id: editingUnitId, isActive: true } as any);
        } else {
          await fleetService.createTrailer(payload as any);
        }
      }
      setShowForm(false);
      resetForm();
      fetchData();
    } catch (error) {
      console.error('Error creating/updating unit:', error);
    }
  };

  const handleOwnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const activeCompanyId = selectedCompany?.id ?? (selectedCompany as any)?.Id ?? (selectedCompany as any)?.companyId;
      const current = editingOwnerId ? owners.find(o => o.id === editingOwnerId) : null;
      const payload = { 
        name: ownerName, 
        description: ownerDescription,
        companyId: current?.companyId || activeCompanyId
      };
      if (editingOwnerId) {
        await fleetService.updateFleetOwner(editingOwnerId, { ...payload, id: editingOwnerId, isActive: true } as any);
      } else {
        await fleetService.createFleetOwner(payload as any);
      }
      setShowForm(false);
      resetOwnerForm();
      fetchData();
    } catch (error) {
      console.error('Error creating/updating owner:', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm(`Â¿Estás seguro de que deseas eliminar este registro?`)) {
      try {
        if (activeTab === 'vehicles') await fleetService.deleteVehicle(id);
        else if (activeTab === 'trailers') await fleetService.deleteTrailer(id);
        else if (activeTab === 'owners') await fleetService.deleteFleetOwner(id);
        fetchData();
      } catch (error) {
        console.error('Error deleting record:', error);
      }
    }
  };

  const getMaintenanceStatus = (current: number, last: number, interval: number) => {
    const kmSinceLast = current - last;
    const remaining = interval - kmSinceLast;
    
    if (remaining <= 0) {
      return { 
        label: 'Vencido', color: 'text-red-600 bg-red-100 dark:bg-red-900/30 dark:text-red-400',
        icon: <AlertTriangle size={14} />, detail: `${Math.abs(remaining).toLocaleString()} km de exceso`
      };
    } else if (remaining < 2000) {
      return { 
        label: 'Próximo', color: 'text-amber-600 bg-amber-100 dark:bg-amber-900/30 dark:text-amber-400',
        icon: <AlertTriangle size={14} />, detail: `En ${remaining.toLocaleString()} km`
      };
    }
    return { 
      label: 'Al día', color: 'text-emerald-600 bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400',
      icon: <CheckCircle2 size={14} />, detail: `Faltan ${remaining.toLocaleString()} km`
    };
  };

  const filteredExpedientes = expedientes.filter(exp => {
    const vStr = exp.vehicle ? `${exp.vehicle.licensePlate} ${exp.vehicle.brand} ${exp.vehicle.model}` : '';
    const tStr = exp.trailer ? `${exp.trailer.licensePlate} ${exp.trailer.type}` : '';
    const vehicleMatch = !filterVehicle || 
      vStr.toLowerCase().includes(filterVehicle.toLowerCase()) || 
      tStr.toLowerCase().includes(filterVehicle.toLowerCase());
    const dateMatch = !filterDate || new Date(exp.date).toISOString().split('T')[0] === filterDate;
    const recordMatch = !filterRecord || 
      exp.id.toString().includes(filterRecord) || 
      (exp.serviceRequestId && exp.serviceRequestId.toString().includes(filterRecord));
    return vehicleMatch && dateMatch && recordMatch;
  });

  const displayUnits = (activeTab === 'vehicles' ? vehicles : trailers).filter((u: any) => {
    if (filterUnitOwnerId !== 'all') {
      if (filterUnitOwnerId === 'none') {
        if (u.fleetOwnerId || u.fleetOwner?.id) return false;
      } else {
        const ownerId = u.fleetOwnerId ?? u.fleetOwner?.id;
        if (String(ownerId) !== filterUnitOwnerId) return false;
      }
    }
    if (!filterUnit) return true;
    const searchStr = `${u.licensePlate} ${u.brand || ''} ${u.model || ''} ${u.type || ''} ${u.fleetOwner?.name || ''}`.toLowerCase();
    return searchStr.includes(filterUnit.toLowerCase());
  });


  const [expandedCompanies, setExpandedCompanies] = useState<Set<string>>(new Set());
  const [expandedVehicles, setExpandedVehicles] = useState<Set<string>>(new Set());
  const [expandedUnitCompanies, setExpandedUnitCompanies] = useState<Set<string>>(new Set());

  const toggleUnitCompany = (company: string) => {
    const newSet = new Set(expandedUnitCompanies);
    if (newSet.has(company)) newSet.delete(company);
    else newSet.add(company);
    setExpandedUnitCompanies(newSet);
  };

  const groupedDisplayUnits = useMemo(() => {
    const map = new Map<string, any[]>();
    displayUnits.forEach((u: any) => {
      const companyName = u.fleetOwner?.name?.trim() || 'Sin Empresa Asignada';
      if (!map.has(companyName)) map.set(companyName, []);
      map.get(companyName)!.push(u);
    });
    return Array.from(map.entries()).sort(([a], [b]) => {
      if (a === 'Sin Empresa Asignada') return 1;
      if (b === 'Sin Empresa Asignada') return -1;
      return a.localeCompare(b, 'es');
    });
  }, [displayUnits]);

  const escapeHtml = (str?: string | number | null) =>
    String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const getFilteredOwnerLabel = () => {
    if (filterUnitOwnerId === 'all') return 'TODAS LAS EMPRESAS';
    if (filterUnitOwnerId === 'none') return 'SIN EMPRESA ASIGNADA';
    const found = owners.find(o => String(o.id) === filterUnitOwnerId);
    return found ? found.name.toUpperCase() : 'TODAS LAS EMPRESAS';
  };

  const handlePrintUnitsList = () => {
    if (groupedDisplayUnits.length === 0) {
      alert('No hay unidades para imprimir con el filtro actual.');
      return;
    }

    const isVehicles = activeTab === 'vehicles';
    const titleLabel = isVehicles ? 'LISTADO OFICIAL DE VEHÍCULOS' : 'LISTADO OFICIAL DE REMOLQUES';
    const ownerScopeLabel = getFilteredOwnerLabel();
    const companyTitle = (selectedCompany?.name || 'FLOTA DE TRANSPORTE').toUpperCase();
    const companyRif = (selectedCompany as any)?.rif || (selectedCompany as any)?.taxId || '';
    const companyAddress = (selectedCompany as any)?.address || '';
    const todayStr = new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });

    const sectionsHtml = groupedDisplayUnits
      .map(([companyName, companyUnits]) => {
        const rowsHtml = companyUnits
          .map((u: any, idx: number) => {
            const status = getMaintenanceStatus(
              u.currentMileage,
              u.lastMaintenanceMileage || u.currentMileage,
              u.maintenanceInterval || (isVehicles ? 10000 : 15000)
            );
            if (isVehicles) {
              return `
                <tr>
                  <td class="c-num">${idx + 1}</td>
                  <td class="c-plate">${escapeHtml(u.licensePlate)}</td>
                  <td>${escapeHtml(u.brand || '-')}</td>
                  <td>${escapeHtml(u.model || '-')}</td>
                  <td class="c-center">${escapeHtml(u.year || '-')}</td>
                  <td class="c-right">${Number(u.currentMileage || 0).toLocaleString('es-ES')} km</td>
                  <td class="c-center">${escapeHtml(status.label)}</td>
                </tr>
              `;
            }
            return `
              <tr>
                <td class="c-num">${idx + 1}</td>
                <td class="c-plate">${escapeHtml(u.licensePlate)}</td>
                <td>${escapeHtml(u.type || '-')}</td>
                <td class="c-center">${escapeHtml(u.axlesCount ?? '-')}</td>
                <td class="c-right">${Number(u.currentMileage || 0).toLocaleString('es-ES')} km</td>
                <td class="c-center">${escapeHtml(status.label)}</td>
              </tr>
            `;
          })
          .join('');

        const headersHtml = isVehicles
          ? `<tr>
              <th style="width:36px;">N°</th>
              <th style="width:105px;">PLACA</th>
              <th>MARCA</th>
              <th>MODELO</th>
              <th style="width:65px;">AÑO</th>
              <th style="width:120px;">KILOMETRAJE</th>
              <th style="width:120px;">SALUD MECÁNICA</th>
            </tr>`
          : `<tr>
              <th style="width:36px;">N°</th>
              <th style="width:115px;">PLACA</th>
              <th>TIPO DE REMOLQUE</th>
              <th style="width:70px;">EJES</th>
              <th style="width:125px;">KILOMETRAJE</th>
              <th style="width:130px;">SALUD MECÁNICA</th>
            </tr>`;

        return `
          <div class="group-block">
            <div class="group-header">
              <span>${escapeHtml(companyName.toUpperCase())}</span>
              <span>${companyUnits.length} ${isVehicles ? (companyUnits.length === 1 ? 'VEHÍCULO' : 'VEHÍCULOS') : (companyUnits.length === 1 ? 'REMOLQUE' : 'REMOLQUES')}</span>
            </div>
            <table>
              <thead>${headersHtml}</thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        `;
      })
      .join('');

    const printWindow = window.open('', '_blank', 'width=1050,height=780');
    if (!printWindow) {
      alert('Por favor permite las ventanas emergentes para imprimir el listado.');
      return;
    }

    printWindow.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(titleLabel)} - ${escapeHtml(ownerScopeLabel)}</title>
  <style>
    @page { size: letter portrait; margin: 10mm 12mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111827; background: #fff; padding: 14px; font-size: 11px; }
    .toolbar { background: #111827; color: #fff; padding: 10px 18px; border-radius: 8px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; }
    .toolbar button { background: #2563eb; color: #fff; border: none; padding: 7px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 12px; }
    .doc-header { border-bottom: 2px solid #1e3a8a; padding-bottom: 8px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: flex-end; }
    .doc-header h1 { font-size: 15px; font-weight: 900; color: #1e3a8a; text-transform: uppercase; }
    .doc-header .meta { font-size: 10px; color: #374151; margin-top: 2px; }
    .doc-header .right { text-align: right; font-size: 10px; color: #374151; }
    .title-bar { background: #1d4ed8; color: #fff; font-weight: 900; font-size: 12px; padding: 6px 10px; letter-spacing: 0.5px; text-transform: uppercase; margin-bottom: 12px; display: flex; justify-content: space-between; }
    .group-block { margin-bottom: 14px; page-break-inside: auto; }
    .group-header { background: #e5e7eb; border: 1px solid #9ca3af; border-bottom: none; padding: 5px 8px; font-weight: 900; font-size: 11px; color: #111827; display: flex; justify-content: space-between; page-break-after: avoid; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 4px; }
    thead th { background: #2563eb; color: #fff; font-weight: 800; font-size: 10px; text-transform: uppercase; padding: 5px 6px; border: 1px solid #1d4ed8; text-align: left; }
    tbody td { padding: 4px 6px; border: 1px solid #9ca3af; font-size: 10.5px; font-weight: 600; text-transform: uppercase; }
    tbody tr:nth-child(even) { background: #f9fafb; }
    .c-num { text-align: center; font-weight: 800; width: 36px; }
    .c-plate { font-family: monospace; font-weight: 900; font-size: 11px; }
    .c-center { text-align: center; }
    .c-right { text-align: right; font-family: monospace; }
    @media print {
      body { padding: 0; }
      .toolbar { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div>
      <strong>Vista Previa: ${escapeHtml(titleLabel)}</strong>
      <div style="font-size:11px;color:#d1d5db;">Total: ${displayUnits.length} unidades • ${escapeHtml(ownerScopeLabel)}</div>
    </div>
    <button onclick="window.print()">Imprimir Listado</button>
  </div>

  <div class="doc-header">
    <div>
      <h1>${escapeHtml(companyTitle)}</h1>
      ${companyRif ? `<div class="meta">RIF: ${escapeHtml(companyRif)}</div>` : ''}
      ${companyAddress ? `<div class="meta">${escapeHtml(companyAddress)}</div>` : ''}
    </div>
    <div class="right">
      <div><strong>Fecha:</strong> ${todayStr}</div>
      <div><strong>Total Unidades:</strong> ${displayUnits.length}</div>
    </div>
  </div>

  <div class="title-bar">
    <span>${escapeHtml(titleLabel)}</span>
    <span>EMPRESA: ${escapeHtml(ownerScopeLabel)}</span>
  </div>

  ${sectionsHtml}

  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`);
    printWindow.document.close();
  };

  const handleExportUnitsExcel = () => {
    if (groupedDisplayUnits.length === 0) {
      alert('No hay unidades para exportar con el filtro actual.');
      return;
    }

    const isVehicles = activeTab === 'vehicles';
    const titleLabel = isVehicles ? 'LISTADO DE VEHÍCULOS' : 'LISTADO DE REMOLQUES';
    const ownerScopeLabel = getFilteredOwnerLabel();
    const todayStr = new Date().toISOString().slice(0, 10);

    let tableRows = '';
    groupedDisplayUnits.forEach(([companyName, companyUnits]) => {
      const colSpan = isVehicles ? 8 : 7;
      tableRows += `
        <tr>
          <td colspan="${colSpan}" style="background:#e5e7eb;font-weight:bold;font-size:12px;border:1px solid #9ca3af;padding:6px;">
            ${escapeHtml(companyName.toUpperCase())} (${companyUnits.length})
          </td>
        </tr>
      `;
      companyUnits.forEach((u: any, idx: number) => {
        const status = getMaintenanceStatus(
          u.currentMileage,
          u.lastMaintenanceMileage || u.currentMileage,
          u.maintenanceInterval || (isVehicles ? 10000 : 15000)
        );
        if (isVehicles) {
          tableRows += `
            <tr>
              <td style="border:1px solid #cbd5e1;text-align:center;">${idx + 1}</td>
              <td style="border:1px solid #cbd5e1;font-weight:bold;">${escapeHtml(u.licensePlate)}</td>
              <td style="border:1px solid #cbd5e1;">${escapeHtml(u.brand || '')}</td>
              <td style="border:1px solid #cbd5e1;">${escapeHtml(u.model || '')}</td>
              <td style="border:1px solid #cbd5e1;text-align:center;">${escapeHtml(u.year || '')}</td>
              <td style="border:1px solid #cbd5e1;">${escapeHtml(companyName)}</td>
              <td style="border:1px solid #cbd5e1;text-align:right;">${Number(u.currentMileage || 0)}</td>
              <td style="border:1px solid #cbd5e1;">${escapeHtml(status.label)}</td>
            </tr>
          `;
        } else {
          tableRows += `
            <tr>
              <td style="border:1px solid #cbd5e1;text-align:center;">${idx + 1}</td>
              <td style="border:1px solid #cbd5e1;font-weight:bold;">${escapeHtml(u.licensePlate)}</td>
              <td style="border:1px solid #cbd5e1;">${escapeHtml(u.type || '')}</td>
              <td style="border:1px solid #cbd5e1;text-align:center;">${escapeHtml(u.axlesCount ?? '')}</td>
              <td style="border:1px solid #cbd5e1;">${escapeHtml(companyName)}</td>
              <td style="border:1px solid #cbd5e1;text-align:right;">${Number(u.currentMileage || 0)}</td>
              <td style="border:1px solid #cbd5e1;">${escapeHtml(status.label)}</td>
            </tr>
          `;
        }
      });
    });

    const headersHtml = isVehicles
      ? `<tr style="background:#1d4ed8;color:#ffffff;font-weight:bold;">
          <th style="border:1px solid #1e3a8a;padding:6px;">N°</th>
          <th style="border:1px solid #1e3a8a;padding:6px;">PLACA</th>
          <th style="border:1px solid #1e3a8a;padding:6px;">MARCA</th>
          <th style="border:1px solid #1e3a8a;padding:6px;">MODELO</th>
          <th style="border:1px solid #1e3a8a;padding:6px;">AÑO</th>
          <th style="border:1px solid #1e3a8a;padding:6px;">EMPRESA PROPIETARIA</th>
          <th style="border:1px solid #1e3a8a;padding:6px;">KILOMETRAJE (KM)</th>
          <th style="border:1px solid #1e3a8a;padding:6px;">SALUD MECÁNICA</th>
        </tr>`
      : `<tr style="background:#1d4ed8;color:#ffffff;font-weight:bold;">
          <th style="border:1px solid #1e3a8a;padding:6px;">N°</th>
          <th style="border:1px solid #1e3a8a;padding:6px;">PLACA</th>
          <th style="border:1px solid #1e3a8a;padding:6px;">TIPO</th>
          <th style="border:1px solid #1e3a8a;padding:6px;">EJES</th>
          <th style="border:1px solid #1e3a8a;padding:6px;">EMPRESA PROPIETARIA</th>
          <th style="border:1px solid #1e3a8a;padding:6px;">KILOMETRAJE (KM)</th>
          <th style="border:1px solid #1e3a8a;padding:6px;">SALUD MECÁNICA</th>
        </tr>`;

    const htmlExcel = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8" /></head>
      <body>
        <table>
          <tr><td colspan="${isVehicles ? 8 : 7}" style="font-size:14px;font-weight:bold;">${escapeHtml(titleLabel)} — ${escapeHtml(ownerScopeLabel)}</td></tr>
          <tr><td colspan="${isVehicles ? 8 : 7}" style="font-size:11px;color:#475569;">Generado el ${todayStr} • Total: ${displayUnits.length} unidades</td></tr>
          <tr></tr>
          <thead>${headersHtml}</thead>
          <tbody>${tableRows}</tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(['\uFEFF' + htmlExcel], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${isVehicles ? 'listado_vehiculos' : 'listado_remolques'}_${todayStr}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const toggleCompany = (company: string) => {
    const newSet = new Set(expandedCompanies);
    if (newSet.has(company)) newSet.delete(company);
    else newSet.add(company);
    setExpandedCompanies(newSet);
  };
  const toggleVehicle = (vehicleId: string) => {
    const newSet = new Set(expandedVehicles);
    if (newSet.has(vehicleId)) newSet.delete(vehicleId);
    else newSet.add(vehicleId);
    setExpandedVehicles(newSet);
  };

  const groupedExpedientes = useMemo(() => {
    const groups: Record<string, Record<string, {name: string, orders: any[]}>> = {};
    filteredExpedientes.forEach((exp: any) => {
      let companyName = 'Sin Empresa';
      let vehicleName = 'Desconocido';
      let vehicleId = 'none';

      if (exp.vehicle) {
        companyName = exp.vehicle.fleetOwner?.name || 'Desconocido';
        vehicleName = `${exp.vehicle.licensePlate} ${exp.vehicle.brand} ${exp.vehicle.model || ''}`.trim();
        vehicleId = `v-${exp.vehicle.id}`;
      } else if (exp.trailer) {
        companyName = exp.trailer.fleetOwner?.name || 'Desconocido';
        vehicleName = `${exp.trailer.licensePlate} ${exp.trailer.type}`;
        vehicleId = `t-${exp.trailer.id}`;
      }

      if (!groups[companyName]) groups[companyName] = {};
      if (!groups[companyName][vehicleId]) {
        groups[companyName][vehicleId] = {
           name: vehicleName,
           orders: []
        };
      }
      
      groups[companyName][vehicleId].orders.push(exp);
    });
    return groups;
  }, [filteredExpedientes]);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <Truck className="text-blue-600" size={32} />
            Flota de Transporte
          </h1>
          <p className="text-gray-500 mt-1">Gestión de vehículos, remolques y mantenimientos.</p>
        </div>
        <div className="flex gap-3">
          {activeTab !== 'owners' && activeTab !== 'expedientes' && (
            <button 
              onClick={() => {
                try {
                  const companyId = selectedCompany?.id ?? (selectedCompany as any)?.Id ?? (selectedCompany as any)?.companyId;
                  if (activeTab === 'vehicles') fleetService.syncOrphanedVehicles(companyId).then(() => fetchData());
                  else fleetService.syncOrphanedTrailers(companyId).then(() => fetchData());
                } catch(e) {}
              }}
              className="bg-amber-100 hover:bg-amber-200 text-amber-700 px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors border border-amber-200 shadow-sm"
              title="Vincular unidades sin empresa"
            >
              <UserPlus size={20} />
              Vincular Huérfanos
            </button>
          )}
          
          {activeTab !== 'expedientes' && (
            <button 
              onClick={() => { 
                setShowForm(!showForm); 
                if (activeTab === 'owners') resetOwnerForm(); else resetForm(); 
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors shadow-sm"
            >
              <Plus size={20} />
              {showForm ? 'Cancelar' : (activeTab === 'vehicles' ? 'Nuevo Vehículo' : activeTab === 'trailers' ? 'Nuevo Remolque' : 'Nueva Empresa')}
            </button>
          )}
        </div>
      </div>

      <div className="flex overflow-x-auto whitespace-nowrap border-b border-gray-200 dark:border-gray-700 mb-6 pb-px">
        <button
          onClick={() => { setActiveTab('vehicles'); setShowForm(false); setFilterUnit(''); }}
          className={`flex items-center gap-2 py-4 px-6 font-medium text-sm border-b-2 transition-colors ${activeTab === 'vehicles' ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
        >
          <Truck size={18} /> Vehículos ({vehicles.length})
        </button>
        <button
          onClick={() => { setActiveTab('trailers'); setShowForm(false); setMaintenanceInterval(15000); setFilterUnit(''); }}
          className={`flex items-center gap-2 py-4 px-6 font-medium text-sm border-b-2 transition-colors ${activeTab === 'trailers' ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
        >
          <Container size={18} /> Remolques ({trailers.length})
        </button>
        <button
          onClick={() => { setActiveTab('owners'); setShowForm(false); }}
          className={`flex items-center gap-2 py-4 px-6 font-medium text-sm border-b-2 transition-colors ${activeTab === 'owners' ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
        >
          <Building2 size={18} /> Empresas Propietarias ({owners.length})
        </button>
        <button
          onClick={() => { setActiveTab('expedientes'); setShowForm(false); }}
          className={`flex items-center gap-2 py-4 px-6 font-medium text-sm border-b-2 transition-colors ${activeTab === 'expedientes' ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
        >
          <History size={18} /> Expedientes ({expedientes.length})
        </button>
      </div>

      {activeTab === 'expedientes' ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-8">
          <div className="flex flex-col md:flex-row gap-4 mb-6">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
              <input 
                type="text" placeholder="Buscar por placa o marca..." value={filterVehicle} onChange={e => setFilterVehicle(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div className="flex-1 relative">
              <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
              <input 
                type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div className="flex-1 relative">
              <History className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
              <input 
                type="text" placeholder="Nro. Expediente o Ticket..." value={filterRecord} onChange={e => setFilterRecord(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
          </div>
          
          <div className="overflow-x-auto">
            {loading ? (
              <div className="py-12 text-center text-gray-500"><Loader2 className="animate-spin mx-auto mb-2" size={24} />Cargando...</div>
            ) : filteredExpedientes.length === 0 ? (
              <div className="py-12 text-center text-gray-500">No se encontraron expedientes.</div>
            ) : (
              <div className="flex flex-col gap-2">
                {Object.entries(groupedExpedientes).map(([companyName, vehicles]) => (
                  <div key={companyName} className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                    <button 
                      onClick={() => toggleCompany(companyName)}
                      className="w-full flex items-center gap-2 p-4 bg-gray-50 dark:bg-gray-900/50 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-left font-bold text-gray-900 dark:text-white"
                    >
                      {expandedCompanies.has(companyName) ? <ChevronDown size={18}/> : <ChevronRight size={18}/>}
                      <Building2 size={18} className="text-indigo-500" />
                      {companyName}
                    </button>
                    
                    {expandedCompanies.has(companyName) && (
                      <div className="p-2 flex flex-col gap-2 bg-white dark:bg-gray-800">
                        {Object.entries(vehicles as Record<string, {name: string, orders: any[]}>).map(([vehicleId, vehicleData]) => (
                          <div key={vehicleId} className="border border-gray-100 dark:border-gray-700 rounded-lg overflow-hidden ml-6">
                            <button 
                              onClick={() => toggleVehicle(vehicleId)}
                              className="w-full flex items-center gap-2 p-3 bg-gray-50/50 dark:bg-gray-900/20 hover:bg-gray-100/50 dark:hover:bg-gray-800 transition-colors text-left font-semibold text-gray-800 dark:text-gray-200"
                            >
                              {expandedVehicles.has(vehicleId) ? <ChevronDown size={16}/> : <ChevronRight size={16}/>}
                              <Truck size={16} className="text-emerald-500" />
                              {vehicleData.name}
                            </button>
                            
                            {expandedVehicles.has(vehicleId) && (
                              <div className="p-0 bg-white dark:bg-gray-800 overflow-x-auto border-t border-gray-100 dark:border-gray-700">
                                <table className="w-full text-left border-collapse">
                                  <thead>
                                    <tr className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-500 uppercase tracking-wider">
                                      <th className="px-6 py-3">Nro. Expediente</th>
                                      <th className="px-6 py-3">Fecha</th>
                                      <th className="px-6 py-3">Detalles</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                                    {vehicleData.orders.map((exp: any) => (
                                      <tr key={exp.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors text-sm">
                                        <td className="px-6 py-3">
                                          <div className="font-bold text-gray-900 dark:text-white">#{exp.id}</div>
                                          {exp.serviceRequestId && (
                                            <Link to={`/workshop/${exp.serviceRequestId}`} className="text-xs text-indigo-500 hover:text-indigo-700 hover:underline inline-flex items-center gap-1 mt-1">Ticket #{exp.serviceRequestId}</Link>
                                          )}
                                        </td>
                                        <td className="px-6 py-3">
                                          <div className="font-medium text-gray-900 dark:text-gray-200">{new Date(exp.date).toLocaleDateString()}</div>
                                        </td>
                                        <td className="px-6 py-3">
                                          <div className="text-gray-700 dark:text-gray-300 font-medium"><span className="bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded text-xs mr-2 uppercase">{exp.type}</span>Mecánico: {exp.mechanicAssigned || '-'}</div>
                                          <div className="text-xs text-gray-500 mt-1 truncate max-w-xs">{exp.notes}</div>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'owners' ? (
        <>
          {showForm && (
            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-md border border-gray-100 dark:border-gray-700 mb-8 animate-in fade-in slide-in-from-top-4">
              <h2 className="text-xl font-semibold mb-6">{editingOwnerId ? 'Editar Empresa' : 'Registrar Nueva Empresa Propietaria'}</h2>
              <form onSubmit={handleOwnerSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nombre de la Empresa</label>
                  <input type="text" required value={ownerName} onChange={e => setOwnerName(e.target.value)} className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Descripción / Detalles (Opcional)</label>
                  <input type="text" value={ownerDescription} onChange={e => setOwnerDescription(e.target.value)} className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none" />
                </div>
                <div className="md:col-span-2 flex justify-end">
                  <button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-2 rounded-md font-medium transition-colors">Guardar</button>
                </div>
              </form>
            </div>
          )}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-500 uppercase tracking-wider">
                    <th className="px-6 py-4">Empresa</th>
                    <th className="px-6 py-4">Descripción</th>
                    <th className="px-6 py-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {loading ? (
                    <tr><td colSpan={3} className="px-6 py-12 text-center text-gray-500"><Loader2 className="animate-spin mx-auto mb-2" size={24} />Cargando...</td></tr>
                  ) : owners.length === 0 ? (
                    <tr><td colSpan={3} className="px-6 py-12 text-center text-gray-500">No hay empresas registradas.</td></tr>
                  ) : (
                    owners.map((owner) => (
                      <tr key={owner.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                        <td className="px-6 py-4 font-bold text-gray-900 dark:text-white uppercase tracking-tight">{owner.name}</td>
                        <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-300">{owner.description}</td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-2">
                            <button onClick={() => handleEditOwner(owner)} className="text-blue-500 hover:text-blue-700 p-2 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"><Edit size={18} /></button>
                            <button onClick={() => handleDelete(owner.id)} className="text-red-500 hover:text-red-700 p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"><Trash2 size={18} /></button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input 
                  type="text" placeholder={`Buscar ${activeTab === 'vehicles' ? 'vehículos' : 'remolques'} por placa, marca o empresa...`} 
                  value={filterUnit} onChange={e => setFilterUnit(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 focus:ring-2 focus:ring-indigo-500 outline-none shadow-sm text-sm"
                />
              </div>

              <div className="flex items-center gap-2">
                <Building2 size={16} className="text-indigo-500 shrink-0" />
                <select
                  value={filterUnitOwnerId}
                  onChange={e => setFilterUnitOwnerId(e.target.value)}
                  className="rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm font-medium text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none shadow-sm"
                  title="Filtrar por Empresa Propietaria"
                >
                  <option value="all">Todas las empresas</option>
                  {[...owners].sort((a, b) => a.name.localeCompare(b.name)).map(o => (
                    <option key={o.id} value={String(o.id)}>{o.name}</option>
                  ))}
                  <option value="none">Sin empresa asignada</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {groupedDisplayUnits.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setExpandedUnitCompanies(new Set(groupedDisplayUnits.map(([name]) => name)))}
                    className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 cursor-pointer"
                  >
                    Expandir todas
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedUnitCompanies(new Set())}
                    className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 cursor-pointer"
                  >
                    Colapsar todas
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleExportUnitsExcel}
                disabled={displayUnits.length === 0}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
                title="Exportar listado actual a Excel (.xls)"
              >
                <Download size={15} /> Exportar Excel
              </button>

              <button
                type="button"
                onClick={handlePrintUnitsList}
                disabled={displayUnits.length === 0}
                className="px-3.5 py-2 rounded-lg bg-gray-900 hover:bg-black dark:bg-indigo-600 dark:hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
                title="Imprimir listado agrupado por empresa"
              >
                <Printer size={15} /> Imprimir Listado
              </button>
            </div>
          </div>

          {showForm && (
            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-md border border-gray-100 dark:border-gray-700 mb-8 animate-in fade-in slide-in-from-top-4">
              <h2 className="text-xl font-semibold mb-6">{editingUnitId ? 'Editar' : 'Registrar Nuevo'} {activeTab === 'vehicles' ? 'Vehículo' : 'Remolque'}</h2>
              <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Placa / Matrícula</label>
              <input 
                type="text" required value={licensePlate} onChange={e => setLicensePlate(e.target.value)}
                className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Empresa Propietaria (Opcional)</label>
              <select 
                value={fleetOwnerId} onChange={e => setFleetOwnerId(e.target.value)}
                className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none text-gray-900 dark:text-white dark:bg-gray-800"
              >
                <option value="">Ninguna (Propio de esta sucursal)</option>
                {owners.map(o => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
            </div>
            
            {activeTab === 'vehicles' ? (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Marca</label>
                  <input type="text" required value={brand} onChange={e => setBrand(e.target.value)} className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Modelo</label>
                  <input type="text" required value={model} onChange={e => setModel(e.target.value)} className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Año</label>
                  <input type="number" required min="1950" max={new Date().getFullYear() + 1} value={year} onChange={e => setYear(parseInt(e.target.value))} className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none" />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tipo de Remolque</label>
                  <select required value={type} onChange={e => setType(e.target.value)} className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none text-gray-900 dark:text-white dark:bg-gray-800">
                    <option value="">Seleccione tipo...</option>
                    <option value="Cisterna">Cisterna</option>
                    <option value="Plataforma">Plataforma</option>
                    <option value="Furgón">Furgón</option>
                    <option value="Refrigerado">Refrigerado</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Cant. Ejes</label>
                  <input type="number" required min="1" max="10" value={axlesCount} onChange={e => setAxlesCount(parseInt(e.target.value))} className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none" />
                </div>
              </>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Kilometraje Actual (km)</label>
              <input type="number" required min="0" step="0.1" value={currentMileage} onChange={e => setCurrentMileage(parseFloat(e.target.value))} className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Ciclo de Mant. (km)</label>
              <input type="number" required min="1000" step="1000" value={maintenanceInterval} onChange={e => setMaintenanceInterval(parseInt(e.target.value))} className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none" />
            </div>
            <div className={`flex items-end ${activeTab === 'trailers' ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
              <button type="submit" className="ml-auto bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-2 rounded-md font-medium transition-colors">Guardar</button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4">
        {loading ? (
          <div className="py-12 text-center text-gray-500">
            <Loader2 className="animate-spin mx-auto mb-2" size={24} />
            Cargando...
          </div>
        ) : groupedDisplayUnits.length === 0 ? (
          <div className="py-12 text-center text-gray-500">No hay registros que coincidan.</div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {groupedDisplayUnits.map(([companyName, companyUnits]) => {
              const isExpanded = Boolean(filterUnit.trim()) || expandedUnitCompanies.has(companyName);
              return (
                <div key={companyName} className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleUnitCompany(companyName)}
                    className="w-full flex items-center justify-between gap-2 p-4 bg-gray-50 dark:bg-gray-900/50 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-left font-bold text-gray-900 dark:text-white cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                      <Building2 size={18} className="text-indigo-500" />
                      <span>{companyName}</span>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                      {companyUnits.length} {activeTab === 'vehicles' ? (companyUnits.length === 1 ? 'vehículo' : 'vehículos') : (companyUnits.length === 1 ? 'remolque' : 'remolques')}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="overflow-x-auto bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-gray-50/70 dark:bg-gray-900/30 border-b border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-500 uppercase tracking-wider">
                            <th className="px-6 py-3">Unidad</th>
                            <th className="px-6 py-3">Kilometraje</th>
                            <th className="px-6 py-3">Salud Mecánica</th>
                            <th className="px-6 py-3 text-right">Acciones</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                          {companyUnits.map((unit: any) => {
                            const status = getMaintenanceStatus(unit.currentMileage, unit.lastMaintenanceMileage || unit.currentMileage, unit.maintenanceInterval || (activeTab === 'vehicles' ? 10000 : 15000));
                            return (
                              <tr key={unit.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                                <td className="px-6 py-4">
                                  <div className="font-bold text-gray-900 dark:text-white uppercase tracking-tight">{unit.licensePlate}</div>
                                  <div className="text-xs text-gray-500 font-medium">
                                    {activeTab === 'vehicles' ? `${unit.brand} ${unit.model} (${unit.year})` : `${unit.type} - ${unit.axlesCount} Ejes`}
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="font-semibold text-gray-900 dark:text-gray-200">{unit.currentMileage.toLocaleString()} km</div>
                                  <div className="text-[10px] text-gray-400 uppercase font-bold">Total Acumulado</div>
                                </td>
                                <td className="px-6 py-4">
                                  <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border border-current/10 ${status.color}`}>
                                    {status.icon}{status.label}
                                  </div>
                                  <div className="text-[10px] text-gray-500 mt-1 font-medium italic">{status.detail}</div>
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <div className="flex justify-end gap-2">
                                    <Link to={`/fleet/${activeTab === 'vehicles' ? 'vehicle' : 'trailer'}/${unit.id}`} className="bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 p-2 rounded-lg transition-colors flex items-center gap-2 text-xs font-bold">
                                      <History size={16} /> <span className="hidden md:inline">Expediente</span>
                                    </Link>
                                    <button onClick={() => handleEditUnit(unit)} className="text-blue-500 hover:text-blue-700 p-2 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors">
                                      <Edit size={18} />
                                    </button>
                                    <button onClick={() => handleDelete(unit.id)} className="text-red-500 hover:text-red-700 p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                                      <Trash2 size={18} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
}


