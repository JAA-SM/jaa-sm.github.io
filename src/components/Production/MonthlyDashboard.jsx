import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import {
  SlidersHorizontal,
  Clock,
  AlertCircle,
  Layers,
  Sparkles,
  Scissors,
  CheckCircle2,
  X,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUCURSALES } from '../../data/mockData';
import {
  formatDecimal,
  getCurrentMonthKey,
  getProductionMonthKey,
  getJadeProductionMonthKey,
  formatMonthLabel,
  parseDecimal,
} from '../../utils/formatters';
import OperariosModal from './OperariosModal';

function MachineBlock({
  title,
  subtitle,
  unit,
  accentColor,
  badgeClass,
  icon: Icon,
  orders,
  goal,
  dailyCapacity,
  theme,
}) {
  const byBranch = useMemo(() => {
    const map = {};
    SUCURSALES.forEach((s) => {
      map[s.code] = {
        code: s.code,
        shortName: s.shortName || s.code,
        fullName: s.name,
        color: s.color,
        total: 0,
        count: 0,
      };
    });

    orders.forEach((row) => {
      const code = row.vendedor || 'JCR';
      if (!map[code]) {
        map[code] = {
          code,
          shortName: code,
          fullName: code,
          color: '#64748B',
          total: 0,
          count: 0,
        };
      }
      map[code].total += parseDecimal(row.cant);
      map[code].count += 1;
    });

    return Object.values(map);
  }, [orders]);

  const totalAccumulated = useMemo(
    () => byBranch.reduce((acc, b) => acc + b.total, 0),
    [byBranch]
  );

  // Excluir MAA (Martín Amiano) únicamente de los gráficos de barras (se mantiene en tabla y Total Mes)
  const barChartData = useMemo(
    () => byBranch.filter((b) => b.code !== 'MAA'),
    [byBranch]
  );

  const isOrderDone = (o) => Boolean(o.estado || o.ok || o.ctrl);

  const completedVolume = useMemo(
    () =>
      orders
        .filter((o) => isOrderDone(o))
        .reduce((acc, o) => acc + parseDecimal(o.cant), 0),
    [orders]
  );

  const pendingVolume = useMemo(
    () =>
      orders
        .filter((o) => !isOrderDone(o))
        .reduce((acc, o) => acc + parseDecimal(o.cant), 0),
    [orders]
  );

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => !isOrderDone(o)).length,
    [orders]
  );

  const pctRaw = goal > 0 ? (completedVolume / goal) * 100 : 0;
  const approxDelayDays =
    dailyCapacity > 0 ? pendingVolume / dailyCapacity : 0;

  const donutData = [
    { name: 'Terminado', value: Math.min(completedVolume, goal) },
    { name: 'Restante meta', value: Math.max(0, goal - completedVolume) },
  ];

  const remainingColor = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#475569';
  const tooltipBg = theme === 'dark' ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = theme === 'dark' ? '#334155' : '#CBD5E1';

  return (
    <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md"
            style={{ backgroundColor: accentColor }}
          >
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-3 py-1 rounded-full text-xs font-bold border ${badgeClass}`}>
            Meta: {formatDecimal(goal)} {unit}
          </span>
        </div>
      </div>

      {/* 4-part responsive body: Branch Table | Bar Chart (sin MAA) | Donut Progress | Load & Delay KPIs */}
      <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[minmax(255px,1.25fr)_minmax(210px,1.1fr)_188px_minmax(195px,0.95fr)] gap-5 items-center">
        {/* 1. Tabla resumen por sucursal (con MAA y Total Mes, ancho y padding optimizados) */}
        <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                <th className="px-3.5 py-2.5 text-left whitespace-nowrap">Sucursal</th>
                <th className="px-3.5 py-2.5 text-right whitespace-nowrap">{unit}</th>
              </tr>
            </thead>
            <tbody>
              {byBranch.map((b) => (
                <tr
                  key={b.code}
                  className="border-b border-slate-200/60 dark:border-slate-800/60 last:border-0"
                >
                  <td className="px-3.5 py-2 font-semibold text-slate-700 dark:text-slate-200">
                    <div className="flex items-center gap-2 whitespace-nowrap">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: b.color }}
                      />
                      <span className="font-bold shrink-0">{b.code}</span>
                      {b.shortName && b.shortName !== b.code && (
                        <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                          {b.shortName}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3.5 py-2 text-right tabular-nums font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    {formatDecimal(b.total)}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-200/60 dark:bg-slate-800/70 font-bold">
                <td className="px-3.5 py-2.5 text-slate-900 dark:text-white uppercase text-[11px] whitespace-nowrap">
                  Total Mes
                </td>
                <td
                  className="px-3.5 py-2.5 text-right tabular-nums text-sm whitespace-nowrap"
                  style={{ color: accentColor }}
                >
                  {formatDecimal(totalAccumulated)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 2. Gráfico de Barras (JCR, JAR, BV, SJ — excluye MAA) */}
        <div className="h-52 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barChartData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
              <XAxis
                dataKey="code"
                tick={{ fill: tickColor, fontSize: 11, fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: tickColor, fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: theme === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)' }}
                contentStyle={{
                  backgroundColor: tooltipBg,
                  borderColor: tooltipBorder,
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
                labelFormatter={(label, payload) =>
                  payload?.[0]?.payload?.fullName || label
                }
                formatter={(value) => [`${formatDecimal(value)} ${unit}`, 'Acumulado']}
              />
              <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={38}>
                {barChartData.map((entry) => (
                  <Cell key={entry.code} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* 3. Gráfico de Dona / Torta (% vs Meta Mensual) */}
        <div className="flex flex-col items-center justify-center">
          <div className="relative w-44 h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={76}
                  startAngle={90}
                  endAngle={-270}
                  stroke="none"
                  cornerRadius={6}
                >
                  <Cell fill={accentColor} />
                  <Cell fill={remainingColor} />
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  formatter={(val) => `${formatDecimal(val)} ${unit}`}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span
                className="text-2xl font-extrabold tabular-nums"
                style={{ color: accentColor }}
              >
                {formatDecimal(pctRaw, 1)}%
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Meta Mensual
              </span>
            </div>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 text-center whitespace-nowrap">
            <strong className="text-slate-900 dark:text-white tabular-nums">
              {formatDecimal(completedVolume)}
            </strong>{' '}
            / {formatDecimal(goal)} {unit}
          </div>
        </div>

        {/* 4. Indicadores de Carga y Demora Aproximada */}
        <div className="space-y-3">
          <div className="rounded-xl p-4 bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span>Pendiente de Proceso</span>
              <AlertCircle className="w-4 h-4 text-amber-500" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold tabular-nums text-amber-500">
                {formatDecimal(pendingVolume)}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {unit} ({pendingOrdersCount} órd.)
              </span>
            </div>
          </div>

          <div className="rounded-xl p-4 bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span>Demora Aproximada</span>
              <Clock className="w-4 h-4 text-cyan-500" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold tabular-nums text-cyan-600 dark:text-cyan-400">
                {formatDecimal(approxDelayDays, 1)}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                días hábiles
              </span>
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              Base: {formatDecimal(dailyCapacity)} {unit}/día
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function OperatorsProductionCard({
  selcoMonth,
  jadeMonth,
  verticalMonth,
  operarios,
  selectedMonthLabel,
  onOpenManage,
  isReader,
}) {
  const [roleView, setRoleView] = useState('combined'); // 'combined' | 'operario' | 'ayudante'

  const statsRows = useMemo(() => {
    const map = new Map();

    const ensurePerson = (name) => {
      if (!map.has(name)) {
        map.set(name, {
          name,
          op: { selco: 0, vertical: 0, jade: 0, jobs: 0 },
          ay: { selco: 0, vertical: 0, jade: 0, jobs: 0 },
        });
      }
      return map.get(name);
    };

    // Incluir a todas las personas registradas en el taller
    (operarios || []).forEach((name) => ensurePerson(name));

    const accumulate = (orders, machineKey) => {
      orders.forEach((row) => {
        if (!row.estado) return; // Solo contabiliza pedidos marcados LISTO
        const qty = parseDecimal(row.cant);
        const opName = (row.operario || '').trim();
        const ayName = (row.ayudante || '').trim();

        if (opName) {
          const entry = ensurePerson(opName);
          entry.op[machineKey] += qty;
          entry.op.jobs += 1;
        }
        if (ayName) {
          const entry = ensurePerson(ayName);
          entry.ay[machineKey] += qty;
          entry.ay.jobs += 1;
        }
      });
    };

    accumulate(selcoMonth, 'selco');
    accumulate(verticalMonth, 'vertical');
    accumulate(jadeMonth, 'jade');

    return Array.from(map.values())
      .map((entry) => {
        const combined = {
          selco: entry.op.selco + entry.ay.selco,
          vertical: entry.op.vertical + entry.ay.vertical,
          jade: entry.op.jade + entry.ay.jade,
          jobs: entry.op.jobs + entry.ay.jobs,
        };
        const active =
          roleView === 'operario'
            ? entry.op
            : roleView === 'ayudante'
            ? entry.ay
            : combined;
        return { ...entry, combined, active };
      })
      .sort((a, b) => b.active.jobs - a.active.jobs || a.name.localeCompare(b.name));
  }, [selcoMonth, jadeMonth, verticalMonth, operarios, roleView]);

  const totals = useMemo(
    () =>
      statsRows.reduce(
        (acc, r) => ({
          selco: acc.selco + r.active.selco,
          vertical: acc.vertical + r.active.vertical,
          jade: acc.jade + r.active.jade,
          jobs: acc.jobs + r.active.jobs,
        }),
        { selco: 0, vertical: 0, jade: 0, jobs: 0 }
      ),
    [statsRows]
  );

  return (
    <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center text-white shadow-md shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Producción por Operario y Ayudante
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Trabajos terminados (LISTO) en <strong>{selectedMonthLabel}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Role view segmented toggle */}
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800">
            {[
              { id: 'combined', label: 'Total combinado' },
              { id: 'operario', label: 'Como Operario' },
              { id: 'ayudante', label: 'Como Ayudante' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRoleView(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  roleView === opt.id
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {!isReader && (
            <button
              type="button"
              onClick={onOpenManage}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-[#0B0F19] hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-emerald-500" />
              Gestionar operarios
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-[#0B0F19]/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <th className="px-5 py-3">Personal del Taller</th>
              <th className="px-4 py-3 text-right">Placas Selco SK2</th>
              <th className="px-4 py-3 text-right">Placas Vertical</th>
              <th className="px-4 py-3 text-right">Metros Jade 240</th>
              <th className="px-5 py-3 text-right">Órdenes / Trabajos</th>
            </tr>
          </thead>
          <tbody>
            {statsRows.map((row) => (
              <tr
                key={row.name}
                className="border-b border-slate-200/70 dark:border-slate-800/80 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                <td className="px-5 py-3">
                  <div className="font-bold text-slate-900 dark:text-white">{row.name}</div>
                  {roleView === 'combined' && (
                    <div className="flex items-center gap-2 mt-1 text-[10px] tabular-nums">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold">
                        Operario: {row.op.jobs}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-semibold">
                        Ayudante: {row.ay.jobs}
                      </span>
                    </div>
                  )}
                </td>

                <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                  <div className="font-extrabold text-sm text-emerald-600 dark:text-emerald-400">
                    {formatDecimal(row.active.selco)} <span className="text-[11px] font-normal text-slate-500">hojas</span>
                  </div>
                  {roleView === 'combined' && (row.op.selco > 0 || row.ay.selco > 0) && (
                    <div className="text-[10px] text-slate-400">
                      Op: {formatDecimal(row.op.selco)} · Ay: {formatDecimal(row.ay.selco)}
                    </div>
                  )}
                </td>

                <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                  <div className="font-extrabold text-sm text-violet-600 dark:text-violet-400">
                    {formatDecimal(row.active.vertical)} <span className="text-[11px] font-normal text-slate-500">hojas</span>
                  </div>
                  {roleView === 'combined' && (row.op.vertical > 0 || row.ay.vertical > 0) && (
                    <div className="text-[10px] text-slate-400">
                      Op: {formatDecimal(row.op.vertical)} · Ay: {formatDecimal(row.ay.vertical)}
                    </div>
                  )}
                </td>

                <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                  <div className="font-extrabold text-sm text-cyan-600 dark:text-cyan-400">
                    {formatDecimal(row.active.jade)} <span className="text-[11px] font-normal text-slate-500">mts</span>
                  </div>
                  {roleView === 'combined' && (row.op.jade > 0 || row.ay.jade > 0) && (
                    <div className="text-[10px] text-slate-400">
                      Op: {formatDecimal(row.op.jade)} · Ay: {formatDecimal(row.ay.jade)}
                    </div>
                  )}
                </td>

                <td className="px-5 py-3 text-right tabular-nums whitespace-nowrap">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 font-extrabold text-slate-900 dark:text-white">
                    {row.active.jobs}
                  </span>
                </td>
              </tr>
            ))}

            {statsRows.length > 0 && (
              <tr className="bg-slate-100/80 dark:bg-slate-800/60 font-bold text-xs">
                <td className="px-5 py-3 uppercase text-[11px] text-slate-700 dark:text-slate-200">
                  Total asignado ({roleView === 'operario' ? 'Operario' : roleView === 'ayudante' ? 'Ayudante' : 'Combinado'})
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatDecimal(totals.selco)} hojas
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-violet-600 dark:text-violet-400">
                  {formatDecimal(totals.vertical)} hojas
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-cyan-600 dark:text-cyan-400">
                  {formatDecimal(totals.jade)} mts
                </td>
                <td className="px-5 py-3 text-right tabular-nums text-slate-900 dark:text-white">
                  {totals.jobs}
                </td>
              </tr>
            )}

            {statsRows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-10 text-center">
                  <div className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                    No hay operarios registrados todavía
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Usá el botón <strong>&ldquo;Gestionar operarios&rdquo;</strong> para cargar el personal del taller y asignarlos al marcar pedidos como LISTO.
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function MonthlyDashboard() {
  const {
    theme,
    selcoOrders,
    jadeOrders,
    verticalOrders,
    operarios,
    isReader,
    productionConfig,
    updateProductionConfig,
  } = useApp();

  const currentMonthKey = getCurrentMonthKey();
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);
  const [configOpen, setConfigOpen] = useState(false);
  const [operariosModalOpen, setOperariosModalOpen] = useState(false);
  const [goalForm, setGoalForm] = useState(productionConfig.goals);
  const [capForm, setCapForm] = useState(productionConfig.dailyCapacity);

  const allPlateOrders = useMemo(
    () => [...selcoOrders, ...verticalOrders],
    [selcoOrders, verticalOrders]
  );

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

  const selcoMonth = useMemo(
    () =>
      selectedMonth === 'all'
        ? selcoOrders
        : selcoOrders.filter(
            (o) => getProductionMonthKey(o, currentMonthKey) === selectedMonth
          ),
    [selcoOrders, selectedMonth, currentMonthKey]
  );

  const jadeMonth = useMemo(
    () =>
      selectedMonth === 'all'
        ? jadeOrders
        : jadeOrders.filter(
            (o) =>
              getJadeProductionMonthKey(o, allPlateOrders, currentMonthKey) === selectedMonth
          ),
    [jadeOrders, allPlateOrders, selectedMonth, currentMonthKey]
  );

  const verticalMonth = useMemo(
    () =>
      selectedMonth === 'all'
        ? verticalOrders
        : verticalOrders.filter(
            (o) => getProductionMonthKey(o, currentMonthKey) === selectedMonth
          ),
    [verticalOrders, selectedMonth, currentMonthKey]
  );

  const handleSaveConfig = (e) => {
    e.preventDefault();
    updateProductionConfig({
      goals: {
        selco: Math.max(1, parseDecimal(goalForm.selco)),
        jade: Math.max(1, parseDecimal(goalForm.jade)),
        vertical: Math.max(1, parseDecimal(goalForm.vertical)),
      },
      dailyCapacity: {
        selco: Math.max(1, parseDecimal(capForm.selco)),
        jade: Math.max(1, parseDecimal(capForm.jade)),
        vertical: Math.max(1, parseDecimal(capForm.vertical)),
      },
    });
    setConfigOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Resumen Mensual de Producción por Máquina
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Métricas en tiempo real desglosadas por sucursal/vendedor, avance vs. meta y demora estimada.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
          >
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
            <option value="all">Acumulado Histórico</option>
          </select>

          {!isReader && (
            <button
              onClick={() => {
                setGoalForm(productionConfig.goals);
                setCapForm(productionConfig.dailyCapacity);
                setConfigOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#161E2E] hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-500" />
              Configurar Metas
            </button>
          )}
        </div>
      </div>

      {/* Inline Configurable Goals Drawer */}
      {configOpen && (
        <form
          onSubmit={handleSaveConfig}
          className="rounded-2xl bg-white dark:bg-[#161E2E] border border-emerald-500/40 p-5 shadow-lg space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Configuración de Metas Mensuales y Ritmo Diario (Cálculo de Demora)
            </h3>
            <button
              type="button"
              onClick={() => setConfigOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { key: 'selco', label: 'Selco SK2', unit: 'hojas' },
              { key: 'jade', label: 'Jade 240', unit: 'mts' },
              { key: 'vertical', label: 'Cortadora Vertical', unit: 'hojas' },
            ].map((m) => (
              <div
                key={m.key}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 space-y-2.5"
              >
                <div className="text-xs font-bold text-slate-900 dark:text-white">{m.label}</div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      Meta mensual ({m.unit})
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={goalForm[m.key]}
                      onChange={(e) =>
                        setGoalForm((prev) => ({ ...prev, [m.key]: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs tabular-nums bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      Capacidad/día ({m.unit})
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={capForm[m.key]}
                      onChange={(e) =>
                        setCapForm((prev) => ({ ...prev, [m.key]: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs tabular-nums bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-500 to-cyan-500 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Aplicar parámetros
            </button>
          </div>
        </form>
      )}

      {/* 3 Machine Blocks */}
      <div className="space-y-6">
        <MachineBlock
          title="Selco SK2 — Seccionadora Horizontal"
          subtitle="Corte optimizado de placas por sucursal/vendedor"
          unit="hojas"
          accentColor="#10B981"
          badgeClass="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
          icon={Layers}
          orders={selcoMonth}
          goal={productionConfig.goals.selco}
          dailyCapacity={productionConfig.dailyCapacity.selco}
          theme={theme}
        />

        <MachineBlock
          title="Jade 240 — Pegadora de Cantos"
          subtitle="Metros lineales de tapacantos PVC / ABS procesados"
          unit="mts"
          accentColor="#06B6D4"
          badgeClass="bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border-cyan-500/30"
          icon={Sparkles}
          orders={jadeMonth}
          goal={productionConfig.goals.jade}
          dailyCapacity={productionConfig.dailyCapacity.jade}
          theme={theme}
        />

        <MachineBlock
          title="Cortadora Vertical"
          subtitle="Cortes de dimensionado rápido y fenólicos/MDF crudo"
          unit="hojas"
          accentColor="#8B5CF6"
          badgeClass="bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/30"
          icon={Scissors}
          orders={verticalMonth}
          goal={productionConfig.goals.vertical}
          dailyCapacity={productionConfig.dailyCapacity.vertical}
          theme={theme}
        />

        {/* Conteo mensual por Operario y Ayudante */}
        <OperatorsProductionCard
          selcoMonth={selcoMonth}
          jadeMonth={jadeMonth}
          verticalMonth={verticalMonth}
          operarios={operarios}
          isReader={isReader}
          selectedMonthLabel={
            selectedMonth === 'all' ? 'Acumulado Histórico' : formatMonthLabel(selectedMonth)
          }
          onOpenManage={() => setOperariosModalOpen(true)}
        />
      </div>

      {!isReader && (
        <OperariosModal
          isOpen={operariosModalOpen}
          onClose={() => setOperariosModalOpen(false)}
        />
      )}
    </div>
  );
}
