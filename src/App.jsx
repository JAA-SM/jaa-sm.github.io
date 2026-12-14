import React from 'react';
import { AlertTriangle, RefreshCw, Database, X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import Sidebar from './components/Layout/Sidebar';
import Topbar from './components/Layout/Topbar';
import ToastContainer from './components/Layout/ToastContainer';
import SyncConfigModal from './components/Layout/SyncConfigModal';
import LoginScreen from './components/Layout/LoginScreen';
import ProductionModule from './components/Production/ProductionModule';
import RemitosModule from './components/Remitos/RemitosModule';
import InventoryModule from './components/Inventory/InventoryModule';

function SyncErrorBanner() {
  const { syncStatus, triggerManualSync, pullFromCloud, setSyncModalOpen, dismissSyncError, isReader } = useApp();

  if (syncStatus.state !== 'error' || !syncStatus.error) return null;

  return (
    <div className="mb-5 rounded-2xl bg-rose-500/10 border border-rose-500/40 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm no-print">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-rose-500/20 text-rose-500 shrink-0 mt-0.5">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="text-xs space-y-1">
          <div className="font-bold text-rose-600 dark:text-rose-300 text-sm">
            {isReader
              ? 'No se pudieron actualizar los datos desde Google Sheets'
              : 'No se pudo sincronizar con Google Sheets (guardado solo localmente)'}
          </div>
          <p className="text-rose-700/90 dark:text-rose-200/90 leading-relaxed">
            {syncStatus.error}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => (isReader ? pullFromCloud({ silent: false }) : triggerManualSync())}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-rose-500 hover:bg-rose-600 text-white transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {isReader ? 'Reintentar lectura' : 'Reintentar guardado'}
        </button>
        {!isReader && (
          <button
            type="button"
            onClick={() => setSyncModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white/80 dark:bg-[#0B0F19] hover:bg-white dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-rose-500/30 transition-colors cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-cyan-500" />
            Revisar configuración
          </button>
        )}
        <button
          type="button"
          onClick={dismissSyncError}
          className="p-1.5 rounded-lg text-rose-400 hover:text-rose-200 hover:bg-rose-500/20 cursor-pointer"
          title="Ocultar aviso"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function MainShell() {
  const { activeModule, isAuthenticated, isReader } = useApp();

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar />
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          <SyncErrorBanner />
          {activeModule === 'produccion' && <ProductionModule />}
          {activeModule === 'remitos' && <RemitosModule />}
          {activeModule === 'inventario' && <InventoryModule />}
        </main>
      </div>
      {!isReader && <SyncConfigModal />}
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}
