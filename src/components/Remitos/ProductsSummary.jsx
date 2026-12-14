import React, { useState, useMemo } from 'react';
import {
  FileCheck2,
  Boxes,
  Search,
  Download,
  Printer,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { exportProductsToCSV } from '../../services/sheetsApi';
import { formatDecimal, parseDecimal } from '../../utils/formatters';

export default function ProductsSummary() {
  const { remitos, pushToast } = useApp();

  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 7)}-01`;
  const [fullHistory, setFullHistory] = useState(true);
  const [dateFrom, setDateFrom] = useState(monthStart);
  const [dateTo, setDateTo] = useState(today);
  const [search, setSearch] = useState('');

  // Remitos within date filter
  const filteredRemitos = useMemo(() => {
    if (fullHistory) return remitos;
    return remitos.filter((r) => {
      if (dateFrom && r.fecha < dateFrom) return false;
      if (dateTo && r.fecha > dateTo) return false;
      return true;
    });
  }, [remitos, fullHistory, dateFrom, dateTo]);

  // Consolidate ONLY items marked as contabilizar === true
  const consolidatedAll = useMemo(() => {
    const map = new Map();
    filteredRemitos.forEach((rem) => {
      const seenCodesInRemito = new Set();
      rem.items.forEach((item) => {
        if (!item.contabilizar) return;
        const code = item.codigo.trim().toUpperCase();
        if (!code) return;
        const qty = parseDecimal(item.cantidad);
        if (!map.has(code)) {
          map.set(code, {
            codigo: code,
            cantidadTotal: 0,
            descripcion: item.descripcion,
            remitosCount: 0,
          });
        }
        const entry = map.get(code);
        entry.cantidadTotal += qty;
        if (!seenCodesInRemito.has(code)) {
          entry.remitosCount += 1;
          seenCodesInRemito.add(code);
        }
      });
    });

    return Array.from(map.values()).sort((a, b) => b.cantidadTotal - a.cantidadTotal);
  }, [filteredRemitos]);

  const consolidatedFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return consolidatedAll;
    return consolidatedAll.filter(
      (row) =>
        row.codigo.toLowerCase().includes(q) ||
        row.descripcion.toLowerCase().includes(q)
    );
  }, [consolidatedAll, search]);

  const handleExportCSV = () => {
    if (!consolidatedFiltered.length) {
      pushToast('No hay productos consolidados para exportar.', 'warning');
      return;
    }
    const suffix = fullHistory ? 'historico' : `${dateFrom}_a_${dateTo}`;
    exportProductsToCSV(consolidatedFiltered, `resumen_remitos_${suffix}.csv`);
    pushToast('Archivo CSV descargado correctamente.', 'success');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* 2 Tarjetas KPI superiores (grid-cols-1 md:grid-cols-2) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-5 print-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Remitos Registrados
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500">
              <FileCheck2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {filteredRemitos.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {fullHistory ? 'Histórico completo' : `Período ${dateFrom} a ${dateTo}`}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-5 print-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Productos Diferentes
            </span>
            <div className="p-2 rounded-xl bg-cyan-500/15 text-cyan-500">
              <Boxes className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 text-3xl font-extrabold tabular-nums text-cyan-600 dark:text-cyan-400">
            {consolidatedAll.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Códigos únicos contabilizados
          </div>
        </div>
      </div>

      {/* Herramientas de Filtro, Exportar CSV e Imprimir */}
      <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={fullHistory}
              onChange={(e) => setFullHistory(e.target.checked)}
              className="w-4 h-4 accent-emerald-500 rounded"
            />
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Histórico completo
            </span>
          </label>

          {!fullHistory && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500 font-semibold">Desde:</span>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs tabular-nums"
                />
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500 font-semibold">Hasta:</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs tabular-nums"
                />
              </div>
            </div>
          )}

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar código o descripción..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-[#0B0F19] hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Imprimir
          </button>
        </div>
      </div>

      {/* Tabla de Productos Consolidados */}
      <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden print-card">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Consolidado de Productos Contabilizados
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {consolidatedFiltered.length} producto(s) listado(s)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0B0F19]/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-5 py-3">Cód. de Producto</th>
                <th className="px-5 py-3 text-right">Cantidad Total</th>
                <th className="px-5 py-3">Descripción</th>
              </tr>
            </thead>
            <tbody>
              {consolidatedFiltered.map((row) => (
                <tr
                  key={row.codigo}
                  className="border-b border-slate-200/70 dark:border-slate-800/80 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="px-5 py-3 tabular-nums font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                    {row.codigo}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums font-extrabold text-sm text-slate-900 dark:text-white whitespace-nowrap">
                    {formatDecimal(row.cantidadTotal)}
                  </td>
                  <td className="px-5 py-3">
                    <div className="font-semibold text-slate-800 dark:text-slate-100">
                      {row.descripcion}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      Aparece en{' '}
                      <span className="font-bold text-cyan-600 dark:text-cyan-400">
                        {row.remitosCount}{' '}
                        {row.remitosCount === 1 ? 'remito' : 'remitos'}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
              {consolidatedFiltered.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-6 py-12 text-center">
                    <div className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                      No hay registros cargados todavía
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Los productos contabilizados de los remitos registrados se consolidarán automáticamente aquí.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
