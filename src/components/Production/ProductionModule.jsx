import React, { useState, useEffect } from 'react';
import { PlusCircle, CalendarClock, Share2, BarChart3 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import OrderEntryForm from './OrderEntryForm';
import PendingAndSchedule from './PendingAndSchedule';
import BranchTracking from './BranchTracking';
import MonthlyDashboard from './MonthlyDashboard';

const ALL_SUB_TABS = [
  { id: 'resumen', label: 'Resumen Mensual', icon: BarChart3, readerAllowed: true },
  { id: 'ingreso', label: 'Ingreso de Pedidos', icon: PlusCircle, readerAllowed: false },
  { id: 'pendientes', label: 'Pendientes y Agenda', icon: CalendarClock, readerAllowed: false },
  { id: 'seguimiento', label: 'Seguimiento de Pedidos', icon: Share2, readerAllowed: true },
];

export default function ProductionModule() {
  const { isReader } = useApp();
  const [subTab, setSubTab] = useState(() => (isReader ? 'resumen' : 'pendientes'));

  const visibleTabs = isReader
    ? ALL_SUB_TABS.filter((t) => t.readerAllowed)
    : ALL_SUB_TABS;

  // Garantizar que el rol lector nunca pueda quedar en una pestaña no permitida
  useEffect(() => {
    if (isReader && (subTab === 'ingreso' || subTab === 'pendientes')) {
      setSubTab('resumen');
    }
  }, [isReader, subTab]);

  const effectiveTab =
    isReader && (subTab === 'ingreso' || subTab === 'pendientes') ? 'resumen' : subTab;

  return (
    <div className="space-y-6">
      {/* Sub-module navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const active = effectiveTab === tab.id;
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
      {!isReader && effectiveTab === 'ingreso' && (
        <OrderEntryForm onOrderCreated={() => setSubTab('pendientes')} />
      )}
      {!isReader && effectiveTab === 'pendientes' && <PendingAndSchedule />}
      {effectiveTab === 'seguimiento' && <BranchTracking />}
      {effectiveTab === 'resumen' && <MonthlyDashboard />}
    </div>
  );
}
