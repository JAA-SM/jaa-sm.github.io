import React from 'react';
import {
  Factory,
  FileSpreadsheet,
  ClipboardCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Layers,
  X,
  Database,
  Eye,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

const NAV_ITEMS = [
  {
    id: 'produccion',
    label: 'Producción',
    subtitle: 'Corte y Pegado',
    icon: Factory,
  },
  {
    id: 'remitos',
    label: 'Control de Remitos',
    subtitle: 'Sistema JAA Remitos',
    icon: FileSpreadsheet,
  },
  {
    id: 'inventario',
    label: 'Control de Inventario',
    subtitle: 'Progreso de Conteo',
    icon: ClipboardCheck,
  },
];

export default function Sidebar() {
  const {
    activeModule,
    setActiveModule,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    globalBadges,
    setSyncModalOpen,
    syncStatus,
    isReader,
  } = useApp();

  const renderBadge = (id) => {
    if (id === 'produccion') {
      return (
        <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-amber-500/15 text-amber-500 dark:text-amber-400 border border-amber-500/25">
          {globalBadges.pendingSelco} pend.
        </span>
      );
    }
    if (id === 'remitos') {
      return (
        <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25">
          {globalBadges.totalRemitos}
        </span>
      );
    }
    if (id === 'inventario') {
      return (
        <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
          {globalBadges.inventoryPct}%
        </span>
      );
    }
    return null;
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800/80 transition-all duration-200">
      {/* Brand header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800/80 shrink-0">
        <div className={`flex items-center gap-3 overflow-hidden ${sidebarCollapsed ? 'justify-center w-full' : ''}`}>
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/20 shrink-0">
            <Layers className="w-5 h-5 text-white" />
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <div className="font-bold text-sm tracking-tight text-slate-900 dark:text-white truncate">
                Maderas Amiano
              </div>
              <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 truncate">
                Gestión Integral ERP
              </div>
            </div>
          )}
        </div>
        {mobileMenuOpen && (
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Cerrar menú"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation items */}
      <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
        {!sidebarCollapsed && (
          <div className="px-3 pt-1 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Módulos Operativos
          </div>
        )}
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeModule === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveModule(item.id);
                setMobileMenuOpen(false);
              }}
              title={sidebarCollapsed ? `${item.label} — ${item.subtitle}` : undefined}
              className={`w-full group flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all duration-150 cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-emerald-500/15 via-cyan-500/10 to-transparent text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent'
              } ${sidebarCollapsed ? 'justify-center px-2' : ''}`}
            >
              <div
                className={`p-2 rounded-lg shrink-0 transition-colors ${
                  isActive
                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 group-hover:text-emerald-500'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>

              {!sidebarCollapsed && (
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold truncate">{item.label}</span>
                    {renderBadge(item.id)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {item.subtitle}
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer: Sync shortcut (solo admin) o indicador Modo Lectura + Collapse toggle */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 space-y-2 shrink-0">
        {!isReader ? (
          <button
            onClick={() => setSyncModalOpen(true)}
            title="Integración Google Sheets / Supabase"
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-100/80 dark:bg-[#161E2E] hover:bg-slate-200/70 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer ${
              sidebarCollapsed ? 'justify-center px-2' : ''
            }`}
          >
            <Database className="w-4 h-4 text-cyan-500 shrink-0" />
            {!sidebarCollapsed && (
              <div className="flex-1 flex items-center justify-between min-w-0">
                <span className="truncate">Sheets / Supabase</span>
                <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {syncStatus.provider}
                </span>
              </div>
            )}
          </button>
        ) : (
          <div
            title="Sesión en Modo Lectura (Solo consulta)"
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold bg-cyan-500/10 border border-cyan-500/25 text-cyan-600 dark:text-cyan-300 ${
              sidebarCollapsed ? 'justify-center px-2' : ''
            }`}
          >
            <Eye className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span className="truncate">Modo Lectura</span>}
          </div>
        )}

        <button
          onClick={() => setSidebarCollapsed((c) => !c)}
          className="hidden lg:flex w-full items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <>
              <PanelLeftClose className="w-4 h-4" />
              <span>Colapsar menú</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-all duration-200 z-30 ${
          sidebarCollapsed ? 'w-[76px]' : 'w-[272px]'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
