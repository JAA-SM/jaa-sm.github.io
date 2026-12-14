import React, { useState, useEffect } from 'react';
import {
  X,
  Database,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  CloudDownload,
  CloudUpload,
  PlugZap,
  Loader2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SHEETS_SCHEMA_MAP, testSheetsConnection } from '../../services/sheetsApi';
import { hasGeminiApiKey } from '../../services/geminiOcr';

export default function SyncConfigModal() {
  const {
    syncModalOpen,
    setSyncModalOpen,
    syncConfig,
    updateSyncConfiguration,
    triggerManualSync,
    pullFromCloud,
    clearAllData,
  } = useApp();

  const [form, setForm] = useState(syncConfig);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null); // { ok, spreadsheetName?, error? }
  const geminiConfigured = hasGeminiApiKey();

  useEffect(() => {
    setForm(syncConfig);
    setTestResult(null);
  }, [syncConfig, syncModalOpen]);

  if (!syncModalOpen) return null;

  const handleSave = (e) => {
    e.preventDefault();
    updateSyncConfiguration(form);
    if (form.provider === 'sheets' && form.sheetsWebhookUrl) {
      pullFromCloud({ silent: false, overrideConfig: form });
    }
    setSyncModalOpen(false);
  };

  const handleTestSheets = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testSheetsConnection(form.sheetsWebhookUrl, form.sheetsApiToken);
    setTestResult(res);
    setTesting(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/15 text-cyan-500">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Base de Datos (Google Sheets / Supabase)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sincronización bidireccional en tiempo real · Script incluido en <code className="text-emerald-500">google-apps-script/Code.gs</code>
              </p>
            </div>
          </div>
          <button
            onClick={() => setSyncModalOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Provider selector */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Proveedor de Base de Datos
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'local', label: 'Solo Local' },
                { id: 'sheets', label: 'Google Sheets' },
                { id: 'supabase', label: 'Supabase' },
              ].map((opt) => (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => {
                    setForm((f) => ({ ...f, provider: opt.id }));
                    setTestResult(null);
                  }}
                  className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    form.provider === opt.id
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-300'
                      : 'bg-slate-50 dark:bg-[#0B0F19] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {form.provider === 'sheets' && (
            <div className="space-y-3.5 p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  URL de Aplicación Web de Google Apps Script (/exec) *
                </label>
                <input
                  type="url"
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  value={form.sheetsWebhookUrl}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, sheetsWebhookUrl: e.target.value }));
                    setTestResult(null);
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Token Secreto (opcional — solo si configuraste API_TOKEN en Code.gs)
                </label>
                <input
                  type="password"
                  placeholder="Dejar vacío si no configuraste API_TOKEN"
                  value={form.sheetsApiToken || ''}
                  onChange={(e) => setForm((f) => ({ ...f, sheetsApiToken: e.target.value }))}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Probar conexión */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleTestSheets}
                  disabled={testing || !form.sheetsWebhookUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 disabled:opacity-50 cursor-pointer"
                >
                  {testing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <PlugZap className="w-3.5 h-3.5" />
                  )}
                  {testing ? 'Probando...' : 'Probar conexión'}
                </button>

                {form.sheetsWebhookUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => pullFromCloud({ silent: false, overrideConfig: form })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <CloudDownload className="w-3.5 h-3.5 text-emerald-500" />
                      Traer desde Sheets
                    </button>
                    <button
                      type="button"
                      onClick={triggerManualSync}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <CloudUpload className="w-3.5 h-3.5 text-cyan-500" />
                      Subir a Sheets
                    </button>
                  </>
                )}
              </div>

              {testResult && (
                <div
                  className={`p-3 rounded-lg text-xs flex items-start gap-2 border ${
                    testResult.ok
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'
                  }`}
                >
                  {testResult.ok ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>
                        Conexión exitosa con la planilla:{' '}
                        <strong>{testResult.spreadsheetName}</strong>
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                      <span>{testResult.error}</span>
                    </>
                  )}
                </div>
              )}

              <div className="pt-1">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  8 pestañas creadas automáticamente en tu planilla:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.values(SHEETS_SCHEMA_MAP).map((tab) => (
                    <span
                      key={tab}
                      className="px-2 py-0.5 text-[10px] tabular-nums font-semibold rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                    >
                      {tab}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {form.provider === 'supabase' && (
            <div className="space-y-3 p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Supabase Project URL
                </label>
                <input
                  type="url"
                  placeholder="https://tuproyecto.supabase.co"
                  value={form.supabaseUrl}
                  onChange={(e) => setForm((f) => ({ ...f, supabaseUrl: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Supabase Anon Key
                </label>
                <input
                  type="password"
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                  value={form.supabaseAnonKey}
                  onChange={(e) => setForm((f) => ({ ...f, supabaseAnonKey: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          )}

          {/* Estado del Lector de Documentos */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-cyan-500 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Lector de Documentos (Órdenes y Remitos)
                {geminiConfigured ? (
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                    Activo
                  </span>
                ) : (
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30">
                    Sin configurar
                  </span>
                )}
              </div>
              {geminiConfigured ? (
                <p className="text-slate-500 dark:text-slate-400">
                  Clave configurada en <code className="tabular-nums text-emerald-500">.env</code> y lista para analizar fotos de Órdenes de Corte y Remitos.
                </p>
              ) : (
                <p className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Agregá <code className="tabular-nums">VITE_GEMINI_API_KEY</code> en el archivo <code className="tabular-nums">.env</code> y reiniciá el servidor.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={clearAllData}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Vaciar datos locales
              </button>
              {form.provider !== 'sheets' && (
                <button
                  type="button"
                  onClick={triggerManualSync}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Sincronizar
                </button>
              )}
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-emerald-500 to-cyan-500 text-white shadow-md shadow-emerald-500/20 hover:brightness-110 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Guardar configuración
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
