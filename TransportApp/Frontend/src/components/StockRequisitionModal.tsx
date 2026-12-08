import React, { useEffect, useState } from 'react';
import { Package, Plus, Trash2, X, Loader2, Check, Wrench } from 'lucide-react';
import type { Mechanic, SparePart, UnitOfMeasure } from '../types';
import { formatSparePartName } from '../types';
import { staffService } from '../services/staffService';
import { inventoryService } from '../services/inventoryService';
import { unitsOfMeasureService } from '../services/unitsOfMeasureService';
import { purchasingService } from '../services/purchasingService';
import SparePartSelector from './SparePartSelector';

interface StockRequisitionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (count: number) => void;
}

interface StockReqLine {
  key: string;
  mode: 'catalog' | 'custom';
  sparePartId: number | '';
  partNameOrDescription: string;
  quantity: string;
  unitOfMeasureId: number | '';
  observations: string;
}

const createEmptyLine = (): StockReqLine => ({
  key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  mode: 'catalog',
  sparePartId: '',
  partNameOrDescription: '',
  quantity: '1',
  unitOfMeasureId: '',
  observations: ''
});

export default function StockRequisitionModal({ isOpen, onClose, onCreated }: StockRequisitionModalProps) {
  const [mechanics, setMechanics] = useState<Mechanic[]>([]);
  const [spareParts, setSpareParts] = useState<SparePart[]>([]);
  const [units, setUnits] = useState<UnitOfMeasure[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  const [mechanicId, setMechanicId] = useState<number | ''>('');
  const [generalNotes, setGeneralNotes] = useState('');
  const [lines, setLines] = useState<StockReqLine[]>([createEmptyLine()]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setMechanicId('');
    setGeneralNotes('');
    setLines([createEmptyLine()]);

    const loadRefs = async () => {
      try {
        setLoadingCatalog(true);
        const [mechsData, partsData, unitsData] = await Promise.all([
          staffService.getMechanics(),
          inventoryService.getSpareParts(),
          unitsOfMeasureService.getUnits()
        ]);
        setMechanics((mechsData || []).filter(m => m.isActive !== false));
        setSpareParts((partsData || []).filter(p => p.isActive !== false && p.itemType !== 'Servicio'));
        setUnits((unitsData || []).filter(u => u.isActive !== false));
      } catch (err) {
        console.error('Error loading stock requisition references:', err);
      } finally {
        setLoadingCatalog(false);
      }
    };
    loadRefs();
  }, [isOpen]);

  if (!isOpen) return null;

  const updateLine = (idx: number, patch: Partial<StockReqLine>) => {
    setLines(prev => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const handleSelectCatalogPart = (idx: number, partId: number) => {
    const part = spareParts.find(p => p.id === Number(partId));
    if (!part) return;
    const label = `${part.code ? `${part.code} - ` : ''}${formatSparePartName(part)}`;
    updateLine(idx, {
      sparePartId: part.id,
      partNameOrDescription: label,
      unitOfMeasureId: part.unitOfMeasureId || part.unitOfMeasure?.id || ''
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mechanicId) {
      alert('Por favor seleccione el mecánico que solicita la reposición de stock.');
      return;
    }

    const validItems = lines
      .map(l => ({
        sparePartId: l.mode === 'catalog' && l.sparePartId !== '' ? Number(l.sparePartId) : null,
        partNameOrDescription: l.partNameOrDescription.trim(),
        quantity: parseFloat(String(l.quantity).replace(',', '.')),
        unitOfMeasureId: l.unitOfMeasureId !== '' ? Number(l.unitOfMeasureId) : null,
        observations: l.observations.trim() || undefined
      }))
      .filter(i => i.partNameOrDescription.length > 0 && !isNaN(i.quantity) && i.quantity > 0);

    if (validItems.length === 0) {
      alert('Debe agregar al menos un artículo con descripción y cantidad mayor a cero.');
      return;
    }

    try {
      setSubmitting(true);
      const created = await purchasingService.createStockRequisitionsBatch({
        mechanicId: Number(mechanicId),
        generalNotes: generalNotes.trim() || undefined,
        items: validItems
      });
      if (onCreated) onCreated(created.length);
      onClose();
    } catch (err: any) {
      console.error('Error creating stock requisitions:', err);
      alert(err?.response?.data?.message || 'Error al registrar las requisiciones de stock.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/65 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-4xl w-full shadow-2xl border border-gray-200 dark:border-gray-700 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-amber-500/15 via-emerald-500/10 to-transparent border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300">
              <Package size={22} />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">
                Nueva Requisición de Stock / Almacén
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Solicita uno o varios artículos para reponer inventario sin asociarlos a un vehículo.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 overflow-y-auto space-y-5 flex-1">
            {/* Solicitante & Nota general */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-gray-50 dark:bg-gray-900/40 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <div className="md:col-span-5">
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Wrench size={13} className="text-amber-600" /> Mecánico Solicitante <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={mechanicId}
                  onChange={e => setMechanicId(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white font-medium focus:ring-2 focus:ring-amber-500 outline-none"
                >
                  <option value="" disabled>-- Seleccione mecánico --</option>
                  {mechanics.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.name}{m.speciality ? ` (${m.speciality})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-7">
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                  Motivo / Nota General (Opcional)
                </label>
                <input
                  type="text"
                  value={generalNotes}
                  onChange={e => setGeneralNotes(e.target.value)}
                  placeholder="Ej. Reposición de bombillos y consumibles de taller..."
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>
            </div>

            {/* Lista de artículos */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-2">
                  <span>Artículos a Solicitar ({lines.length})</span>
                  {loadingCatalog && <Loader2 size={14} className="animate-spin text-amber-500" />}
                </h3>
                <button
                  type="button"
                  onClick={() => setLines(prev => [...prev, createEmptyLine()])}
                  className="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus size={14} /> Agregar otro artículo
                </button>
              </div>

              <div className="space-y-3">
                {lines.map((line, idx) => {
                  const selectedPart = line.sparePartId !== ''
                    ? spareParts.find(p => p.id === Number(line.sparePartId))
                    : undefined;

                  return (
                    <div
                      key={line.key}
                      className="p-3.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/70 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200">
                            #{idx + 1}
                          </span>
                          <div className="inline-flex rounded-md border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 p-0.5 text-[11px]">
                            <button
                              type="button"
                              onClick={() => updateLine(idx, { mode: 'catalog', sparePartId: '', partNameOrDescription: '' })}
                              className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                                line.mode === 'catalog'
                                  ? 'bg-indigo-600 text-white'
                                  : 'text-gray-500 dark:text-gray-400'
                              }`}
                            >
                              Buscar en Catálogo
                            </button>
                            <button
                              type="button"
                              onClick={() => updateLine(idx, { mode: 'custom', sparePartId: '' })}
                              className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                                line.mode === 'custom'
                                  ? 'bg-indigo-600 text-white'
                                  : 'text-gray-500 dark:text-gray-400'
                              }`}
                            >
                              Descripción Libre
                            </button>
                          </div>
                        </div>

                        {lines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setLines(prev => prev.filter((_, i) => i !== idx))}
                            className="text-gray-400 hover:text-rose-500 p-1 rounded transition-colors cursor-pointer"
                            title="Quitar línea"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                        <div className="md:col-span-5">
                          <label className="block text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-1">
                            Artículo / Repuesto <span className="text-rose-500">*</span>
                          </label>
                          {line.mode === 'catalog' ? (
                            <SparePartSelector
                              value={line.sparePartId}
                              spareParts={spareParts}
                              onChange={partId => handleSelectCatalogPart(idx, partId)}
                              placeholder="Buscar por código o nombre..."
                            />
                          ) : (
                            <input
                              type="text"
                              required
                              value={line.partNameOrDescription}
                              onChange={e => updateLine(idx, { partNameOrDescription: e.target.value })}
                              placeholder="Ej. Bombillo H4 24V..."
                              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-1.5 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                          )}
                          {selectedPart && (
                            <div className="text-[10px] text-gray-500 dark:text-gray-400 mt-1">
                              Stock actual: <strong>{Number(selectedPart.stockQuantity)} {selectedPart.unitOfMeasure?.abbreviation || ''}</strong>
                            </div>
                          )}
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-1">
                            Cantidad <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="number"
                            step="any"
                            min="0.0001"
                            required
                            value={line.quantity}
                            onChange={e => updateLine(idx, { quantity: e.target.value })}
                            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-1.5 text-xs font-bold text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-1">
                            Unidad
                          </label>
                          <select
                            value={line.unitOfMeasureId}
                            onChange={e => updateLine(idx, { unitOfMeasureId: e.target.value === '' ? '' : Number(e.target.value) })}
                            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 py-1.5 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                          >
                            <option value="">-- Predet. --</option>
                            {units.map(u => (
                              <option key={u.id} value={u.id}>
                                {u.abbreviation} ({u.name})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="md:col-span-3">
                          <label className="block text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-1">
                            Observación (Opcional)
                          </label>
                          <input
                            type="text"
                            value={line.observations}
                            onChange={e => updateLine(idx, { observations: e.target.value })}
                            placeholder="Ej. Stock mínimo, 24V..."
                            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-1.5 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 bg-gray-50 dark:bg-gray-900/60 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between gap-3">
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Al facturarse, estos artículos ingresarán automáticamente al stock de inventario.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-lg text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                Crear Requisición de Stock
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
