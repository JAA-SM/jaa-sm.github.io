import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Sidebar from './components/Layout/Sidebar';
import Topbar from './components/Layout/Topbar';
import ToastContainer from './components/Layout/ToastContainer';
import SyncConfigModal from './components/Layout/SyncConfigModal';
import LoginScreen from './components/Layout/LoginScreen';
import ProductionModule from './components/Production/ProductionModule';
import RemitosModule from './components/Remitos/RemitosModule';
import InventoryModule from './components/Inventory/InventoryModule';

function MainShell() {
  const { activeModule, isAuthenticated } = useApp();

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar />
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {activeModule === 'produccion' && <ProductionModule />}
          {activeModule === 'remitos' && <RemitosModule />}
          {activeModule === 'inventario' && <InventoryModule />}
        </main>
      </div>
      <SyncConfigModal />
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
