import React from 'react';
import {
  Sun,
  Moon,
  LogOut,
  Menu,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Database,
  Eye,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

const MODULE_TITLES = {
  produccion: {
    title: 'Producción — Corte y Pegado',
    desc: 'Selco SK2 · Jade 240 · Cortadora Vertical',
  },
  remitos: {
    title: 'Control de Remitos',
    desc: 'Sistema JAA Remitos · Gestión y Consolidación de Productos',
  },
  inventario: {
    title: 'Control de Inventario',
    desc: 'Progreso de Conteo en Vivo · 12 Rubros Operativos',
  },
};

export default function Topbar() {
  const {
    theme,
    toggleTheme,
    activeModule,
    setMobileMenuOpen,
    user,
    isReader,
    logout,
    syncStatus,
    triggerManualSync,
    pullFromCloud,
    setSyncModalOpen,
  } = useApp();

  const meta = MODULE_TITLES[activeModule] || MODULE_TITLES.produccion;

  return (
    <header className="h-16 sticky top-0 z-20 px-4 lg:px-6 flex items-center justify-between gap-4 bg-white/85 dark:bg-[#0B0F19]/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80">
      {/* Left: Hamburger + Module Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Abrir menú"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
            {meta.title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate hidden sm:block">
            {meta.desc}
          </p>
        </div>
      </div>

      {/* Right: Role Badge + Sync Status + Theme Toggle + User + Logout */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Badge visible de Modo Lectura */}
        {isReader && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/35">
            <Eye className="w-3.5 h-3.5" />
            <span>Modo Lectura</span>
          </span>
        )}

        {/* Sync badge */}
        <div className="hidden md:flex items-center gap-1 bg-slate-100 dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 rounded-xl p-1">
          {!isReader ? (
            <button
              onClick={() => setSyncModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Configurar Google Sheets / Supabase"
            >
              {syncStatus.state === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 text-cyan-500 animate-spin" />
              ) : syncStatus.state === 'error' ? (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              )}
              <span className="capitalize">
                {syncStatus.provider === 'local' ? 'Local Sync' : syncStatus.provider}
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              {syncStatus.state === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 text-cyan-500 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              )}
              <span>Consulta</span>
            </div>
          )}
          <button
            onClick={() =>
              isReader || syncStatus.provider === 'sheets'
                ? pullFromCloud({ silent: false })
                : triggerManualSync()
            }
            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-500 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title={
              isReader || syncStatus.provider === 'sheets'
                ? 'Actualizar datos desde Google Sheets'
                : 'Sincronizar ahora'
            }
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncStatus.state === 'syncing' ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Mobile sync icon (solo admin) */}
        {!isReader && (
          <button
            onClick={() => setSyncModalOpen(true)}
            className="md:hidden p-2 rounded-xl bg-slate-100 dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 text-cyan-500"
            title="Sincronización"
          >
            <Database className="w-4 h-4" />
          </button>
        )}

        {/* Theme Switcher */}
        <button
          onClick={toggleTheme}
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-[#161E2E] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          title={theme === 'dark' ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro'}
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">Claro</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-indigo-500" />
              <span className="hidden sm:inline">Oscuro</span>
            </>
          )}
        </button>

        {/* User profile pill */}
        <div className="flex items-center gap-2.5 pl-2 pr-2 sm:pr-3 py-1 rounded-xl bg-slate-100/80 dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500 to-cyan-500 text-white text-xs font-bold flex items-center justify-center shrink-0">
            {user.initials}
          </div>
          <div className="hidden sm:block leading-tight">
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              {user.name}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              {user.role}
            </div>
          </div>
        </div>

        {/* Logout */}
        <button
          onClick={logout}
          className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/25 transition-colors cursor-pointer"
          title="Cerrar sesión"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
