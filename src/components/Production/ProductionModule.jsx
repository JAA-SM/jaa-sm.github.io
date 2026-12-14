import React, { useState } from 'react';
import { PlusCircle, CalendarClock, Share2, BarChart3 } from 'lucide-react';
import OrderEntryForm from './OrderEntryForm';
import PendingAndSchedule from './PendingAndSchedule';
import BranchTracking from './BranchTracking';
import MonthlyDashboard from './MonthlyDashboard';

const SUB_TABS = [
  { id: 'resumen', label: 'Resumen Mensual', icon: BarChart3 },
  { id: 'ingreso', label: 'Ingreso de Pedidos', icon: PlusCircle },
  { id: 'pendientes', label: 'Pendientes y Agenda', icon: CalendarClock },
  { id: 'seguimiento', label: 'Seguimiento Sucursales', icon: Share2 },
];

export default function ProductionModule() {
  const [subTab, setSubTab] = useState('pendientes');

  return (
    <div className="space-y-6">
      {/* Sub-module navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {SUB_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-white shadow-md shadow-emerald-500/20'
                  : 'bg-white dark:bg-[#161E2E] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active sub-view */}
      {subTab === 'ingreso' && (
        <OrderEntryForm onOrderCreated={() => setSubTab('pendientes')} />
      )}
      {subTab === 'pendientes' && <PendingAndSchedule />}
      {subTab === 'seguimiento' && <BranchTracking />}
      {subTab === 'resumen' && <MonthlyDashboard />}
    </div>
  );
}
