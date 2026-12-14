import React, { useState, useMemo } from 'react';
import {
  Calendar,
  CalendarPlus,
  Layers,
  Scissors,
  AlertTriangle,
  ArrowRight,
  RotateCcw,
  Trash2,
  Search,
  CheckSquare,
  X,
  Printer,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getSucursalMeta } from '../../data/mockData';
import {
  formatDecimal,
  formatDateShort,
  formatIsoToDayLabel,
  parseDecimal,
} from '../../utils/formatters';
import { printDailyProductionSheet } from '../../utils/printDailySheet';

function BranchBadge({ code }) {
  const meta = getSucursalMeta(code);
  return (
    <span
      title={meta.name}
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold border ${meta.badgeClass}`}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
      {meta.code}
    </span>
  );
}

const todayIso = () => new Date().toISOString().slice(0, 10);

export default function PendingAndSchedule() {
  const {
    selcoOrders,
    verticalOrders,
    productionDays,
    updateSelcoOrder,
    deleteSelcoOrder,
    scheduleSelcoByDate,
    addProductionDay,
    deleteProductionDay,
    updateVerticalOrder,
    deleteVerticalOrder,
    scheduleVerticalByDate,
  } = useApp();

  const [machineView, setMachineView] = useState('selco'); // 'selco' | 'vertical'
  const [selectedSelcoTab, setSelectedSelcoTab] = useState('pendientes'); // 'pendientes' | dayLabel
  const [selectedVerticalTab, setSelectedVerticalTab] = useState('pendientes'); // 'pendientes' | 'all' | dayLabel
  const [search, setSearch] = useState('');

  // Bulk selection & date pickers
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkDateIso, setBulkDateIso] = useState(todayIso);
  const [newDayDateIso, setNewDayDateIso] = useState(todayIso);
  const [showNewDay, setShowNewDay] = useState(false);
  const [dayToDelete, setDayToDelete] = useState(null); // { dayLabel, totalOrders, selcoCount, verticalCount }

  // =========================================================================
  // SELCO SK2 — Filtrado y totales (OK nunca hace desaparecer el pedido)
  // =========================================================================
  const filteredSelco = useMemo(() => {
    const q = search.trim().toLowerCase();
    return selcoOrders.filter((row) => {
      if (selectedSelcoTab === 'pendientes') {
        if (row.programadoDia) return false;
      } else {
        if (row.programadoDia !== selectedSelcoTab) return false;
      }
      if (!q) return true;
      return (
        row.cliente.toLowerCase().includes(q) ||
        row.numero.toLowerCase().includes(q) ||
        row.factura.toLowerCase().includes(q) ||
        row.material.toLowerCase().includes(q) ||
        row.vendedor.toLowerCase().includes(q)
      );
    });
  }, [selcoOrders, selectedSelcoTab, search]);

  const selcoCompletos = useMemo(
    () => filteredSelco.filter((r) => !r.incompleto),
    [filteredSelco]
  );
  const selcoIncompletos = useMemo(
    () => filteredSelco.filter((r) => r.incompleto),
    [filteredSelco]
  );

  const selcoTotals = useMemo(
    () =>
      filteredSelco.reduce(
        (acc, r) => ({
          placas: acc.placas + parseDecimal(r.cant),
          desp: acc.desp + parseDecimal(r.desp),
        }),
        { placas: 0, desp: 0 }
      ),
    [filteredSelco]
  );

  // =========================================================================
  // CORTADORA VERTICAL — Filtrado y totales (Ctrl nunca hace desaparecer el pedido)
  // =========================================================================
  const filteredVertical = useMemo(() => {
    const q = search.trim().toLowerCase();
    return verticalOrders.filter((row) => {
      if (selectedVerticalTab === 'pendientes') {
        if (row.programadoDia) return false;
      } else if (selectedVerticalTab !== 'all') {
        if (row.programadoDia !== selectedVerticalTab) return false;
      }
      if (!q) return true;
      return (
        row.cliente.toLowerCase().includes(q) ||
        row.numero.toLowerCase().includes(q) ||
        row.factura.toLowerCase().includes(q) ||
        row.material.toLowerCase().includes(q) ||
        row.vendedor.toLowerCase().includes(q)
      );
    });
  }, [verticalOrders, selectedVerticalTab, search]);

  const verticalTotalPlacas = useMemo(
    () => filteredVertical.reduce((acc, r) => acc + parseDecimal(r.cant), 0),
    [filteredVertical]
  );

  // =========================================================================
  // Acciones de selección y programación
  // =========================================================================
  const toggleSelectRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkSchedule = () => {
    if (!selectedIds.length || !bulkDateIso) return;
    if (machineView === 'selco') {
      scheduleSelcoByDate(selectedIds, bulkDateIso);
    } else {
      scheduleVerticalByDate(selectedIds, bulkDateIso);
    }
    setSelectedIds([]);
  };

  const handleBulkReturnToPending = () => {
    if (!selectedIds.length) return;
    if (machineView === 'selco') {
      scheduleSelcoByDate(selectedIds, null);
    } else {
      scheduleVerticalByDate(selectedIds, null);
    }
    setSelectedIds([]);
  };

  const handleCreateDayFromDate = (e) => {
    e.preventDefault();
    if (!newDayDateIso) return;
    const label = formatIsoToDayLabel(newDayDateIso);
    addProductionDay(label);
    setBulkDateIso(newDayDateIso);
    setShowNewDay(false);
  };

  const executeDeleteDay = (dayLabel) => {
    deleteProductionDay(dayLabel);
    if (selectedSelcoTab === dayLabel) {
      setSelectedSelcoTab('pendientes');
      setSelectedIds([]);
    }
    if (selectedVerticalTab === dayLabel) {
      setSelectedVerticalTab('pendientes');
      setSelectedIds([]);
    }
    setDayToDelete(null);
  };

  const handleRequestDeleteDay = (e, dayLabel) => {
    e.stopPropagation();
    const selcoCount = selcoOrders.filter((o) => o.programadoDia === dayLabel).length;
    const verticalCount = verticalOrders.filter((o) => o.programadoDia === dayLabel).length;
    const totalOrders = selcoCount + verticalCount;

    if (totalOrders === 0) {
      executeDeleteDay(dayLabel);
      return;
    }

    setDayToDelete({ dayLabel, totalOrders, selcoCount, verticalCount });
  };

  const renderSelcoRows = (rows) =>
    rows.map((row) => {
      const checked = selectedIds.includes(row.id);
      const isDone = Boolean(row.ok || row.estado);
      return (
        <tr
          key={row.id}
          className={`border-b border-slate-200/70 dark:border-slate-800/80 text-xs transition-colors ${
            checked
              ? 'bg-emerald-500/15'
              : isDone
              ? 'bg-emerald-500/[0.08] dark:bg-emerald-500/[0.09]'
              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
          }`}
        >
          <td className="px-3 py-2.5">
            <input
              type="checkbox"
              checked={checked}
              onChange={() => toggleSelectRow(row.id)}
              className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
            />
          </td>
          <td className="px-2.5 py-2.5 tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {row.ml || '-'}
          </td>
          <td className="px-2.5 py-2.5 tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {formatDateShort(row.ingreso)}
          </td>
          <td className="px-2.5 py-2.5 whitespace-nowrap">
            <BranchBadge code={row.vendedor} />
          </td>
          <td
            className="px-2.5 py-2.5 font-medium text-slate-900 dark:text-slate-100 max-w-[190px] truncate"
            title={row.cliente}
          >
            {row.cliente}
          </td>
          <td className="px-2.5 py-2.5 tabular-nums font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
            {row.numero}
          </td>
          <td className="px-2.5 py-2.5 tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {row.factura}
          </td>
          <td className="px-2.5 py-2.5 tabular-nums font-bold text-slate-900 dark:text-white text-right whitespace-nowrap">
            {formatDecimal(row.cant)}
          </td>
          <td className="px-2.5 py-2.5 text-slate-700 dark:text-slate-200 min-w-[200px]">
            {row.material}
          </td>
          <td className="px-2.5 py-2.5">
            <input
              type="number"
              min="0"
              value={row.desp}
              onChange={(e) =>
                updateSelcoOrder(row.id, { desp: parseDecimal(e.target.value) })
              }
              className="w-16 px-2 py-1 rounded-md text-xs tabular-nums text-right bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </td>
          <td className="px-2.5 py-2.5 text-center whitespace-nowrap">
            <label className="inline-flex items-center justify-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isDone}
                onChange={(e) =>
                  updateSelcoOrder(row.id, { ok: e.target.checked, estado: e.target.checked })
                }
                className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                title="Marcar corte terminado (OK)"
              />
              {isDone && (
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                  Terminado
                </span>
              )}
            </label>
          </td>
          <td className="px-2.5 py-2.5 whitespace-nowrap">
            <button
              type="button"
              onClick={() =>
                updateSelcoOrder(row.id, {
                  incompleto: !row.incompleto,
                  sucursalReserva: !row.incompleto
                    ? 'Incompleto'
                    : row.programadoDia
                    ? 'Programado'
                    : 'Pendiente',
                })
              }
              title="Alternar estado Incompleto"
              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border cursor-pointer transition-colors ${
                row.incompleto
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {row.sucursalReserva || (row.incompleto ? 'Incompleto' : 'Pendiente')}
            </button>
          </td>
          {/* Columna Programar Día (selector de fecha directo + devolver a pendientes) */}
          <td className="px-2.5 py-2.5 whitespace-nowrap">
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={row.programadoFechaIso || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val) {
                    scheduleSelcoByDate([row.id], val);
                  } else {
                    scheduleSelcoByDate([row.id], null);
                  }
                }}
                title={
                  row.programadoDia
                    ? `Programado: ${row.programadoDia} (elegí otra fecha para reprogramar)`
                    : 'Elegí fecha de corte para programar este pedido'
                }
                className="px-2 py-1 rounded-lg text-[11px] tabular-nums bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500 cursor-pointer"
              />
              {row.programadoDia && (
                <button
                  type="button"
                  onClick={() => scheduleSelcoByDate([row.id], null)}
                  title="Devolver a Pendientes"
                  className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-500/15 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => deleteSelcoOrder(row.id)}
                className="p-1 rounded text-slate-400 hover:text-rose-500 cursor-pointer"
                title="Eliminar pedido"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </td>
        </tr>
      );
    });

  const pendingSelcoCount = selcoOrders.filter((o) => !o.programadoDia).length;
  const pendingVerticalCount = verticalOrders.filter((o) => !o.programadoDia).length;

  return (
    <div className="space-y-5">
      {/* Top Machine Toggle + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 self-start">
          <button
            onClick={() => {
              setMachineView('selco');
              setSelectedIds([]);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              machineView === 'selco'
                ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" />
            Selco SK2 (Pendientes y Agenda)
          </button>
          <button
            onClick={() => {
              setMachineView('vertical');
              setSelectedIds([]);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              machineView === 'vertical'
                ? 'bg-cyan-500 text-white shadow-md shadow-cyan-500/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Scissors className="w-4 h-4" />
            Cortadora Vertical (Pendientes y Agenda)
          </button>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar cliente, N°, factura, material..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* =================================================================== */}
      {/* VISTA SELCO SK2: PENDIENTES + PROGRAMACIÓN POR DÍA */}
      {/* =================================================================== */}
      {machineView === 'selco' && (
        <div className="space-y-4">
          {/* Day tabs bar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setSelectedSelcoTab('pendientes');
                setSelectedIds([]);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer tabular-nums ${
                selectedSelcoTab === 'pendientes'
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/40'
                  : 'bg-white dark:bg-[#161E2E] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-400'
              }`}
            >
              Pendientes sin programar ({pendingSelcoCount})
            </button>

            {productionDays.map((day) => {
              const count = selcoOrders.filter((o) => o.programadoDia === day).length;
              const isActive = selectedSelcoTab === day;
              return (
                <div
                  key={day}
                  role="tab"
                  tabIndex={0}
                  onClick={() => {
                    setSelectedSelcoTab(day);
                    setSelectedIds([]);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedSelcoTab(day);
                      setSelectedIds([]);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 pl-3.5 pr-2 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer select-none ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/40'
                      : 'bg-white dark:bg-[#161E2E] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>{day}</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[10px] tabular-nums">
                    {count}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => handleRequestDeleteDay(e, day)}
                    title={`Eliminar jornada "${day}"`}
                    aria-label={`Eliminar jornada ${day}`}
                    className="ml-0.5 p-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/15 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}

            {showNewDay ? (
              <form onSubmit={handleCreateDayFromDate} className="inline-flex items-center gap-1.5">
                <input
                  type="date"
                  value={newDayDateIso}
                  onChange={(e) => setNewDayDateIso(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl text-xs tabular-nums bg-white dark:bg-[#0B0F19] border border-emerald-500 text-slate-900 dark:text-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500 text-white cursor-pointer"
                >
                  Crear jornada
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewDay(false)}
                  className="px-2 py-1.5 rounded-xl text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  Cancelar
                </button>
              </form>
            ) : (
              <button
                onClick={() => setShowNewDay(true)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-emerald-500 hover:border-emerald-500 cursor-pointer"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                Agregar jornada
              </button>
            )}
          </div>

          {/* KPI Counters + Bulk Schedule Toolbar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total de Placas ({selectedSelcoTab === 'pendientes' ? 'Pendientes' : selectedSelcoTab})
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatDecimal(selcoTotals.placas)}
                  </span>
                  <span className="text-xs text-slate-500">hojas</span>
                </div>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total Desplazamientos
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-cyan-600 dark:text-cyan-400 tabular-nums">
                    {formatDecimal(selcoTotals.desp)}
                  </span>
                  <span className="text-xs text-slate-500">desp.</span>
                </div>
              </div>
            </div>

            {/* Bulk assignment bar with native Date Picker */}
            <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {selectedIds.length} seleccionado(s)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={bulkDateIso}
                  onChange={(e) => setBulkDateIso(e.target.value)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  disabled={!selectedIds.length || !bulkDateIso}
                  onClick={handleBulkSchedule}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <span>
                    Programar seleccionados ({formatIsoToDayLabel(bulkDateIso)})
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                {selectedSelcoTab !== 'pendientes' && (
                  <>
                    <button
                      type="button"
                      disabled={!selectedIds.length}
                      onClick={handleBulkReturnToPending}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-amber-500/20 hover:text-amber-400 disabled:opacity-40 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      A Pendientes
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        printDailyProductionSheet({
                          machine: 'selco',
                          dayLabel: selectedSelcoTab,
                          orders: filteredSelco,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-[#0B0F19] hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                      title={`Imprimir planilla diaria Selco SK2 (${selectedSelcoTab})`}
                    >
                      <Printer className="w-3.5 h-3.5 text-emerald-500" />
                      Imprimir planilla
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Main Selco Table */}
          <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#0B0F19]/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="px-3 py-3 w-9">
                      <input
                        type="checkbox"
                        checked={
                          filteredSelco.length > 0 &&
                          selectedIds.length === filteredSelco.length
                        }
                        onChange={(e) =>
                          setSelectedIds(
                            e.target.checked ? filteredSelco.map((r) => r.id) : []
                          )
                        }
                        className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                      />
                    </th>
                    <th className="px-2.5 py-3">ML</th>
                    <th className="px-2.5 py-3">Ingreso</th>
                    <th className="px-2.5 py-3">Vendedor</th>
                    <th className="px-2.5 py-3">Cliente</th>
                    <th className="px-2.5 py-3">N°</th>
                    <th className="px-2.5 py-3">Factura</th>
                    <th className="px-2.5 py-3 text-right">Cant</th>
                    <th className="px-2.5 py-3">Material</th>
                    <th className="px-2.5 py-3">Desp</th>
                    <th className="px-2.5 py-3 text-center">OK</th>
                    <th className="px-2.5 py-3">Sucursal/Reserva</th>
                    <th className="px-2.5 py-3">Programar día</th>
                  </tr>
                </thead>
                <tbody>
                  {selcoCompletos.length > 0 && renderSelcoRows(selcoCompletos)}

                  {/* Separador explícito de PEDIDOS INCOMPLETOS */}
                  {selcoIncompletos.length > 0 && (
                    <>
                      <tr className="bg-amber-500/10 border-y border-amber-500/30">
                        <td colSpan={13} className="px-4 py-2">
                          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                            <AlertTriangle className="w-4 h-4" />
                            INCOMPLETOS — Pedidos retenidos por falta de definición o stock ({selcoIncompletos.length})
                          </div>
                        </td>
                      </tr>
                      {renderSelcoRows(selcoIncompletos)}
                    </>
                  )}

                  {filteredSelco.length === 0 && (
                    <tr>
                      <td colSpan={13} className="px-6 py-12 text-center">
                        <div className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                          No hay registros cargados todavía
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          Ingresá una orden desde &ldquo;Ingreso de Pedidos&rdquo; o elegí una fecha de corte para programarla.
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VISTA CORTADORA VERTICAL: PENDIENTES + PROGRAMACIÓN POR DÍA */}
      {/* =================================================================== */}
      {machineView === 'vertical' && (
        <div className="space-y-4">
          {/* Day tabs bar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setSelectedVerticalTab('pendientes');
                setSelectedIds([]);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer tabular-nums ${
                selectedVerticalTab === 'pendientes'
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/40'
                  : 'bg-white dark:bg-[#161E2E] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-400'
              }`}
            >
              Pendientes sin programar ({pendingVerticalCount})
            </button>

            <button
              onClick={() => {
                setSelectedVerticalTab('all');
                setSelectedIds([]);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer tabular-nums ${
                selectedVerticalTab === 'all'
                  ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border-cyan-500/40'
                  : 'bg-white dark:bg-[#161E2E] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-400'
              }`}
            >
              Todas las jornadas ({verticalOrders.length})
            </button>

            {productionDays.map((day) => {
              const count = verticalOrders.filter((o) => o.programadoDia === day).length;
              const isActive = selectedVerticalTab === day;
              return (
                <div
                  key={day}
                  role="tab"
                  tabIndex={0}
                  onClick={() => {
                    setSelectedVerticalTab(day);
                    setSelectedIds([]);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedVerticalTab(day);
                      setSelectedIds([]);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 pl-3.5 pr-2 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer select-none ${
                    isActive
                      ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border-cyan-500/40'
                      : 'bg-white dark:bg-[#161E2E] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>{day}</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[10px] tabular-nums">
                    {count}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => handleRequestDeleteDay(e, day)}
                    title={`Eliminar jornada "${day}"`}
                    aria-label={`Eliminar jornada ${day}`}
                    className="ml-0.5 p-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/15 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}

            {showNewDay ? (
              <form onSubmit={handleCreateDayFromDate} className="inline-flex items-center gap-1.5">
                <input
                  type="date"
                  value={newDayDateIso}
                  onChange={(e) => setNewDayDateIso(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl text-xs tabular-nums bg-white dark:bg-[#0B0F19] border border-cyan-500 text-slate-900 dark:text-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-cyan-500 text-white cursor-pointer"
                >
                  Crear jornada
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewDay(false)}
                  className="px-2 py-1.5 rounded-xl text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  Cancelar
                </button>
              </form>
            ) : (
              <button
                onClick={() => setShowNewDay(true)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-cyan-500 hover:border-cyan-500 cursor-pointer"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                Agregar jornada
              </button>
            )}
          </div>

          {/* KPI Total de placas del día (ancho/padding corregido para que nunca se corte) + Bulk Scheduling Bar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#161E2E] border border-cyan-500/35 px-5 py-4 flex flex-col justify-center min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total de placas del día
                {selectedVerticalTab !== 'all' && selectedVerticalTab !== 'pendientes'
                  ? ` (${selectedVerticalTab})`
                  : selectedVerticalTab === 'pendientes'
                  ? ' (Pendientes)'
                  : ''}
              </div>
              <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                <span className="text-2xl font-extrabold tabular-nums text-cyan-600 dark:text-cyan-400 whitespace-nowrap">
                  {formatDecimal(verticalTotalPlacas)}
                </span>
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  hojas
                </span>
              </div>
            </div>

            <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <CheckSquare className="w-4 h-4 text-cyan-500 shrink-0" />
                <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {selectedIds.length} seleccionado(s)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={bulkDateIso}
                  onChange={(e) => setBulkDateIso(e.target.value)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="button"
                  disabled={!selectedIds.length || !bulkDateIso}
                  onClick={handleBulkSchedule}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-cyan-500 hover:bg-cyan-600 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <span>
                    Programar seleccionados ({formatIsoToDayLabel(bulkDateIso)})
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                {selectedVerticalTab !== 'pendientes' && (
                  <button
                    type="button"
                    disabled={!selectedIds.length}
                    onClick={handleBulkReturnToPending}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-amber-500/20 hover:text-amber-400 disabled:opacity-40 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    A Pendientes
                  </button>
                )}
                {selectedVerticalTab !== 'pendientes' && selectedVerticalTab !== 'all' && (
                  <button
                    type="button"
                    onClick={() =>
                      printDailyProductionSheet({
                        machine: 'vertical',
                        dayLabel: selectedVerticalTab,
                        orders: filteredVertical,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-[#0B0F19] hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                    title={`Imprimir planilla diaria Cortadora Vertical (${selectedVerticalTab})`}
                  >
                    <Printer className="w-3.5 h-3.5 text-cyan-500" />
                    Imprimir planilla
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#0B0F19]/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="px-3 py-3 w-9">
                      <input
                        type="checkbox"
                        checked={
                          filteredVertical.length > 0 &&
                          selectedIds.length === filteredVertical.length
                        }
                        onChange={(e) =>
                          setSelectedIds(
                            e.target.checked ? filteredVertical.map((r) => r.id) : []
                          )
                        }
                        className="w-4 h-4 accent-cyan-500 rounded cursor-pointer"
                      />
                    </th>
                    <th className="px-3 py-3">Cliente</th>
                    <th className="px-3 py-3">Vendedor</th>
                    <th className="px-3 py-3">N°</th>
                    <th className="px-3 py-3">Factura</th>
                    <th className="px-3 py-3 text-right">Cant</th>
                    <th className="px-3 py-3">Material</th>
                    <th className="px-3 py-3 text-center">Ctrl</th>
                    <th className="px-3 py-3">Observaciones</th>
                    <th className="px-3 py-3">Programar día</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVertical.map((row) => {
                    const checked = selectedIds.includes(row.id);
                    const isDone = Boolean(row.ctrl || row.estado);
                    return (
                      <tr
                        key={row.id}
                        className={`border-b border-slate-200/70 dark:border-slate-800/80 text-xs transition-colors ${
                          checked
                            ? 'bg-cyan-500/15'
                            : isDone
                            ? 'bg-emerald-500/[0.08] dark:bg-emerald-500/[0.09]'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectRow(row.id)}
                            className="w-4 h-4 accent-cyan-500 rounded cursor-pointer"
                          />
                        </td>
                        <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                          {row.cliente}
                        </td>
                        <td className="px-3 py-2.5">
                          <BranchBadge code={row.vendedor} />
                        </td>
                        <td className="px-3 py-2.5 tabular-nums font-bold text-cyan-600 dark:text-cyan-400">
                          {row.numero}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-slate-600 dark:text-slate-300">
                          {row.factura}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums font-bold text-right text-slate-900 dark:text-white">
                          {formatDecimal(row.cant)}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700 dark:text-slate-200 min-w-[200px]">
                          {row.material}
                        </td>
                        <td className="px-3 py-2.5 text-center whitespace-nowrap">
                          <label className="inline-flex items-center justify-center gap-1.5 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={isDone}
                              onChange={(e) =>
                                updateVerticalOrder(row.id, {
                                  ctrl: e.target.checked,
                                  estado: e.target.checked,
                                })
                              }
                              className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                              title="Marcar corte terminado (Ctrl)"
                            />
                            {isDone && (
                              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                Terminado
                              </span>
                            )}
                          </label>
                        </td>
                        <td className="px-3 py-2.5 min-w-[170px]">
                          <input
                            type="text"
                            value={row.observaciones || ''}
                            onChange={(e) =>
                              updateVerticalOrder(row.id, { observaciones: e.target.value })
                            }
                            placeholder="Agregar nota..."
                            className="w-full px-2.5 py-1 rounded-lg text-xs bg-slate-100 dark:bg-[#0B0F19] border border-transparent focus:border-cyan-500 text-slate-800 dark:text-slate-200 focus:outline-none"
                          />
                        </td>
                        {/* Columna Programar Día (Vertical) */}
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="date"
                              value={row.programadoFechaIso || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val) {
                                  scheduleVerticalByDate([row.id], val);
                                } else {
                                  scheduleVerticalByDate([row.id], null);
                                }
                              }}
                              title={
                                row.programadoDia
                                  ? `Programado: ${row.programadoDia}`
                                  : 'Elegí fecha de corte'
                              }
                              className="px-2 py-1 rounded-lg text-[11px] tabular-nums bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-cyan-500 cursor-pointer"
                            />
                            {row.programadoDia && (
                              <button
                                type="button"
                                onClick={() => scheduleVerticalByDate([row.id], null)}
                                title="Devolver a Pendientes"
                                className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-500/15 transition-colors cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => deleteVerticalOrder(row.id)}
                              className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                              title="Eliminar"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredVertical.length === 0 && (
                    <tr>
                      <td colSpan={10} className="px-6 py-12 text-center">
                        <div className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                          No hay registros cargados todavía
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          Las órdenes con destino &ldquo;Cortadora Vertical&rdquo; aparecerán aquí para programarlas por fecha.
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {/* Modal de confirmación cuando la jornada tiene pedidos cargados */}
      {dayToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 shadow-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-500 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  ¿Eliminar jornada &ldquo;{dayToDelete.dayLabel}&rdquo;?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Esta jornada tiene{' '}
                  <strong className="tabular-nums text-amber-600 dark:text-amber-400">
                    {dayToDelete.totalOrders}{' '}
                    {dayToDelete.totalOrders === 1 ? 'pedido asignado' : 'pedidos asignados'}
                  </strong>
                  {dayToDelete.selcoCount > 0 && dayToDelete.verticalCount > 0
                    ? ` (${dayToDelete.selcoCount} en Selco SK2 y ${dayToDelete.verticalCount} en Vertical)`
                    : ''}
                  . Los pedidos <strong>no se perderán</strong>: volverán automáticamente a{' '}
                  <strong>&ldquo;Pendientes sin programar&rdquo;</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDayToDelete(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => executeDeleteDay(dayToDelete.dayLabel)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-500 hover:bg-rose-600 shadow-md shadow-rose-500/20 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar jornada
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
