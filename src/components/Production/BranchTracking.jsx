import React, { useState, useMemo } from 'react';
import {
  Search,
  Layers,
  Sparkles,
  Scissors,
  CheckCircle2,
  Clock,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUCURSALES, getSucursalMeta } from '../../data/mockData';
import {
  formatDecimal,
  formatDateShort,
  getCurrentMonthKey,
  getProductionMonthKey,
  getJadeProductionMonthKey,
  formatMonthLabel,
  parseDecimal,
} from '../../utils/formatters';
import OperariosModal from './OperariosModal';

function BranchPill({ code }) {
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

export default function BranchTracking() {
  const {
    selcoOrders,
    jadeOrders,
    verticalOrders,
    operarios,
    isReader,
    updateSelcoOrder,
    updateJadeOrder,
    updateVerticalOrder,
  } = useApp();

  const currentMonthKey = getCurrentMonthKey();
  const [activeMachine, setActiveMachine] = useState('selco'); // 'selco' | 'jade' | 'vertical'
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);
  const [selectedBranch, setSelectedBranch] = useState('ALL');
  const [search, setSearch] = useState('');
  const [operariosModalOpen, setOperariosModalOpen] = useState(false);

  const allPlateOrders = useMemo(
    () => [...selcoOrders, ...verticalOrders],
    [selcoOrders, verticalOrders]
  );

  // Meses disponibles según fecha de programación de corte (y mes actual para pendientes sin programar)
  const availableMonths = useMemo(() => {
    const set = new Set([currentMonthKey]);
    selcoOrders.forEach((o) => {
      const m = getProductionMonthKey(o, currentMonthKey);
      if (m) set.add(m);
    });
    verticalOrders.forEach((o) => {
      const m = getProductionMonthKey(o, currentMonthKey);
      if (m) set.add(m);
    });
    jadeOrders.forEach((o) => {
      const m = getJadeProductionMonthKey(o, allPlateOrders, currentMonthKey);
      if (m) set.add(m);
    });
    return Array.from(set).sort().reverse();
  }, [selcoOrders, jadeOrders, verticalOrders, allPlateOrders, currentMonthKey]);

  const filterList = (list, machine) => {
    const q = search.trim().toLowerCase();
    return list.filter((row) => {
      if (selectedMonth !== 'all') {
        const prodMonth =
          machine === 'jade'
            ? getJadeProductionMonthKey(row, allPlateOrders, currentMonthKey)
            : getProductionMonthKey(row, currentMonthKey);
        if (prodMonth !== selectedMonth) return false;
      }
      if (selectedBranch !== 'ALL' && row.vendedor !== selectedBranch) return false;
      if (!q) return true;
      return (
        row.cliente.toLowerCase().includes(q) ||
        row.numero.toLowerCase().includes(q) ||
        row.factura.toLowerCase().includes(q) ||
        row.material.toLowerCase().includes(q) ||
        (row.operario || '').toLowerCase().includes(q) ||
        (row.ayudante || '').toLowerCase().includes(q) ||
        (row.observaciones || '').toLowerCase().includes(q)
      );
    });
  };

  const currentList = useMemo(() => {
    if (activeMachine === 'selco') return filterList(selcoOrders, 'selco');
    if (activeMachine === 'jade') return filterList(jadeOrders, 'jade');
    return filterList(verticalOrders, 'vertical');
  }, [
    activeMachine,
    selcoOrders,
    jadeOrders,
    verticalOrders,
    allPlateOrders,
    selectedMonth,
    selectedBranch,
    search,
    currentMonthKey,
  ]);

  const summary = useMemo(() => {
    const total = currentList.reduce((acc, r) => acc + parseDecimal(r.cant), 0);
    const doneCount = currentList.filter((r) => r.estado).length;
    const pendingCount = currentList.length - doneCount;
    return { total, doneCount, pendingCount };
  }, [currentList]);

  const patchRow = (id, patch) => {
    if (activeMachine === 'selco') {
      updateSelcoOrder(id, patch);
    } else if (activeMachine === 'jade') {
      updateJadeOrder(id, patch);
    } else {
      updateVerticalOrder(id, patch);
    }
  };

  return (
    <div className="space-y-5">
      {/* Machine tabs + Filters + Gestionar operarios */}
      <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-4 space-y-4 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Machine sub-tabs */}
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800">
            {[
              { id: 'selco', label: 'Selco (Cortadora)', icon: Layers, activeClass: 'bg-emerald-500 text-white' },
              { id: 'jade', label: 'Jade 240 (Pegadora)', icon: Sparkles, activeClass: 'bg-cyan-500 text-white' },
              { id: 'vertical', label: 'Vertical', icon: Scissors, activeClass: 'bg-violet-500 text-white' },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveMachine(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeMachine === tab.id
                      ? `${tab.activeClass} shadow-sm`
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Month + Branch + Search + Manage Operators */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            >
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
              <option value="all">Todos los meses</option>
            </select>

            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">Todas las sucursales</option>
              {SUCURSALES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar orden, cliente, operario..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            {!isReader && (
              <button
                type="button"
                onClick={() => setOperariosModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 transition-colors cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                Gestionar operarios
                <span className="px-1.5 py-0.2 rounded-md bg-emerald-500/20 text-[10px] tabular-nums">
                  {operarios.length}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Live summary pills */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
          <span className="font-semibold text-slate-600 dark:text-slate-300">
            Acumulado filtrado:{' '}
            <strong className="tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatDecimal(summary.total)} {activeMachine === 'jade' ? 'mts' : 'hojas'}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {summary.doneCount} terminados
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold tabular-nums">
            <Clock className="w-3.5 h-3.5" />
            {summary.pendingCount} en proceso / pendientes
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0B0F19]/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {activeMachine !== 'vertical' && <th className="px-3 py-3">Ingreso</th>}
                {activeMachine !== 'vertical' && <th className="px-3 py-3">Sucursal</th>}
                <th className="px-3 py-3">Cliente</th>
                {activeMachine === 'vertical' && <th className="px-3 py-3">Sucursal</th>}
                <th className="px-3 py-3">N°</th>
                <th className="px-3 py-3">Factura</th>
                <th className="px-3 py-3 text-right">
                  {activeMachine === 'jade' ? 'Cant (mts)' : 'Cant'}
                </th>
                <th className="px-3 py-3">
                  {activeMachine === 'jade' ? 'Material (Canto)' : 'Material'}
                </th>
                {activeMachine === 'selco' && <th className="px-3 py-3 text-right">Desp</th>}
                <th className="px-3 py-3 text-center">Estado</th>
                <th className="px-3 py-3">Operario / Ayudante</th>
                <th className="px-3 py-3">Observaciones</th>
              </tr>
            </thead>
            <tbody>
              {currentList.map((row) => {
                const isDone = Boolean(row.estado);
                const selectedOperario = row.operario || '';
                const selectedAyudante = row.ayudante || '';

                // Garantizar que si ya había un nombre asignado que fue borrado de la lista siga visible
                const operarioOptions =
                  selectedOperario && !operarios.includes(selectedOperario)
                    ? [selectedOperario, ...operarios]
                    : operarios;

                const ayudanteOptions = (
                  selectedAyudante && !operarios.includes(selectedAyudante)
                    ? [selectedAyudante, ...operarios]
                    : operarios
                ).filter((name) => !selectedOperario || name !== selectedOperario);

                const onToggle = (checked) => {
                  if (activeMachine === 'selco') {
                    updateSelcoOrder(row.id, { estado: checked, ok: checked });
                  } else if (activeMachine === 'jade') {
                    updateJadeOrder(row.id, { estado: checked });
                  } else {
                    updateVerticalOrder(row.id, { estado: checked, ctrl: checked });
                  }
                };

                return (
                  <tr
                    key={row.id}
                    className={`border-b border-slate-200/70 dark:border-slate-800/80 text-xs transition-colors ${
                      isDone
                        ? 'bg-emerald-500/[0.06]'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    {activeMachine !== 'vertical' && (
                      <td className="px-3 py-2.5 tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatDateShort(row.ingreso)}
                      </td>
                    )}
                    {activeMachine !== 'vertical' && (
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <BranchPill code={row.vendedor} />
                      </td>
                    )}
                    <td
                      className="px-3 py-2.5 font-medium text-slate-900 dark:text-slate-100 max-w-[190px] truncate"
                      title={row.cliente}
                    >
                      {row.cliente}
                    </td>
                    {activeMachine === 'vertical' && (
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <BranchPill code={row.vendedor} />
                      </td>
                    )}
                    <td className="px-3 py-2.5 tabular-nums font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {row.numero}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {row.factura}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums font-bold text-right text-slate-900 dark:text-white whitespace-nowrap">
                      {formatDecimal(row.cant)}
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 dark:text-slate-200 min-w-[200px]">
                      {row.material}
                    </td>
                    {activeMachine === 'selco' && (
                      <td className="px-3 py-2.5 tabular-nums text-right text-slate-600 dark:text-slate-300">
                        {formatDecimal(row.desp)}
                      </td>
                    )}
                    <td className="px-3 py-2.5 text-center whitespace-nowrap">
                      {isReader ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border ${
                            isDone
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                          }`}
                        >
                          {isDone ? 'Listo' : 'Pend.'}
                        </span>
                      ) : (
                        <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={isDone}
                            onChange={(e) => onToggle(e.target.checked)}
                            className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                          />
                          <span
                            className={`text-[10px] font-bold uppercase ${
                              isDone
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {isDone ? 'Listo' : 'Pend.'}
                          </span>
                        </label>
                      )}
                    </td>

                    {/* Columna OPERARIO / AYUDANTE (solo lectura para rol lector) */}
                    <td className="px-3 py-2.5 min-w-[240px]">
                      {isReader ? (
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          {selectedOperario ? (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 font-semibold">
                              Op: {selectedOperario}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                          {selectedAyudante && (
                            <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25 font-semibold">
                              Ay: {selectedAyudante}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-1.5">
                          <select
                            disabled={!isDone}
                            value={selectedOperario}
                            onChange={(e) => {
                              const nextOp = e.target.value;
                              patchRow(row.id, {
                                operario: nextOp,
                                ...(nextOp && nextOp === selectedAyudante ? { ayudante: '' } : {}),
                              });
                            }}
                            title={
                              isDone
                                ? 'Operario principal'
                                : 'Marcá el pedido como LISTO para asignar Operario'
                            }
                            className={`w-full px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors focus:outline-none ${
                              isDone
                                ? 'bg-white dark:bg-[#0B0F19] border-emerald-500/40 text-slate-900 dark:text-white focus:border-emerald-500 cursor-pointer'
                                : 'bg-slate-100/70 dark:bg-[#0B0F19]/40 border-slate-200/70 dark:border-slate-800 text-slate-400 dark:text-slate-600 opacity-55 cursor-not-allowed'
                            }`}
                          >
                            <option value="">
                              {isDone ? '— Operario —' : 'Operario'}
                            </option>
                            {operarioOptions.map((op) => (
                              <option key={op} value={op}>
                                {op}
                              </option>
                            ))}
                          </select>

                          <select
                            disabled={!isDone}
                            value={selectedAyudante}
                            onChange={(e) => patchRow(row.id, { ayudante: e.target.value })}
                            title={
                              isDone
                                ? 'Ayudante (opcional)'
                                : 'Marcá el pedido como LISTO para asignar Ayudante'
                            }
                            className={`w-full px-2 py-1.5 rounded-lg text-[11px] font-medium border transition-colors focus:outline-none ${
                              isDone
                                ? 'bg-white dark:bg-[#0B0F19] border-cyan-500/35 text-slate-800 dark:text-slate-200 focus:border-cyan-500 cursor-pointer'
                                : 'bg-slate-100/70 dark:bg-[#0B0F19]/40 border-slate-200/70 dark:border-slate-800 text-slate-400 dark:text-slate-600 opacity-55 cursor-not-allowed'
                            }`}
                          >
                            <option value="">
                              {isDone ? '— Sin ayudante —' : 'Ayudante'}
                            </option>
                            {ayudanteOptions.map((ay) => (
                              <option key={ay} value={ay}>
                                {ay}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </td>

                    {/* Observaciones (solo lectura para rol lector) */}
                    <td className="px-3 py-2.5 min-w-[160px]">
                      {isReader ? (
                        <span className="text-xs text-slate-600 dark:text-slate-300">
                          {row.observaciones || <span className="text-slate-400">—</span>}
                        </span>
                      ) : (
                        <input
                          type="text"
                          value={row.observaciones || ''}
                          onChange={(e) => patchRow(row.id, { observaciones: e.target.value })}
                          placeholder="Observaciones..."
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-slate-100 dark:bg-[#0B0F19] border border-transparent focus:border-emerald-500 text-slate-800 dark:text-slate-200 focus:outline-none"
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
              {currentList.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-6 py-12 text-center">
                    <div className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                      No hay registros cargados todavía
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Las órdenes cargadas aparecerán aquí filtradas por mes de programación y sucursal.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de gestión de operarios del taller (solo admin) */}
      {!isReader && (
        <OperariosModal
          isOpen={operariosModalOpen}
          onClose={() => setOperariosModalOpen(false)}
        />
      )}
    </div>
  );
}
