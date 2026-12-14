import React, { useState } from 'react';
import { FilePlus2, BarChart2, History } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import RemitosManagement from './RemitosManagement';
import ProductsSummary from './ProductsSummary';

export default function RemitosModule() {
  const { isReader } = useApp();
  const [subTab, setSubTab] = useState('gestion'); // 'gestion' | 'resumen'

  if (isReader) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 no-print">
          <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-cyan-500 text-white shadow-md shadow-emerald-500/20">
            <History className="w-4 h-4" />
            Historial de Remitos (Solo consulta)
          </span>
        </div>
        <RemitosManagement />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 no-print">
        <button
          onClick={() => setSubTab('gestion')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            subTab === 'gestion'
              ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-white shadow-md shadow-emerald-500/20'
              : 'bg-white dark:bg-[#161E2E] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40'
          }`}
        >
          <FilePlus2 className="w-4 h-4" />
          Gestión de Remitos
        </button>

        <button
          onClick={() => setSubTab('resumen')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            subTab === 'resumen'
              ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-white shadow-md shadow-emerald-500/20'
              : 'bg-white dark:bg-[#161E2E] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40'
          }`}
        >
          <BarChart2 className="w-4 h-4" />
          Resumen de Productos
        </button>
      </div>

      {subTab === 'gestion' ? <RemitosManagement /> : <ProductsSummary />}
    </div>
  );
}
