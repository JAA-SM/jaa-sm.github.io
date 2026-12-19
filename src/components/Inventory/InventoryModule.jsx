import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Search,
  CheckCircle2,
  Clock,
  PackageCheck,
  Boxes,
  Plus,
  X,
  CalendarClock,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  formatDecimal,
  formatTimeAgo,
  formatControlTimestamp,
} from '../../utils/formatters';
import CatalogAutocomplete from '../Common/CatalogAutocomplete';

const MILESTONES = [6, 18, 30, 50, 75, 100];

function SistemaInput({ value, onCommit }) {
  const [draft, setDraft] = useState(value || '');

  useEffect(() => {
    setDraft(value || '');
  }, [value]);

  const handleCommit = () => {
    const trimmed = draft.trim();
    if (trimmed !== (value || '').trim()) {
      onCommit(trimmed);
    } else {
      setDraft(value || '');
    }
  };

  return (
    <input
      type="text"
      value={draft}
      placeholder="Ej. CONTROL 4/12"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={handleCommit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          setDraft(value || '');
          e.currentTarget.blur();
        }
      }}
      className="w-36 px-2.5 py-1.5 rounded-lg text-xs tabular-nums font-semibold bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 transition-colors"
    />
  );
}

export default function InventoryModule() {
  const {
    inventory,
    inventoryLastUpdated,
    isReader,
    toggleInventoryItem,
    updateInventoryQty,
    updateInventorySistema,
    addInventoryItem,
    deleteInventoryItem,
  } = useApp();

  const [selectedRubroId, setSelectedRubroId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'counted'
  const [showAddForm, setShowAddForm] = useState(false);
  const [addError, setAddError] = useState('');
  const [itemToDelete, setItemToDelete] = useState(null); // { rubroId, item }
  const [newItem, setNewItem] = useState({
    codigo: '',
    producto: '',
    cantidad: '0',
    contabilizado: false,
  });

  // Global KPI stats
  const globalStats = useMemo(() => {
    let totalItems = 0;
    let countedItems = 0;
    inventory.forEach((rubro) => {
      totalItems += rubro.items.length;
      countedItems += rubro.items.filter((i) => i.contabilizado).length;
    });
    const pct = totalItems > 0 ? (countedItems / totalItems) * 100 : 0;
    return {
      totalItems,
      countedItems,
      pendingItems: totalItems - countedItems,
      pct,
    };
  }, [inventory]);

  const activeRubro = useMemo(
    () => inventory.find((r) => r.id === selectedRubroId) || null,
    [inventory, selectedRubroId]
  );

  const activeRubroItems = useMemo(() => {
    if (!activeRubro) return [];
    const q = search.trim().toLowerCase();
    return activeRubro.items.filter((item) => {
      if (statusFilter === 'pending' && item.contabilizado) return false;
      if (statusFilter === 'counted' && !item.contabilizado) return false;
      if (!q) return true;
      return (
        item.codigo.toLowerCase().includes(q) ||
        item.producto.toLowerCase().includes(q) ||
        item.sistema.toLowerCase().includes(q)
      );
    });
  }, [activeRubro, search, statusFilter]);

  const handleCreateItem = (e) => {
    e.preventDefault();
    if (isReader || !activeRubro || !newItem.codigo.trim() || !newItem.producto.trim()) return;
    setAddError('');
    const result = addInventoryItem(activeRubro.id, newItem);
    if (result && result.ok === false) {
      setAddError(result.error || 'Este código ya existe en el inventario.');
      return;
    }
    setNewItem({ codigo: '', producto: '', cantidad: '0', contabilizado: false });
    setShowAddForm(false);
  };

  const handleConfirmDeleteItem = () => {
    if (!itemToDelete || isReader) return;
    deleteInventoryItem(itemToDelete.rubroId, itemToDelete.item.id);
    setItemToDelete(null);
  };

  return (
    <div className="space-y-6">
      {/* ================================================================= */}
      {/* ENCABEZADO KPI GLOBAL CON BARRA DE HITOS */}
      {/* ================================================================= */}
      <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Porcentaje global en tipografía grande con degradado */}
          <div className="lg:col-span-5 space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Progreso Global de Inventario (% del Total)
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-5xl sm:text-6xl font-black tracking-tight bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 bg-clip-text text-transparent tabular-nums">
                {formatDecimal(globalStats.pct, 1)}%
              </span>
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                completado
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 pt-1">
              <Clock className="w-3.5 h-3.5 text-cyan-500" />
              <span>
                Última actualización:{' '}
                {inventoryLastUpdated
                  ? formatTimeAgo(inventoryLastUpdated)
                  : 'Sin movimientos registrados todavía'}
              </span>
            </div>
          </div>

          {/* Tarjetas Ítems contabilizados vs Ítems totales */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl p-4 bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span>Contabilizados</span>
                <PackageCheck className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                {globalStats.countedItems}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">ítems verificados</div>
            </div>

            <div className="rounded-xl p-4 bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span>Ítems Totales</span>
                <Boxes className="w-4 h-4 text-cyan-500" />
              </div>
              <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {globalStats.totalItems}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">en 12 rubros activos</div>
            </div>

            <div className="rounded-xl p-4 bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span>Restantes</span>
                <Clock className="w-4 h-4 text-amber-500" />
              </div>
              <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-amber-500">
                {globalStats.pendingItems}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">pendientes de conteo</div>
            </div>
          </div>
        </div>

        {/* Barra de progreso horizontal global con hitos: 6%, 18%, 30%, 50%, 75%, 100% */}
        <div className="space-y-2 pt-2">
          <div className="relative h-4 w-full rounded-full bg-slate-200 dark:bg-[#0B0F19] border border-slate-300/60 dark:border-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 transition-all duration-500 shadow-[0_0_16px_rgba(16,185,129,0.45)]"
              style={{ width: `${Math.min(100, globalStats.pct)}%` }}
            />
            {MILESTONES.filter((m) => m < 100).map((m) => (
              <div
                key={m}
                className="absolute top-0 bottom-0 w-px bg-slate-900/25 dark:bg-white/25"
                style={{ left: `${m}%` }}
              />
            ))}
          </div>

          <div className="relative h-5 text-[11px] tabular-nums">
            {MILESTONES.map((m) => {
              const reached = globalStats.pct >= m;
              const alignClass =
                m === 100
                  ? '-translate-x-full'
                  : m === 6
                  ? '-translate-x-1/3'
                  : '-translate-x-1/2';
              return (
                <span
                  key={m}
                  style={{ left: `${m}%` }}
                  className={`absolute top-0 ${alignClass} font-bold transition-colors ${
                    reached
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {m}%
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* VISTA GRILLA DE LOS 12 RUBROS (CUANDO NO HAY RUBRO SELECCIONADO) */}
      {/* ================================================================= */}
      {!activeRubro ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Avance por Rubro (12 Rubros)
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {isReader
                ? 'Hacé clic en cualquier rubro para consultar el listado de ítems y fechas de control'
                : 'Hacé clic en cualquier tarjeta para cargar o tildar ítems en vivo'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {inventory.map((rubro) => {
              const total = rubro.items.length;
              const counted = rubro.items.filter((i) => i.contabilizado).length;
              const pct = total > 0 ? (counted / total) * 100 : 0;
              const isComplete = total > 0 && counted === total;

              // Última fecha de control dentro del rubro
              const latestControlIso = rubro.items.reduce((latest, it) => {
                const ts = it.lastCheckedAt || it.ultimoControl || null;
                if (!ts) return latest;
                if (!latest || ts > latest) return ts;
                return latest;
              }, null);
              const latestFormatted = formatControlTimestamp(latestControlIso);

              return (
                <button
                  key={rubro.id}
                  type="button"
                  onClick={() => {
                    setSelectedRubroId(rubro.id);
                    setSearch('');
                    setStatusFilter('all');
                    setShowAddForm(false);
                  }}
                  className={`group text-left rounded-2xl p-5 bg-white dark:bg-[#161E2E] border transition-all duration-150 hover:-translate-y-0.5 hover:shadow-lg cursor-pointer flex flex-col justify-between gap-4 ${
                    isComplete
                      ? 'border-emerald-500/50 shadow-emerald-500/5'
                      : 'border-slate-200 dark:border-slate-800 hover:border-emerald-500/50'
                  }`}
                >
                  <div className="space-y-3 w-full">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white leading-snug">
                        {rubro.nombre}
                      </h3>
                      <span
                        className={`text-sm font-black tabular-nums shrink-0 ${
                          isComplete
                            ? 'text-emerald-500'
                            : pct >= 50
                            ? 'text-cyan-500'
                            : 'text-amber-500'
                        }`}
                      >
                        {formatDecimal(pct, 0)}%
                      </span>
                    </div>

                    {/* Progress bar */}
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-[#0B0F19] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isComplete
                            ? 'bg-emerald-500'
                            : 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                      <CalendarClock className="w-3 h-3 text-cyan-500 shrink-0" />
                      <span className="truncate">
                        {latestFormatted
                          ? `Últ. control: ${latestFormatted.date}`
                          : 'Sin controlar'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800/80 w-full">
                    <span className="tabular-nums font-semibold text-slate-600 dark:text-slate-300">
                      {counted} / {total} ítems
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400 group-hover:translate-x-0.5 transition-transform">
                      Ver ítems
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* ================================================================= */
        /* VISTA DETALLE DE RUBRO */
        /* ================================================================= */
        <div className="space-y-4">
          {/* Detail header */}
          <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedRubroId(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-[#0B0F19] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Volver a los 12 rubros
                </button>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                    {activeRubro.nombre}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {activeRubro.items.filter((i) => i.contabilizado).length} /{' '}
                    {activeRubro.items.length} ítems contabilizados (
                    {formatDecimal(
                      activeRubro.items.length
                        ? (activeRubro.items.filter((i) => i.contabilizado).length /
                            activeRubro.items.length) *
                            100
                        : 0,
                      1
                    )}
                    %)
                  </p>
                </div>
              </div>

              {!isReader && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm((v) => !v);
                    setAddError('');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 cursor-pointer"
                >
                  {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {showAddForm ? 'Cerrar' : 'Agregar ítem'}
                </button>
              )}
            </div>

            {!isReader && showAddForm && (
              <form
                onSubmit={handleCreateItem}
                className="space-y-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-emerald-500/30"
              >
                {addError && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-xs font-semibold text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>{addError}</span>
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Código * (Catálogo)
                    </label>
                    <CatalogAutocomplete
                      value={newItem.codigo}
                      onChange={(val) => {
                        setNewItem((n) => ({ ...n, codigo: val }));
                        if (addError) setAddError('');
                      }}
                      onSelectItem={(item) => {
                        setNewItem((n) => ({
                          ...n,
                          codigo: item.code,
                          producto: item.description,
                        }));
                        if (addError) setAddError('');
                      }}
                      showCodePrimary={true}
                      placeholder="Buscar código o desc..."
                      inputClassName="w-full px-3 py-2 rounded-lg text-xs tabular-nums bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="md:col-span-5">
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Producto *
                    </label>
                    <CatalogAutocomplete
                      value={newItem.producto}
                      onChange={(val) => setNewItem((n) => ({ ...n, producto: val }))}
                      onSelectItem={(item) => {
                        setNewItem((n) => ({
                          ...n,
                          codigo: item.code,
                          producto: item.description,
                        }));
                        if (addError) setAddError('');
                      }}
                      showCodePrimary={false}
                      placeholder="Descripción del producto"
                      inputClassName="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Cantidad
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={newItem.cantidad}
                      onChange={(e) =>
                        setNewItem((n) => ({ ...n, cantidad: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg text-xs tabular-nums bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="submit"
                      className="w-full py-2 px-3 rounded-lg text-xs font-bold text-white bg-emerald-500 hover:bg-emerald-600 cursor-pointer"
                    >
                      Guardar
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Search & Status filter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por código, producto o sistema..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 self-start">
                {[
                  { id: 'all', label: 'Todos' },
                  { id: 'pending', label: 'Pendientes' },
                  { id: 'counted', label: 'Contados' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      statusFilter === f.id
                        ? 'bg-emerald-500 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Table with exact columns: Código, Producto, Cantidad, Sistema, Último control, Contabilizado */}
          <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#0B0F19]/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="px-4 py-3">Código</th>
                    <th className="px-4 py-3">Producto</th>
                    <th className="px-4 py-3 text-right">Cantidad</th>
                    <th className="px-4 py-3">Sistema</th>
                    <th className="px-4 py-3">Último control</th>
                    <th className="px-4 py-3 text-center">Contabilizado</th>
                    {!isReader && <th className="px-4 py-3 text-right w-12"></th>}
                  </tr>
                </thead>
                <tbody>
                  {activeRubroItems.map((item) => {
                    const controlTs = formatControlTimestamp(
                      item.lastCheckedAt || item.ultimoControl
                    );
                    return (
                      <tr
                        key={item.id}
                        className={`border-b border-slate-200/70 dark:border-slate-800/80 text-xs transition-colors ${
                          item.contabilizado
                            ? 'bg-emerald-500/5'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="px-4 py-3 tabular-nums font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          {item.codigo}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100 min-w-[240px]">
                          {item.producto}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {isReader ? (
                            <span className="tabular-nums font-bold text-slate-900 dark:text-white">
                              {formatDecimal(item.cantidad)}
                            </span>
                          ) : (
                            <input
                              type="number"
                              step="any"
                              value={item.cantidad}
                              onChange={(e) =>
                                updateInventoryQty(activeRubro.id, item.id, e.target.value)
                              }
                              className="w-24 px-2.5 py-1.5 rounded-lg text-xs tabular-nums font-bold text-right bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                            />
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {isReader ? (
                            <span className="px-2.5 py-1 rounded-md text-[11px] tabular-nums font-semibold bg-slate-100 dark:bg-[#0B0F19] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              {item.sistema || '—'}
                            </span>
                          ) : (
                            <SistemaInput
                              value={item.sistema}
                              onCommit={(val) =>
                                updateInventorySistema(activeRubro.id, item.id, val)
                              }
                            />
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                          {controlTs ? (
                            <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-200">
                              <CalendarClock className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                              <span>
                                <strong>Últ. control:</strong> {controlTs.date}{' '}
                                <span className="text-slate-400">{controlTs.time}</span>
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">
                              Sin controlar
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          {isReader ? (
                            item.contabilizado ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Contado
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                Pendiente
                              </span>
                            )
                          ) : (
                            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={Boolean(item.contabilizado)}
                                onChange={() => toggleInventoryItem(activeRubro.id, item.id)}
                                className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                              />
                              {item.contabilizado ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  OK
                                </span>
                              ) : (
                                <span className="text-[11px] font-semibold text-slate-400">
                                  Pend.
                                </span>
                              )}
                            </label>
                          )}
                        </td>
                        {!isReader && (
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                setItemToDelete({ rubroId: activeRubro.id, item })
                              }
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              title="Eliminar ítem"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {activeRubroItems.length === 0 && (
                    <tr>
                      <td colSpan={isReader ? 6 : 7} className="px-6 py-12 text-center">
                        <div className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                          {activeRubro.items.length === 0
                            ? 'No hay registros cargados todavía'
                            : 'No se encontraron ítems para el filtro aplicado'}
                        </div>
                        {!isReader && activeRubro.items.length === 0 && (
                          <p className="text-xs text-slate-400 mt-1">
                            Usá &ldquo;Agregar ítem&rdquo; o sincronizá tus hojas externas para cargar el conteo de este rubro.
                          </p>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmación para eliminar ítem de inventario (solo Admin) */}
      {!isReader && itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 shadow-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500/15 text-rose-500 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  ¿Eliminar este ítem del inventario?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Código:{' '}
                  <strong className="tabular-nums text-emerald-600 dark:text-emerald-400">
                    {itemToDelete.item.codigo}
                  </strong>
                  <br />
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {itemToDelete.item.producto}
                  </span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Esta acción eliminará la fila del inventario y actualizará los porcentajes y Google Sheets automáticamente.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteItem}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-500 hover:bg-rose-600 shadow-md shadow-rose-500/20 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar ítem
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
