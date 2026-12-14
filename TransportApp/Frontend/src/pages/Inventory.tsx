import api from '../lib/api';
import { useEffect, useState, useMemo } from 'react';
import { PackageOpen, FileUp, Download, Plus, Loader2, Trash2, AlertTriangle, FileClock, X, ArrowUpRight, ArrowDownRight, Search, Printer, MapPin, TrendingUp, QrCode, ArrowUpDown, ArrowUp, ArrowDown, Filter } from 'lucide-react';
import toast from 'react-hot-toast';
import { inventoryService } from '../services/inventoryService';
import type { SparePart, SparePartUnit } from '../types/inventory';
import { formatSparePartName, formatSparePartStock, formatSpanishNumber } from '../types/inventory';
import { useAuthStore } from '../store/authStore';
import { QrLabelPrintModal } from '../components/QrLabelPrintModal';

export default function Inventory() {
  const [spareParts, setSpareParts] = useState<SparePart[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [sparePartUnits, setSparePartUnits] = useState<SparePartUnit[]>([]);
  const [multiUnit, setMultiUnit] = useState(false);
  const [newUnitId, setNewUnitId] = useState(0);
  const [newUnitEquiv, setNewUnitEquiv] = useState('');
  const [newUnitIsPrimary, setNewUnitIsPrimary] = useState(false);
  const [newUnitIsInverse, setNewUnitIsInverse] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [rackFilter, setRackFilter] = useState<string>('all');
  const [stockQtyFilter, setStockQtyFilter] = useState<'all' | 'with_stock' | 'zero' | 'low' | 'gte' | 'lte' | 'eq'>('all');
  const [stockQtyValue, setStockQtyValue] = useState<string>('');
  const [sortBy, setSortBy] = useState<'code' | 'name' | 'rack' | 'stock' | 'cost'>('code');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const normalizeInvText = (val?: string | number | null) =>
    String(val ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  
  // Form state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [itemType, setItemType] = useState('Producto');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [presentation, setPresentation] = useState('');
  const [unitOfMeasureId, setUnitOfMeasureId] = useState<number>(0);
  const [categoryId, setCategoryId] = useState<number>(0);
  const [lifeSpanKm, setLifeSpanKm] = useState<number | ''>('');
  const [lifeSpanMonths, setLifeSpanMonths] = useState<number | ''>('');
  const [registrationDate, setRegistrationDate] = useState(() => new Date().toISOString().split('T')[0]);

  const [categories, setCategories] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  
  const [warehouseId, setWarehouseId] = useState<number>(0);
  const [locationId, setLocationId] = useState<number>(0);

  // Kardex details
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyPart, setHistoryPart] = useState<SparePart | null>(null);
  const [historyData, setHistoryData] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const { selectedCompany } = useAuthStore();
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrSelectedPart, setQrSelectedPart] = useState<SparePart | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);

  const [printFilters, setPrintFilters] = useState({
    warehouseFrom: '',
    warehouseTo: '',
    rackFrom: '',
    rackTo: '',
    stockFilter: 'all'
  });

  const catalogRacks = useMemo(() => {
    const set = new Set<string>();
    spareParts.forEach(p => {
      const loc = p.location?.name?.trim();
      if (loc) set.add(loc);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [spareParts]);

  const hasActiveCatalogFilters = Boolean(
    searchTerm.trim() ||
    rackFilter !== 'all' ||
    stockQtyFilter !== 'all'
  );

  const clearCatalogFilters = () => {
    setSearchTerm('');
    setRackFilter('all');
    setStockQtyFilter('all');
    setStockQtyValue('');
  };

  const handleSortColumn = (col: 'code' | 'name' | 'rack' | 'stock' | 'cost') => {
    if (sortBy === col) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'stock' || col === 'cost' ? 'desc' : 'asc');
    }
  };

  const filteredParts = useMemo(() => {
    const searchTokens = normalizeInvText(searchTerm).split(/\s+/).filter(Boolean);
    const parsedTargetQty = parseFloat(stockQtyValue.replace(',', '.'));
    const hasNumericTarget = !isNaN(parsedTargetQty);

    const list = spareParts.filter(part => {
      // 1. Text search (multi-word, accent-insensitive)
      if (searchTokens.length > 0) {
        const haystack = normalizeInvText(
          `${part.code} ${formatSparePartName(part)} ${part.name} ${part.brand || ''} ${part.model || ''} ${part.location?.name || ''} ${part.warehouse?.name || ''} ${part.category?.name || ''}`
        );
        if (!searchTokens.every(t => haystack.includes(t))) return false;
      }

      // 2. Rack / Location filter
      if (rackFilter !== 'all') {
        const partRack = part.location?.name?.trim() || '';
        if (rackFilter === 'none') {
          if (partRack !== '') return false;
        } else if (partRack !== rackFilter) {
          return false;
        }
      }

      // 3. Stock Quantity filter
      if (stockQtyFilter !== 'all') {
        const qty = Number(part.stockQuantity ?? 0);
        if (stockQtyFilter === 'with_stock' && !(qty > 0)) return false;
        if (stockQtyFilter === 'zero' && qty !== 0) return false;
        if (stockQtyFilter === 'low' && !(qty > 0 && qty <= 5)) return false;
        if (stockQtyFilter === 'gte' && hasNumericTarget && !(qty >= parsedTargetQty)) return false;
        if (stockQtyFilter === 'lte' && hasNumericTarget && !(qty <= parsedTargetQty)) return false;
        if (stockQtyFilter === 'eq' && hasNumericTarget && qty !== parsedTargetQty) return false;
      }

      return true;
    });

    // 4. Column Sorting
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortBy === 'stock') {
        return (Number(a.stockQuantity ?? 0) - Number(b.stockQuantity ?? 0)) * dir;
      }
      if (sortBy === 'cost') {
        return (Number(a.unitCost ?? 0) - Number(b.unitCost ?? 0)) * dir;
      }
      if (sortBy === 'rack') {
        const ra = (a.location?.name || '').trim();
        const rb = (b.location?.name || '').trim();
        if (!ra && !rb) return 0;
        if (!ra) return 1;
        if (!rb) return -1;
        return ra.localeCompare(rb, 'es', { numeric: true }) * dir;
      }
      if (sortBy === 'name') {
        return formatSparePartName(a).localeCompare(formatSparePartName(b), 'es', { numeric: true }) * dir;
      }
      // default: code
      return (a.code || '').localeCompare(b.code || '', 'es', { numeric: true }) * dir;
    });
  }, [spareParts, searchTerm, rackFilter, stockQtyFilter, stockQtyValue, sortBy, sortDir]);

  const fetchSparePartsAndCategories = async () => {
    try {
      setLoading(true);
      const [partsData, catData, unitsData, whData] = await Promise.all([
         inventoryService.getSpareParts(),
         import('../services/sparePartCategoriesService').then(m => m.sparePartCategoriesService.getCategories()),
         import('../services/unitsOfMeasureService').then(m => m.unitsOfMeasureService.getUnits()),
         import('../services/warehouseService').then(m => m.warehouseService.getWarehouses())
      ]);
      setSpareParts(partsData);
      setCategories(catData);
      setUnits(unitsData);
      setWarehouses(whData);
      if (catData.length > 0) setCategoryId(catData[0].id);
      if (unitsData.length > 0) setUnitOfMeasureId(unitsData[0].id);
      if (whData.length > 0) {
        setWarehouseId(whData[0].id);
        fetchLocations(whData[0].id);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchLocations = async (wId: number) => {
    try {
      const locData = await import('../services/locationService').then(m => m.locationService.getLocations(wId));
      setLocations(locData);
      if (locData.length > 0) setLocationId(locData[0].id);
      else setLocationId(0);
    } catch (error) {
      console.error('Error fetching locations:', error);
    }
  };

  useEffect(() => {
    if (warehouseId > 0) {
      fetchLocations(warehouseId);
    }
  }, [warehouseId]);

  useEffect(() => {
    fetchSparePartsAndCategories();
  }, []);

  const handleDownloadTemplate = async () => {
    try {
      const response = await api.get('/spareparts/export-template', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'Plantilla_Catalogo_Articulos.xlsx');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error(e);
      toast.error('Error al descargar la plantilla');
    }
  };

  const handleImport = async () => {
    if (!importFile) return;
    setImporting(true);
    try {
      const formData = new FormData();
      formData.append('file', importFile);
      const res = await api.post('/spareparts/import', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      setShowImportModal(false);
      setImportFile(null);
      await fetchSparePartsAndCategories();
      toast.success(res.data?.message || 'Inventario importado exitosamente.');
    } catch (error) {
      console.error(error);
      toast.error('Hubo un error importando el archivo.');
    } finally {
      setImporting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: any = {
        itemType,
        code: editingId ? code : '',
        name,
        brand,
        model,
        presentation,
        estimatedLifeSpanKm: lifeSpanKm === '' ? undefined : Number(lifeSpanKm),
        estimatedLifeSpanMonths: lifeSpanMonths === '' ? undefined : Number(lifeSpanMonths),
        registrationDate: new Date(registrationDate).toISOString(),
        isActive: true, sparePartUnits: multiUnit ? sparePartUnits : []
      };
      if (categoryId > 0) payload.categoryId = categoryId;
      if (unitOfMeasureId > 0) payload.unitOfMeasureId = unitOfMeasureId;
      if (warehouseId > 0) payload.warehouseId = warehouseId;
      if (locationId > 0) payload.locationId = locationId;
      
      if (editingId) {
         payload.id = editingId;
         const existingPart = spareParts.find(p => p.id === editingId);
         if (existingPart) {
            payload.stockQuantity = existingPart.stockQuantity;
            payload.unitCost = existingPart.unitCost;
         }
         await inventoryService.updateSparePart(editingId, payload as any);
      } else {
         payload.stockQuantity = 0;
         payload.unitCost = 0;
         const created = await inventoryService.createSparePart(payload);
         payload.id = created.id;
      }

      if (imageFile && payload.id) {
         await inventoryService.uploadImage(payload.id, imageFile);
      }

      toast.success(editingId ? 'Componente actualizado' : 'Componente registrado');
      setShowForm(false);
      resetForm();
      fetchSparePartsAndCategories();
    } catch (error: any) {
      console.error('Error saving item:', error);
      alert('Error al guardar el componente: ' + (error.response?.data?.message || error.response?.data || error.message));
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm('¿Estás seguro de que deseas eliminar este repuesto?')) {
      try {
        await inventoryService.deleteSparePart(id);
        toast.success('Componente eliminado');
        fetchSparePartsAndCategories();
      } catch (error: any) {
        console.error('Error al eliminar repuesto:', error);
        alert('Error al eliminar: ' + (error.response?.data?.message || error.message));
      }
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setImageFile(null);
    setPreviewUrl(null);
    setItemType('Producto');
    setCode('');
    setName('');
    setBrand('');
    setModel('');
    setPresentation('');
    if (units.length > 0) setUnitOfMeasureId(units[0].id);
    else setUnitOfMeasureId(0);
    if (categories.length > 0) setCategoryId(categories[0].id);
    else setCategoryId(0);
    if (warehouses.length > 0) setWarehouseId(warehouses[0].id);
    else setWarehouseId(0);
    if (locations.length > 0) setLocationId(locations[0].id);
    else setLocationId(0);
    setLifeSpanKm('');
    setLifeSpanMonths('');
    setRegistrationDate(new Date().toISOString().split('T')[0]);

    setSparePartUnits([]);
    setMultiUnit(false);
    setNewUnitId(0);
    setNewUnitEquiv('');
    setNewUnitIsPrimary(false);
    setNewUnitIsInverse(false);

  };

  const handleEdit = (part: SparePart) => {
     setEditingId(part.id);
     setItemType(part.itemType || 'Producto');
     setCode(part.code);
     setName(part.name);
    setBrand(part.brand || '');
    setModel(part.model || '');
    setPresentation(part.presentation || '');
     setUnitOfMeasureId(part.unitOfMeasureId || 0);
     setCategoryId(part.categoryId || 0);
     setWarehouseId(part.warehouseId || 0);
     setLocationId(part.locationId || 0);
     setLifeSpanKm(part.estimatedLifeSpanKm ?? '');
     setLifeSpanMonths(part.estimatedLifeSpanMonths ?? '');
     const dateStr = part.registrationDate ? new Date(part.registrationDate).toISOString().split('T')[0] : '';
     setRegistrationDate(dateStr && !dateStr.startsWith('0001') ? dateStr : new Date().toISOString().split('T')[0]);
     setImageFile(null);
     setPreviewUrl(part.imageUrl ? `http://localhost:5024${part.imageUrl}` : null);
     setShowForm(true);
    setSparePartUnits(part.sparePartUnits || []);
    setMultiUnit((part.sparePartUnits && part.sparePartUnits.length > 0) ? true : false);
  };

  const loadHistory = async (part: SparePart) => {
    setHistoryPart(part);
    setShowHistoryModal(true);
    setHistoryLoading(true);
    try {
      const data = await inventoryService.getSparePartHistory(part.id);
      setHistoryData(data);
    } catch (error) {
      console.error('Error loading history:', error);
    } finally {
      setHistoryLoading(false);
    }
  };
  const printableParts = spareParts.filter(part => {
    const warehouse = part.warehouse?.name || 'Sin Almacén';
    const rack = part.location?.name || 'Sin Rack';
    const stock = part.stockQuantity || 0;

    const matchesWarehouse = (!printFilters.warehouseFrom || warehouse >= printFilters.warehouseFrom) &&
                             (!printFilters.warehouseTo || warehouse <= printFilters.warehouseTo);
    
    const matchesRack = (!printFilters.rackFrom || rack >= printFilters.rackFrom) &&
                        (!printFilters.rackTo || rack <= printFilters.rackTo);

    const matchesStock = printFilters.stockFilter === 'all' ? true :
                         printFilters.stockFilter === 'greater' ? stock > 0 :
                         printFilters.stockFilter === 'equal' ? stock === 0 : true;

    return matchesWarehouse && matchesRack && matchesStock;
  });

  const totalItemsPrint = printableParts.length;
  const totalValuePrint = printableParts.reduce((sum, part) => sum + ((part.stockQuantity || 0) * (part.unitCost || 0)), 0);

  const groupedParts = printableParts.reduce((acc, part) => {
    const locName = part.warehouse?.name || 'Sin Almacén';
    const rackName = part.location?.name || 'Sin Rack';
    const key = `Ubicación: ${locName} (${rackName})`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(part);
    return acc;
  }, {} as Record<string, SparePart[]>);

  const uniqueWarehouses = Array.from(new Set(spareParts.map(p => p.warehouse?.name || 'Sin Almacén'))).sort();
  const uniqueRacks = Array.from(new Set(spareParts.map(p => p.location?.name || 'Sin Rack'))).sort();

  return (
    <>
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 print:hidden">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <PackageOpen className="text-amber-500" size={32} />
            Catálogo de Repuestos
          </h1>
          <p className="text-gray-500 mt-1">Configura la vida útil para el mantenimiento predictivo.</p>
        </div>
        <div className="flex gap-2">

                        <button 
              onClick={handleDownloadTemplate}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-100 text-emerald-700 rounded-lg hover:bg-emerald-200 transition-colors border border-emerald-200 shadow-sm"
            >
              <Download size={20} />
              Descargar Plantilla
            </button>
            <button 
              onClick={() => setShowImportModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
            >
              <FileUp size={20} />
              Importar Excel
            </button>

          <button 
            onClick={() => {
              setQrSelectedPart(null);
              setShowQrModal(true);
            }}
            className="bg-gray-900 hover:bg-black dark:bg-amber-500 dark:hover:bg-amber-600 text-white dark:text-gray-950 px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition-colors shadow-sm cursor-pointer"
            title="Generar e imprimir etiquetas QR (6,40 cm x 3,80 cm - 15 por hoja)"
          >
            <QrCode size={19} />
            Etiquetas QR
          </button>
          <button 
            onClick={() => setShowPrintModal(true)}
            className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors shadow-sm"
          >
            <Printer size={20} />
            Imprimir Reporte
          </button>
          <button 
            onClick={() => {
               if(showForm) {
                 setShowForm(false);
                 resetForm();
               } else {
                 resetForm();
                 setShowForm(true);
               }
            }}
            className="bg-amber-500 hover:bg-amber-600 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors shadow-sm"
          >
            <Plus size={20} />
            {showForm ? 'Cancelar' : 'Añadir Repuesto'}
          </button>
        </div>
      </div>

      {showForm && <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-md border border-gray-100 dark:border-gray-700 mb-8 animate-in fade-in slide-in-from-top-4">
            <h2 className="text-xl font-semibold mb-6 text-amber-600 dark:text-amber-500 flex items-center gap-2">
              {editingId ? 'Editar Componente' : 'Registrar Nuevo Componente'}
            </h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tipo de Artículo</label>
              <select 
                value={itemType} onChange={e => setItemType(e.target.value)}
                className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-white dark:bg-gray-800 focus:ring-2 focus:ring-amber-500 outline-none"
              >
                <option value="Producto">Producto (Control de Stock)</option>
                <option value="Servicio">Servicio (Mano de obra, etc.)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Código SSR <span className="text-gray-400 font-normal text-xs">(Automático)</span>
              </label>
              <input 
                type="text" 
                readOnly 
                disabled
                value={editingId ? code : 'Auto-generado por el sistema'} 
                className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 cursor-not-allowed outline-none select-none font-mono"
                placeholder="Auto-generado por el sistema"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Fecha de Registro</label>
              <input 
                type="date" required
                value={registrationDate} onChange={e => setRegistrationDate(e.target.value)}
                className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-transparent focus:ring-2 focus:ring-amber-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nombre del Repuesto</label>
              <input 
                type="text" required
                value={name} onChange={e => setName(e.target.value)}
                className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-transparent focus:ring-2 focus:ring-amber-500 outline-none"
                placeholder="ej. Filtro de Aceite Sintético Avanzado"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Marca <span className="text-gray-400 font-normal text-xs">(Opcional)</span></label>
              <input 
                type="text" value={brand} onChange={e => setBrand(e.target.value)}
                className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                placeholder="Ej. Caterpillar, Bosch..."
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Modelo <span className="text-gray-400 font-normal text-xs">(Opcional)</span></label>
              <input 
                type="text" value={model} onChange={e => setModel(e.target.value)}
                className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                placeholder="Ej. F-150, T680..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Presentación <span className="text-gray-400 font-normal text-xs">(Opcional)</span></label>
              <input 
                type="text" value={presentation} onChange={e => setPresentation(e.target.value)}
                className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                placeholder="Ej. Pote 1L, Caja 12 uds..."
              />
            </div>

            
                        <div className="lg:col-span-3 border border-gray-200 dark:border-gray-700 rounded-lg p-4 bg-gray-50 dark:bg-gray-800/50">
              <div className="flex items-center gap-6 mb-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" name="multiUnit" checked={!multiUnit} onChange={() => setMultiUnit(false)} className="text-amber-500 focus:ring-amber-500" />
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Maneja Unidad Primaria</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" name="multiUnit" checked={multiUnit} onChange={() => setMultiUnit(true)} className="text-amber-500 focus:ring-amber-500" />
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Maneja Unidad Primaria y Alternas</span>
                </label>
              </div>

              {!multiUnit ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Unidad de Medida Primaria</label>
                  <select 
                      value={unitOfMeasureId} onChange={e => setUnitOfMeasureId(Number(e.target.value))} required
                      className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none max-w-sm"
                    >
                      <option value={0} disabled>Seleccione una unidad</option>
                      {units.map(u => <option key={u.id} value={u.id}>{u.name} ({u.abbreviation})</option>)}
                  </select>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="border border-gray-200 dark:border-gray-700 rounded-md overflow-hidden bg-white dark:bg-gray-900">
                    <table className="w-full text-sm text-left">
                       <thead className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                          <tr>
                             <th className="px-3 py-2">Unidad</th>
                             <th className="px-3 py-2">Descripción</th>
                             <th className="px-3 py-2 text-center">Primaria</th>
                             <th className="px-3 py-2 text-center">Equivalencia</th>
                             <th className="px-3 py-2 text-center">Inversa</th>
                             <th className="px-3 py-2 text-center">Acción</th>
                          </tr>
                       </thead>
                       <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                          {sparePartUnits.map((su, idx) => {
                             const uom = units.find(u => u.id === su.unitOfMeasureId);
                             return (
                               <tr key={idx} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                                  <td className="px-3 py-2 font-medium">{uom?.abbreviation}</td>
                                  <td className="px-3 py-2">{uom?.name}</td>
                                  <td className="px-3 py-2 text-center">
                                     <input type="checkbox" checked={su.isPrimary} readOnly className="rounded text-amber-500 focus:ring-amber-500 pointer-events-none"/>
                                  </td>
                                  <td className="px-3 py-2 text-center">{su.equivalence}</td>
                                  <td className="px-3 py-2 text-center">
                                     <input type="checkbox" checked={su.isInverse} readOnly className="rounded text-amber-500 focus:ring-amber-500 pointer-events-none"/>
                                  </td>
                                  <td className="px-3 py-2 text-center">
                                     <button type="button" onClick={() => {
                                        const newUnits = [...sparePartUnits];
                                        newUnits.splice(idx, 1);
                                        setSparePartUnits(newUnits);
                                     }} className="text-red-500 hover:text-red-700">
                                        <X size={16}/>
                                     </button>
                                  </td>
                               </tr>
                             );
                          })}
                          {sparePartUnits.length === 0 && (
                            <tr><td colSpan={6} className="px-3 py-4 text-center text-gray-500">No hay unidades agregadas</td></tr>
                          )}
                       </tbody>
                    </table>
                  </div>

                  <div className="bg-gray-100 dark:bg-gray-800 p-3 rounded-md border border-gray-200 dark:border-gray-700">
                     <h4 className="text-sm font-semibold mb-3 text-gray-700 dark:text-gray-300">Agregar Unidad Alterna</h4>
                     <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
                        <div className="sm:col-span-2">
                           <label className="block text-xs font-medium text-gray-500 mb-1">Unidad</label>
                           <select 
                              value={newUnitId} onChange={e => setNewUnitId(Number(e.target.value))}
                              className="w-full rounded border border-gray-300 dark:border-gray-600 px-2 py-1.5 text-sm bg-white dark:bg-gray-900 focus:ring-1 focus:ring-amber-500 outline-none"
                            >
                              <option value={0} disabled>Seleccione...</option>
                              {units.map(u => <option key={u.id} value={u.id}>{u.name} ({u.abbreviation})</option>)}
                           </select>
                        </div>
                        <div>
                           <label className="block text-xs font-medium text-gray-500 mb-1">Equivalencia</label>
                           <input type="number" min="0" step="0.01" value={newUnitEquiv} onChange={e => setNewUnitEquiv(e.target.value)}
                              className="w-full rounded border border-gray-300 dark:border-gray-600 px-2 py-1.5 text-sm bg-white dark:bg-gray-900 focus:ring-1 focus:ring-amber-500 outline-none"
                           />
                        </div>
                        <div className="flex flex-col gap-2 pb-1.5">
                           <label className="flex items-center gap-1 cursor-pointer">
                              <input type="checkbox" checked={newUnitIsPrimary} onChange={e => setNewUnitIsPrimary(e.target.checked)} className="rounded text-amber-500 focus:ring-amber-500"/>
                              <span className="text-xs text-gray-700 dark:text-gray-300">Primaria</span>
                           </label>
                           <label className="flex items-center gap-1 cursor-pointer">
                              <input type="checkbox" checked={newUnitIsInverse} onChange={e => setNewUnitIsInverse(e.target.checked)} className="rounded text-amber-500 focus:ring-amber-500"/>
                              <span className="text-xs text-gray-700 dark:text-gray-300">Inversa</span>
                           </label>
                        </div>
                        <div>
                           <button type="button" onClick={() => {
                              if (newUnitId > 0 && newUnitEquiv !== '') {
                                 setSparePartUnits([...sparePartUnits, {
                                    unitOfMeasureId: newUnitId,
                                    equivalence: Number(newUnitEquiv),
                                    isPrimary: newUnitIsPrimary,
                                    isInverse: newUnitIsInverse
                                 }]);
                                 setNewUnitId(0);
                                 setNewUnitEquiv('');
                                 setNewUnitIsPrimary(false);
                                 setNewUnitIsInverse(false);
                              }
                           }} className="w-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 py-1.5 rounded text-sm font-medium transition-colors">
                              Agregar
                           </button>
                        </div>
                     </div>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Categoría</label>
              <select 
                  value={categoryId} onChange={e => setCategoryId(Number(e.target.value))} required
                  className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                >
                  <option value={0} disabled>Seleccione una categoría</option>
                  {categories.length === 0 && <option value="0" className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">Sin Categorías</option>}
                  {categories.map(c => <option key={c.id} value={c.id} className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">{c.name}</option>)}
                </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Almacén</label>
              <select 
                  value={warehouseId} onChange={e => setWarehouseId(Number(e.target.value))}
                  className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                >
                  <option value={0} disabled>Seleccione un almacén</option>
                  {warehouses.length === 0 && <option value="0" className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">Sin Almacenes</option>}
                  {warehouses.map(w => <option key={w.id} value={w.id} className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">{w.name}</option>)}
                </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Ubicación (Rack/Estante)</label>
              <select 
                  value={locationId} onChange={e => setLocationId(Number(e.target.value))}
                  className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                >
                  <option value={0} disabled>Seleccione una ubicación</option>
                  {locations.length === 0 && <option value="0" className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">Sin Ubicaciones</option>}
                  {locations.map(l => <option key={l.id} value={l.id} className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">{l.name}</option>)}
                </select>
            </div>
            
            {/* Predictive Maintenance Fields */}
            <div className="bg-amber-50 dark:bg-amber-900/10 p-4 rounded-lg border border-amber-200 dark:border-amber-700/50 relative">
               <label className="block text-sm font-semibold text-amber-700 dark:text-amber-400 mb-2 flex items-center gap-2">
                 <AlertTriangle size={16} /> Vida Útil Estimada (KM)
               </label>
               <input 
                 type="number" min="0" step="1"
                 value={lifeSpanKm} onChange={e => setLifeSpanKm(e.target.value === '' ? '' : parseInt(e.target.value))}
                 className="w-full rounded-md border border-amber-300 dark:border-amber-600 px-3 py-2 bg-white dark:bg-gray-900 focus:ring-2 focus:ring-amber-500 outline-none"
                 placeholder="Opcional. ej. 15000"
               />
               <p className="text-xs text-amber-600 dark:text-amber-500 mt-2">Se usará para alertar sobre próximos cambios.</p>
            </div>

            <div className="bg-amber-50 dark:bg-amber-900/10 p-4 rounded-lg border border-amber-200 dark:border-amber-700/50 relative">
               <label className="block text-sm font-semibold text-amber-700 dark:text-amber-400 mb-2 flex items-center gap-2">
                 <AlertTriangle size={16} /> Vida Útil Estimada (Meses)
               </label>
               <input 
                 type="number" min="0" step="1"
                 value={lifeSpanMonths} onChange={e => setLifeSpanMonths(e.target.value === '' ? '' : parseInt(e.target.value))}
                 className="w-full rounded-md border border-amber-300 dark:border-amber-600 px-3 py-2 bg-white dark:bg-gray-900 focus:ring-2 focus:ring-amber-500 outline-none"
                 placeholder="Opcional. ej. 6"
               />
               <p className="text-xs text-amber-600 dark:text-amber-500 mt-2">Desechable por tiempo caducado.</p>
            </div>

            <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border border-gray-200 dark:border-gray-700/50 relative">
               <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Imagen Referencial</label>
               {previewUrl && (
                  <div className="mb-3">
                     <img src={previewUrl} alt="Preview" className="h-32 w-32 object-cover rounded-md border border-gray-300" />
                  </div>
               )}
               <input 
                 type="file" accept="image/*"
                 onChange={e => {
                    if (e.target.files && e.target.files[0]) {
                       setImageFile(e.target.files[0]);
                       setPreviewUrl(URL.createObjectURL(e.target.files[0]));
                    }
                 }}
                 className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-amber-50 file:text-amber-700 hover:file:bg-amber-100"
               />
            </div>

            <div className="lg:col-span-3 flex justify-end mt-2">
              <button 
                type="submit"
                className="bg-amber-500 hover:bg-amber-600 text-white px-8 py-2 rounded-md font-medium transition-colors"
              >
                Guardar Repuesto en Catálogo
              </button>
            </div>
          </form>
        </div>
      }

      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm mb-6 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            {/* Buscador general */}
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={17} />
              <input
                type="text"
                placeholder="Buscar por código, nombre, marca, modelo o categoría..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-8 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none transition-all"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                  title="Limpiar búsqueda"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* Filtro por Rack / Ubicación */}
            <div className="flex items-center gap-1.5">
              <MapPin size={15} className="text-amber-500 shrink-0" />
              <select
                value={rackFilter}
                onChange={e => setRackFilter(e.target.value)}
                className="bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white font-medium focus:ring-2 focus:ring-amber-500 outline-none min-w-[180px]"
                title="Filtrar por Rack / Ubicación"
              >
                <option value="all">Todos los Racks</option>
                {catalogRacks.map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
                <option value="none">Sin rack asignado</option>
              </select>
            </div>

            {/* Filtro por Cantidad / Stock */}
            <div className="flex items-center gap-1.5">
              <Filter size={15} className="text-emerald-500 shrink-0" />
              <select
                value={stockQtyFilter}
                onChange={e => setStockQtyFilter(e.target.value as any)}
                className="bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white font-medium focus:ring-2 focus:ring-amber-500 outline-none"
                title="Filtrar por cantidad en stock"
              >
                <option value="all">Todas las cantidades</option>
                <option value="with_stock">Con existencia (&gt; 0)</option>
                <option value="zero">Agotados (= 0)</option>
                <option value="low">Stock bajo (1 a 5)</option>
                <option value="gte">Mayor o igual a (&ge;)</option>
                <option value="lte">Menor o igual a (&le;)</option>
                <option value="eq">Igual a (=)</option>
              </select>

              {(stockQtyFilter === 'gte' || stockQtyFilter === 'lte' || stockQtyFilter === 'eq') && (
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={stockQtyValue}
                  onChange={e => setStockQtyValue(e.target.value)}
                  placeholder="Cant."
                  className="w-24 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-2 text-sm font-bold text-gray-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                />
              )}
            </div>
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-3 text-sm text-gray-500 dark:text-gray-400">
            {hasActiveCatalogFilters && (
              <button
                type="button"
                onClick={clearCatalogFilters}
                className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <X size={14} /> Limpiar filtros
              </button>
            )}
            <span>
              Mostrando <span className="font-bold text-gray-900 dark:text-white">{filteredParts.length}</span> de{' '}
              <span className="font-bold text-gray-900 dark:text-white">{spareParts.length}</span> repuestos
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-500 uppercase tracking-wider select-none">
                <th className="px-6 py-4">Imagen</th>
                <th className="px-6 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSortColumn('code')}
                      className={`inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer ${sortBy === 'code' ? 'text-amber-600 dark:text-amber-400 font-bold' : ''}`}
                      title="Ordenar por Código"
                    >
                      Código
                      {sortBy === 'code' ? (sortDir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} className="opacity-50" />}
                    </button>
                    <span className="text-gray-300 dark:text-gray-600">/</span>
                    <button
                      type="button"
                      onClick={() => handleSortColumn('name')}
                      className={`inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer ${sortBy === 'name' ? 'text-amber-600 dark:text-amber-400 font-bold' : ''}`}
                      title="Ordenar por Nombre"
                    >
                      Nombre
                      {sortBy === 'name' ? (sortDir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} className="opacity-50" />}
                    </button>
                    <span className="text-gray-300 dark:text-gray-600">/</span>
                    <button
                      type="button"
                      onClick={() => handleSortColumn('rack')}
                      className={`inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer ${sortBy === 'rack' ? 'text-amber-600 dark:text-amber-400 font-bold' : ''}`}
                      title="Ordenar por Rack / Ubicación"
                    >
                      Rack
                      {sortBy === 'rack' ? (sortDir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} className="opacity-50" />}
                    </button>
                  </div>
                </th>
                <th className="px-6 py-4">
                  <button
                    type="button"
                    onClick={() => handleSortColumn('stock')}
                    className={`inline-flex items-center gap-1.5 hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer ${sortBy === 'stock' ? 'text-amber-600 dark:text-amber-400 font-bold' : ''}`}
                    title="Ordenar por Stock Físico"
                  >
                    Stock Físico (Pzas)
                    {sortBy === 'stock' ? (sortDir === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />) : <ArrowUpDown size={14} className="opacity-50" />}
                  </button>
                </th>
                <th className="px-6 py-4">
                  <button
                    type="button"
                    onClick={() => handleSortColumn('cost')}
                    className={`inline-flex items-center gap-1.5 hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer ${sortBy === 'cost' ? 'text-amber-600 dark:text-amber-400 font-bold' : ''}`}
                    title="Ordenar por Costo Promedio Unitario"
                  >
                    Costo Prom. Unit
                    {sortBy === 'cost' ? (sortDir === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />) : <ArrowUpDown size={14} className="opacity-50" />}
                  </button>
                </th>
                <th className="px-6 py-4">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                    <Loader2 className="animate-spin mx-auto mb-2" size={24} />
                    Cargando catálogo...
                  </td>
                </tr>
              ) : filteredParts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                    {hasActiveCatalogFilters ? 'No se encontraron repuestos que coincidan con los filtros aplicados.' : 'Catálogo vacío. Añade repuestos para activar las predicciones de mantenimiento.'}
                  </td>
                </tr>
              ) : (
                filteredParts.map((part) => (
                  <tr key={part.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors cursor-pointer group" onClick={() => loadHistory(part)}>
                    <td className="px-6 py-4">
                      {part.imageUrl ? (
                        <img src={`http://localhost:5024${part.imageUrl}`} alt={part.name} className="w-12 h-12 object-cover rounded-lg border border-gray-200" />
                      ) : (
                        <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 flex items-center justify-center rounded-lg border border-gray-200 dark:border-gray-600">
                          <PackageOpen className="text-gray-400" size={24} />
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        {part.code} 
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
                           {part.category?.name || 'Varios'}
                        </span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium ml-1 ${part.itemType === 'Servicio' ? 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-300' : 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300'}`}>
                           {part.itemType || 'Producto'}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-gray-900 dark:text-gray-100">{formatSparePartName(part)}</div>
                      {(part.warehouse || part.location) && (
                        <div className="text-xs text-amber-600 dark:text-amber-500 mt-1 flex items-center gap-1">
                          <PackageOpen size={12} />
                          {part.warehouse?.name || 'Sin almacén'} / {part.location?.name || 'Sin rack'}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {part.itemType === 'Servicio' ? (
                        <div className="text-2xl font-black text-purple-500">
                          N/A <span className="text-sm font-medium text-gray-500">Servicios</span>
                        </div>
                      ) : (() => {
                        const stockDisp = formatSparePartStock(part);
                        return (
                          <div className="flex flex-col">
                            <div className={`text-2xl font-black ${
                              part.stockQuantity > 5 ? 'text-emerald-600' :
                              part.stockQuantity > 0 ? 'text-amber-500' : 'text-red-500'
                            }`}>
                              {stockDisp.primaryQtyFormatted}{' '}
                              <span className="text-sm font-medium text-gray-500">
                                {stockDisp.primaryUnit || '-'}
                              </span>
                            </div>
                            {stockDisp.secondaryItems.length > 0 && (
                              <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
                                {stockDisp.secondaryItems.map(s => s.text).join(' • ')}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-6 py-4">
                       <span className="text-gray-800 dark:text-gray-200 font-medium text-lg">${part.unitCost.toFixed(2)}</span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3" onClick={e => e.stopPropagation()}>
                        {part.itemType !== 'Servicio' && (
                          <button
                            onClick={() => {
                              setQrSelectedPart(part);
                              setShowQrModal(true);
                            }}
                            className="text-gray-700 dark:text-amber-400 hover:text-black dark:hover:text-amber-300 px-2.5 py-1.5 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-900/20 border border-gray-200 dark:border-gray-700 transition-colors flex items-center gap-1.5 text-xs font-bold cursor-pointer"
                            title="Imprimir Etiqueta QR de este artículo"
                          >
                            <QrCode size={15} /> QR
                          </button>
                        )}
                        <button 
                          onClick={() => loadHistory(part)}
                          className="text-blue-600 hover:text-blue-800 p-2 rounded-full hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors flex items-center gap-2 text-sm font-medium"
                          title="Ver Movimientos (Kardex)"
                        >
                          <FileClock size={16} /> Kardex
                        </button>
                        <button 
                          onClick={() => handleEdit(part)}
                          className="text-amber-600 hover:text-amber-800 p-2 rounded-full hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors"
                          title="Editar Repuesto"
                        >
                           <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>
                        </button>
                        <button 
                          onClick={() => handleDelete(part.id)}
                          className="text-red-500 hover:text-red-700 p-2 rounded-full hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                          title="Eliminar repuesto"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Kardex Modal */}
      {showHistoryModal && historyPart && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
             
             {/* Header */}
             <div className="p-6 bg-gray-50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-700 flex justify-between items-start">
               <div>
                  <h3 className="text-2xl font-black text-gray-900 dark:text-white flex items-center gap-2">
                    <FileClock className="text-blue-500"/> Kardex de Inventario
                  </h3>
                  <p className="text-sm text-gray-500 mt-1">Historial del Componente <strong className="text-gray-800 dark:text-gray-200">{historyPart.code} - {formatSparePartName(historyPart)}</strong></p>
               </div>
               <button onClick={() => setShowHistoryModal(false)} className="text-gray-400 hover:text-red-500 p-2"><X size={24}/></button>
             </div>

             {/* Content / Body */}
             <div className="p-6 overflow-y-auto flex-1">
                <div className="grid grid-cols-2 gap-4 mb-6">
                   <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800 p-4 rounded-xl flex items-center justify-between gap-3">
                      <span className="text-emerald-800 dark:text-emerald-300 font-semibold text-sm">Stock Físico Actual:</span>
                      {(() => {
                        const stockDisp = formatSparePartStock(historyPart);
                        return (
                          <div className="text-right">
                            <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
                              {stockDisp.primaryText}
                            </div>
                            {stockDisp.secondaryItems.length > 0 && (
                              <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5">
                                {stockDisp.secondaryItems.map(s => s.text).join(' • ')}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                   </div>
                   <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 p-4 rounded-xl flex items-center justify-between">
                      <span className="text-blue-800 font-semibold text-sm">Costo Promedio Unitario:</span>
                      <span className="text-3xl font-black text-blue-600">${historyPart.unitCost.toFixed(2)}</span>
                   </div>
                </div>

                {historyLoading ? (
                   <div className="py-12 flex justify-center text-gray-400"><Loader2 className="animate-spin" size={32}/></div>
                ) : historyData.length === 0 ? (
                   <div className="py-12 text-center text-gray-500 border border-dashed rounded-xl border-gray-200 dark:border-gray-700">No hay movimientos registrados para este repuesto.</div>
                ) : (
                   <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                      <table className="w-full text-sm text-left">
                         <thead className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 uppercase font-bold text-xs">
                            <tr>
                               <th className="px-4 py-3">Fecha</th>
                               <th className="px-4 py-3">Tipo de Mov.</th>
                               <th className="px-4 py-3">Comprobante</th>
                               <th className="px-4 py-3">Origen / Destino</th>
                               <th className="px-4 py-3 text-right">Cantidad</th>
                               <th className="px-4 py-3 text-right">Costo C/U</th>
                            </tr>
                         </thead>
                         <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                            {historyData.map((mov, i) => (
                               <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 bg-white dark:bg-gray-900">
                                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-200">{new Date(mov.date).toLocaleDateString()}</td>
                                  <td className="px-4 py-3">
                                     {mov.type === 'ENTRADA' ? (
                                        <span className="inline-flex items-center gap-1 text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full text-xs font-bold"><ArrowDownRight size={14}/> ENTRADA</span>
                                     ) : (
                                        <span className="inline-flex items-center gap-1 text-rose-600 bg-rose-50 px-2.5 py-1 rounded-full text-xs font-bold"><ArrowUpRight size={14}/> SALIDA / CONSUMO</span>
                                     )}
                                  </td>
                                  <td className="px-4 py-3 text-gray-600">{mov.reference}</td>
                                  <td className="px-4 py-3 text-gray-600">{mov.source}</td>
                                  <td className={`px-4 py-3 text-right font-black ${mov.type === 'ENTRADA' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                     {mov.type === 'ENTRADA' ? '+' : '-'}{formatSpanishNumber(mov.quantity)}{mov.unitAbbreviation ? ` ${mov.unitAbbreviation}` : ''}
                                  </td>
                                  <td className="px-4 py-3 text-right text-gray-500 font-medium">
                                     {mov.type === 'ENTRADA' ? `$${mov.unitCost.toFixed(2)}` : '---'}
                                  </td>
                               </tr>
                            ))}
                         </tbody>
                      </table>
                   </div>
               )}
             </div>

          </div>
        </div>
      )}

      {/* Modal de Filtros para Impresión */}
      {showPrintModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Printer className="text-amber-500" size={24} /> Opciones de Reporte
              </h3>
              <button onClick={() => setShowPrintModal(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors">
                <X size={24} />
              </button>
            </div>
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Almacén (Desde)</label>
                  <select 
                    value={printFilters.warehouseFrom}
                    onChange={(e) => setPrintFilters({...printFilters, warehouseFrom: e.target.value})}
                    className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">Cualquiera</option>
                    {uniqueWarehouses.map(w => <option key={w} value={w}>{w}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Almacén (Hasta)</label>
                  <select 
                    value={printFilters.warehouseTo}
                    onChange={(e) => setPrintFilters({...printFilters, warehouseTo: e.target.value})}
                    className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">Cualquiera</option>
                    {uniqueWarehouses.map(w => <option key={w} value={w}>{w}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Rack (Desde)</label>
                  <select 
                    value={printFilters.rackFrom}
                    onChange={(e) => setPrintFilters({...printFilters, rackFrom: e.target.value})}
                    className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">Cualquiera</option>
                    {uniqueRacks.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Rack (Hasta)</label>
                  <select 
                    value={printFilters.rackTo}
                    onChange={(e) => setPrintFilters({...printFilters, rackTo: e.target.value})}
                    className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">Cualquiera</option>
                    {uniqueRacks.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Existencia</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'all', label: 'Todos' },
                    { id: 'greater', label: '> 0' },
                    { id: 'equal', label: '= 0' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setPrintFilters({...printFilters, stockFilter: opt.id})}
                      className={`px-3 py-2 text-xs font-bold rounded-lg border transition-all ${
                        printFilters.stockFilter === opt.id 
                        ? 'bg-amber-500 border-amber-500 text-white shadow-md' 
                        : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="p-6 bg-gray-50 dark:bg-gray-700/30 border-t border-gray-100 dark:border-gray-700 flex gap-3">
              <button 
                onClick={() => setShowPrintModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 font-bold text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                Cerrar
              </button>
              <button 
                onClick={() => {
                  setShowPrintModal(false);
                  setTimeout(() => window.print(), 100);
                }}
                className="flex-1 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-bold text-sm shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2"
              >
                <Printer size={18} /> Generar Reporte
              </button>
            </div>
          </div>
        </div>
      )}
    </div>

    {/* Reporte de Impresión (Solo visible al imprimir) */}
    <div className="hidden print:block bg-white text-black p-6 font-sans">
      <div className="flex justify-between items-center mb-6 border-b-2 border-gray-900 pb-4">
        <h1 className="text-3xl font-black text-black">Inventario Actual</h1>
        <div className="text-right text-sm">
          <p className="text-gray-800 font-bold">Fecha: {new Date().toLocaleDateString()}</p>
          <p className="text-gray-800 font-bold">Estado: <span className="text-black font-black">VERIFICADO</span></p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-white border border-gray-400 rounded-lg p-5 flex flex-col justify-center">
          <p className="text-gray-700 font-extrabold text-xs uppercase tracking-wider mb-1">Total de Artículos (SKUs)</p>
          <p className="text-3xl font-black text-black">{totalItemsPrint.toLocaleString()}</p>
        </div>
        <div className="bg-gray-100 border border-gray-400 rounded-lg p-5 flex flex-col justify-center text-black relative overflow-hidden">
          <p className="text-gray-700 font-extrabold text-xs uppercase tracking-wider mb-1 relative z-10">Valor Total de Inventario</p>
          <p className="text-3xl font-black text-black relative z-10">${totalValuePrint.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
        </div>
      </div>

      {Object.entries(groupedParts).map(([groupKey, parts]) => (
        <div key={groupKey} className="mb-8 page-break-inside-avoid">
          <div className="flex items-center gap-2 mb-3 justify-center relative">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-400"></div></div>
            <div className="relative bg-white px-4 text-black font-extrabold flex items-center gap-2 text-base uppercase tracking-wider">
              <MapPin size={18} /> {groupKey}
            </div>
          </div>
          <table className="w-full text-left border-collapse border border-gray-400">
            <thead>
              <tr className="bg-gray-100 text-xs font-extrabold text-black uppercase tracking-wider border-b border-gray-400">
                <th className="px-3 py-2.5 w-36 border-r border-gray-300">Código de Artículo</th>
                <th className="px-3 py-2.5 border-r border-gray-300">Nombre del Artículo</th>
                <th className="px-3 py-2.5 text-center w-24 border-r border-gray-300">Cantidad</th>
                <th className="px-3 py-2.5 text-right w-28 border-r border-gray-300">Costo Unitario</th>
                <th className="px-3 py-2.5 text-right w-32">Valor Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-300">
              {parts.map(part => {
                const total = (part.stockQuantity || 0) * (part.unitCost || 0);
                return (
                  <tr key={part.id} className="border-b border-gray-300">
                    <td className="px-3 py-2.5 font-mono font-bold text-black text-sm border-r border-gray-300">#{part.code}</td>
                    <td className="px-3 py-2.5 font-semibold text-black text-sm leading-snug break-words border-r border-gray-300">{formatSparePartName(part)}</td>
                    <td className="px-3 py-2.5 text-center border-r border-gray-300">
                       {(() => {
                         const stockDisp = formatSparePartStock(part);
                         return (
                           <div className="flex flex-col items-center">
                             <span className="inline-flex items-center justify-center min-w-[36px] px-2 py-0.5 rounded text-sm font-extrabold font-mono bg-gray-100 text-black border border-gray-400">
                               {stockDisp.primaryText}
                             </span>
                             {stockDisp.secondaryItems.length > 0 && (
                               <span className="text-[11px] font-bold text-gray-700 mt-0.5">
                                 {stockDisp.secondaryItems.map(s => s.text).join(' • ')}
                               </span>
                             )}
                           </div>
                         );
                       })()}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-gray-800 text-sm font-mono border-r border-gray-300">${(part.unitCost || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="px-3 py-2.5 text-right font-extrabold text-black text-sm font-mono">${total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
      
      <div className="mt-10 pt-4 border-t border-gray-400 text-xs text-gray-700 flex justify-between font-semibold">
         <span>© 2026 TransportApp • Reporte Oficial de Inventario</span>
         <div className="flex gap-4">
            <span className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-black"></div> ESTADO: VERIFICADO</span>
            <span className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-gray-600"></div> IMPRESO: {new Date().toLocaleTimeString()}</span>
         </div>
      </div>
    </div>

      <QrLabelPrintModal
        isOpen={showQrModal}
        onClose={() => {
          setShowQrModal(false);
          setQrSelectedPart(null);
        }}
        spareParts={spareParts}
        initialSelectedPart={qrSelectedPart}
        companyName={selectedCompany?.name || 'TRANSPORMETALS'}
      />

      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <FileUp className="text-emerald-500" />
                Importar Catálogo
              </h2>
              <button onClick={() => setShowImportModal(false)} className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">
                &times;
              </button>
            </div>
            <div className="p-6">
              <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
                Sube un archivo Excel (.xlsx) con las columnas: Código, Nombre, Tipo, Marca, Modelo, Categoría, Unidad, Almacén, Ubicación, Costo Unitario, Stock.
              </p>
              <input
                type="file"
                accept=".xlsx"
                onChange={e => setImportFile(e.target.files?.[0] || null)}
                className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100"
              />
            </div>
            <div className="p-6 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-3 bg-gray-50 dark:bg-gray-900">
              <button
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleImport}
                disabled={!importFile || importing}
                className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
              >
                {importing ? 'Importando...' : 'Importar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}




