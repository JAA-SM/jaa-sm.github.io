import React, { useState, useRef } from 'react';
import {
  Camera,
  Sparkles,
  Plus,
  Trash2,
  Send,
  Layers,
  Scissors,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  UploadCloud,
  X,
  Loader2,
  RotateCcw,
  FileText,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUCURSALES, resolveSucursalCode } from '../../data/mockData';
import { analyzeOrderImageWithGemini, hasGeminiApiKey, isPdfFile } from '../../services/geminiOcr';
import { parseDecimal, formatDecimal } from '../../utils/formatters';
import CatalogAutocomplete from '../Common/CatalogAutocomplete';

const emptyPlaca = () => ({ cant: '1', material: '', desp: '0', ml: '-' });
const emptyCanto = () => ({ cant: '', material: '' });
const todayIso = () => new Date().toISOString().slice(0, 10);

export default function OrderEntryForm({ onOrderCreated }) {
  const { addProductionOrder, pushToast } = useApp();
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const [cliente, setCliente] = useState('');
  const [ingreso, setIngreso] = useState(todayIso);
  const [numero, setNumero] = useState('');
  const [factura, setFactura] = useState('');
  const [vendedor, setVendedor] = useState('JCR');
  const [customSucursal, setCustomSucursal] = useState('');
  const [destino, setDestino] = useState('selco'); // 'selco' | 'vertical'
  const [placas, setPlacas] = useState([emptyPlaca()]);
  const [cantos, setCantos] = useState([emptyCanto()]);
  const [etiquetado, setEtiquetado] = useState(false);
  const [embalado, setEmbalado] = useState(false);
  const [incompleto, setIncompleto] = useState(false);
  const [observaciones, setObservaciones] = useState('');

  // Lector de Carátulas state
  const [uploadedImage, setUploadedImage] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzingStatus, setAnalyzingStatus] = useState('Procesando documento...');
  const [ocrError, setOcrError] = useState('');
  const [ocrDetectedInfo, setOcrDetectedInfo] = useState(null);

  const geminiKeyPresent = hasGeminiApiKey();

  const handleImageSelect = (file) => {
    if (!file) return;
    setUploadedFile(file);
    setOcrError('');
    setOcrDetectedInfo(null);
    if (isPdfFile(file)) {
      setUploadedImage(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => setUploadedImage(e.target.result);
    reader.readAsDataURL(file);
  };

  const handleAnalyzeOrder = async () => {
    setOcrError('');
    setOcrDetectedInfo(null);

    if (!geminiKeyPresent) {
      const msg =
        'Falta configurar VITE_GEMINI_API_KEY en el archivo .env (en la raíz del proyecto) para habilitar el lector automático.';
      setOcrError(msg);
      pushToast(msg, 'warning');
      return;
    }

    if (!uploadedFile) {
      const msg = 'Subí primero una foto o imagen de la Orden de corte.';
      setOcrError(msg);
      pushToast(msg, 'warning');
      return;
    }

    setIsAnalyzing(true);
    setAnalyzingStatus('Procesando documento...');
    try {
      const parsed = await analyzeOrderImageWithGemini(uploadedFile, {
        onStatusChange: (statusText) => setAnalyzingStatus(statusText),
      });

      if (parsed.cliente) setCliente(parsed.cliente);
      if (parsed.fechaIso) setIngreso(parsed.fechaIso);
      if (parsed.nro_orden) setNumero(parsed.nro_orden);
      if (parsed.factura) setFactura(parsed.factura);

      // Mapear sucursal detectada
      if (parsed.sucursal) {
        const matchedCode = resolveSucursalCode(parsed.sucursal);
        if (matchedCode) {
          setVendedor(matchedCode);
          setCustomSucursal('');
        } else {
          setCustomSucursal(parsed.sucursal);
        }
      }

      if (parsed.placas.length > 0) {
        setPlacas(
          parsed.placas.map((p) => ({
            cant: p.cantidad || '1',
            material: p.material || '',
            desp: '0',
            ml: '-',
          }))
        );
      }

      if (parsed.cantos.length > 0) {
        setCantos(
          parsed.cantos.map((c) => ({
            cant: c.cantidad || '',
            material: c.material || '',
          }))
        );
      } else {
        setCantos([emptyCanto()]);
      }

      setEtiquetado(Boolean(parsed.etiquetado));
      setEmbalado(Boolean(parsed.embalado));
      setObservaciones(parsed.observaciones || '');

      setOcrDetectedInfo({
        fechaRaw: parsed.fecha,
        sucursalRaw: parsed.sucursal,
        placasCount: parsed.placas.length,
        cantosCount: parsed.cantos.length,
      });

      pushToast(
        'Orden leída correctamente. Revisá y editá los campos antes de guardar.',
        'success'
      );
    } catch (err) {
      const msg = err?.message || 'No se pudo analizar la imagen de la orden.';
      setOcrError(msg);
      pushToast(msg, 'warning');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const updatePlaca = (idx, field, value) => {
    setPlacas((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const updateCanto = (idx, field, value) => {
    setCantos((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const totalPlacas = placas.reduce((acc, p) => acc + parseDecimal(p.cant), 0);
  const totalDesp = placas.reduce((acc, p) => acc + parseDecimal(p.desp), 0);
  const totalCantosMts = cantos.reduce((acc, c) => acc + parseDecimal(c.cant), 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!cliente.trim() || !numero.trim()) {
      pushToast('Completá al menos Cliente y N° de Orden/Pedido.', 'warning');
      return;
    }

    const validPlacas = placas.filter((p) => p.material.trim() && parseDecimal(p.cant) > 0);
    const validCantos = cantos.filter((c) => c.material.trim() && parseDecimal(c.cant) > 0);

    if (!validPlacas.length && !validCantos.length) {
      pushToast('Cargá al menos una Placa o un Canto/Filo con cantidad mayor a 0.', 'warning');
      return;
    }

    addProductionOrder({
      cliente,
      ingreso,
      numero,
      factura,
      vendedor: customSucursal.trim() || vendedor,
      destino,
      placas: validPlacas,
      cantos: validCantos,
      etiquetado,
      embalado,
      incompleto,
      observaciones,
    });

    // Reset form
    setCliente('');
    setIngreso(todayIso());
    setNumero('');
    setFactura('');
    setCustomSucursal('');
    setPlacas([emptyPlaca()]);
    setCantos([emptyCanto()]);
    setEtiquetado(false);
    setEmbalado(false);
    setIncompleto(false);
    setObservaciones('');
    setUploadedImage(null);
    setUploadedFile(null);
    setOcrDetectedInfo(null);
    setOcrError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';

    if (onOrderCreated) onOrderCreated(destino);
  };

  return (
    <div className="space-y-6">
      {/* Lector de Carátulas — Orden de Corte */}
      <div
        className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-5 shadow-sm"
        style={{ display: 'flex', flexDirection: 'column', gap: '14px', alignItems: 'stretch' }}
      >
        {/* Hijo 1 (arriba): Ícono + Título y descripción a lo ancho */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%' }}>
          <div
            className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-500/30 text-emerald-500"
            style={{ flexShrink: 0 }}
          >
            <Camera className="w-5 h-5" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Lector de Carátulas — Orden de Corte
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              Subí la foto o PDF de la Orden de corte impresa para extraer automáticamente cliente, factura, placas, cantos y observaciones.
            </p>
          </div>
        </div>

        {/* Hijo 2 (abajo): Botones de acción en fila independiente */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', width: '100%' }}>
          {/* Cámara trasera directa en celulares */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleImageSelect(e.target.files?.[0])}
          />
          {/* Selector general de archivos (galería, WhatsApp, PDFs) */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf,.pdf"
            className="hidden"
            onChange={(e) => handleImageSelect(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={isAnalyzing}
            style={{ whiteSpace: 'nowrap' }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Camera className="w-4 h-4 text-emerald-500 shrink-0" />
            Sacar foto
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isAnalyzing}
            style={{ whiteSpace: 'nowrap' }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-[#0B0F19] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <UploadCloud className="w-4 h-4 text-cyan-500 shrink-0" />
            Subir archivo
          </button>
          <button
            type="button"
            onClick={handleAnalyzeOrder}
            disabled={isAnalyzing || !uploadedFile}
            style={{ whiteSpace: 'nowrap' }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 disabled:opacity-50 shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                {analyzingStatus}
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 shrink-0" />
                Leer Orden
              </>
            )}
          </button>
        </div>

        {/* Aviso claro si falta la clave en .env */}
        {!geminiKeyPresent && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <strong>Falta configurar la clave del lector automático:</strong> agregá{' '}
              <code className="px-1.5 py-0.5 rounded bg-amber-500/15 tabular-nums font-bold">
                VITE_GEMINI_API_KEY=tu_api_key
              </code>{' '}
              en el archivo <code className="tabular-nums font-bold">.env</code> en la raíz del proyecto y reiniciá el servidor.
            </div>
          </div>
        )}

        {/* Error de análisis con botón directo Reintentar */}
        {ocrError && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <span>{ocrError}</span>
            </div>
            {uploadedFile && geminiKeyPresent && (
              <button
                type="button"
                onClick={handleAnalyzeOrder}
                disabled={isAnalyzing}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-500 hover:bg-rose-600 text-white shrink-0 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reintentar
              </button>
            )}
          </div>
        )}

        {/* Preview (Imagen o PDF) + Resultado extraído */}
        {uploadedFile && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="relative w-28 h-28 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 shrink-0 bg-slate-900 flex items-center justify-center">
              {uploadedImage ? (
                <img src={uploadedImage} alt="Orden cargada" className="w-full h-full object-cover" />
              ) : (
                <div className="flex flex-col items-center justify-center gap-1 text-rose-400 p-2 text-center">
                  <FileText className="w-8 h-8" />
                  <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/30">
                    PDF
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setUploadedImage(null);
                  setUploadedFile(null);
                  setOcrDetectedInfo(null);
                  setOcrError('');
                  if (fileInputRef.current) fileInputRef.current.value = '';
                  if (cameraInputRef.current) cameraInputRef.current.value = '';
                }}
                className="absolute top-1 right-1 p-1 rounded-full bg-slate-950/80 text-white hover:bg-rose-600 cursor-pointer"
                title="Quitar archivo"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 flex-1">
              <div className="font-semibold text-slate-900 dark:text-white">
                {uploadedFile?.name || 'Orden_de_corte.jpg'}
              </div>
              {isAnalyzing ? (
                <p className="text-cyan-600 dark:text-cyan-400 font-medium flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {analyzingStatus}
                </p>
              ) : ocrDetectedInfo ? (
                <div className="space-y-1">
                  <p className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Datos volcados al formulario ({ocrDetectedInfo.placasCount} placas · {ocrDetectedInfo.cantosCount} cantos).
                  </p>
                  {ocrDetectedInfo.sucursalRaw && (
                    <p className="text-slate-500 dark:text-slate-400">
                      Sucursal detectada en cabecera:{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {ocrDetectedInfo.sucursalRaw}
                      </strong>
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-slate-500 dark:text-slate-400">
                  Archivo listo. Hacé clic en <strong>&ldquo;Leer Orden&rdquo;</strong> para autocompletar el formulario y luego revisá los datos antes de guardar.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Formulario principal de Carga Manual / Revisión */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Encabezado + Destino de Corte */}
        <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                1. Encabezado de Orden de Corte
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Los datos del encabezado vinculan automáticamente placas y cantos sin duplicar registros.
              </p>
            </div>

            {/* Destino de corte */}
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDestino('selco')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  destino === 'selco'
                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Selco SK2
              </button>
              <button
                type="button"
                onClick={() => setDestino('vertical')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  destino === 'vertical'
                    ? 'bg-cyan-500 text-white shadow-md shadow-cyan-500/25'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                Cortadora Vertical
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Cliente / Tel *
              </label>
              <input
                type="text"
                required
                placeholder="Nombre del cliente y teléfono"
                value={cliente}
                onChange={(e) => setCliente(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Fecha de Ingreso *
              </label>
              <input
                type="date"
                required
                value={ingreso}
                onChange={(e) => setIngreso(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                N° de Orden / Pedido *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. 195, 209, 55C"
                value={numero}
                onChange={(e) => setNumero(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm tabular-nums bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                N° de Factura
              </label>
              <input
                type="text"
                placeholder="Ej. B 122-30285"
                value={factura}
                onChange={(e) => setFactura(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm tabular-nums bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Sucursal / Vendedor selector */}
          <div className="pt-1 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Sucursal / Vendedor *
              </label>
              <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
                <AlertCircle className="w-3.5 h-3.5" />
                Usar sucursal superior (nunca columna &ldquo;RESERVADAS/SUCURSAL&rdquo;)
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {SUCURSALES.map((suc) => {
                const selected = !customSucursal && vendedor === suc.code;
                return (
                  <button
                    key={suc.code}
                    type="button"
                    onClick={() => {
                      setVendedor(suc.code);
                      setCustomSucursal('');
                    }}
                    className={`px-3 py-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                      selected
                        ? 'bg-emerald-500/15 border-emerald-500 ring-1 ring-emerald-500/40'
                        : 'bg-slate-50 dark:bg-[#0B0F19] border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: suc.color }}
                      />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {suc.code}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {suc.name.split('—')[1]?.trim()}
                    </div>
                  </button>
                );
              })}
            </div>
            {customSucursal && (
              <div className="flex items-center gap-2 pt-1 text-xs">
                <span className="text-amber-500 font-semibold">
                  Sucursal personalizada detectada:
                </span>
                <input
                  type="text"
                  value={customSucursal}
                  onChange={(e) => setCustomSucursal(e.target.value)}
                  className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-[#0B0F19] border border-amber-500/40 text-xs font-bold text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setCustomSucursal('')}
                  className="text-slate-400 hover:text-white underline cursor-pointer"
                >
                  Usar código estándar
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Sección Placas (conectada a public/catalogo.json) */}
        <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                2. Placas para Corte
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  Destino: {destino === 'selco' ? 'Selco SK2' : 'Cortadora Vertical'}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Admite decimales (<code className="tabular-nums">0,5</code>, <code className="tabular-nums">1,5</code>, <code className="tabular-nums">0,25</code>). Buscador conectado al catálogo real (<code className="tabular-nums">catalogo.json</code>).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPlacas((prev) => [...prev, emptyPlaca()])}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Agregar placa
            </button>
          </div>

          <div className="space-y-2.5">
            <div className="hidden md:grid grid-cols-12 gap-3 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <div className="col-span-2">Cantidad (Hojas)</div>
              <div className="col-span-5">Material (Buscar en catálogo)</div>
              <div className="col-span-2">Desp (Cortes)</div>
              <div className="col-span-2">ML (Ej. 17+31)</div>
              <div className="col-span-1 text-right">Acción</div>
            </div>

            {placas.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3 md:p-2 rounded-xl bg-slate-50 dark:bg-[#0B0F19]/80 border border-slate-200 dark:border-slate-800 items-center"
              >
                <div className="md:col-span-2">
                  <label className="md:hidden block text-[11px] font-semibold text-slate-400 mb-1">
                    Cantidad
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="1,5"
                    value={row.cant}
                    onChange={(e) => updatePlaca(idx, 'cant', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-sm tabular-nums bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="md:col-span-5">
                  <label className="md:hidden block text-[11px] font-semibold text-slate-400 mb-1">
                    Material
                  </label>
                  <CatalogAutocomplete
                    value={row.material}
                    onChange={(val) => updatePlaca(idx, 'material', val)}
                    onSelectItem={(item) => updatePlaca(idx, 'material', item.description)}
                    showCodePrimary={false}
                    placeholder="Buscar placa por código o descripción..."
                    inputClassName="w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="md:hidden block text-[11px] font-semibold text-slate-400 mb-1">
                    Desp
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    disabled={destino !== 'selco'}
                    placeholder="0"
                    value={row.desp}
                    onChange={(e) => updatePlaca(idx, 'desp', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-sm tabular-nums bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white disabled:opacity-40 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="md:hidden block text-[11px] font-semibold text-slate-400 mb-1">
                    ML
                  </label>
                  <input
                    type="text"
                    placeholder="144 / 17+31 / -"
                    value={row.ml}
                    onChange={(e) => updatePlaca(idx, 'ml', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-sm tabular-nums bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="md:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setPlacas((prev) =>
                        prev.length > 1 ? prev.filter((_, i) => i !== idx) : [emptyPlaca()]
                      )
                    }
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    title="Eliminar fila"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sección Pegado de Cantos / Filos (conectada a public/catalogo.json) */}
        <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                3. Pegado de Cantos / Filos
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
                  Envío automático → Jade 240
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Opcional si el pedido solo requiere corte. Buscador conectado al catálogo real.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCantos((prev) => [...prev, emptyCanto()])}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Agregar canto
            </button>
          </div>

          <div className="space-y-2.5">
            {cantos.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3 md:p-2 rounded-xl bg-slate-50 dark:bg-[#0B0F19]/80 border border-slate-200 dark:border-slate-800 items-center"
              >
                <div className="md:col-span-3">
                  <label className="md:hidden block text-[11px] font-semibold text-slate-400 mb-1">
                    Cantidad (Metros lineales)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Metros lineales"
                    value={row.cant}
                    onChange={(e) => updateCanto(idx, 'cant', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-sm tabular-nums bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div className="md:col-span-8">
                  <label className="md:hidden block text-[11px] font-semibold text-slate-400 mb-1">
                    Material de canto
                  </label>
                  <CatalogAutocomplete
                    value={row.material}
                    onChange={(val) => updateCanto(idx, 'material', val)}
                    onSelectItem={(item) => updateCanto(idx, 'material', item.description)}
                    showCodePrimary={false}
                    placeholder="Buscar canto por código o descripción..."
                    inputClassName="w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div className="md:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setCantos((prev) =>
                        prev.length > 1 ? prev.filter((_, i) => i !== idx) : [emptyCanto()]
                      )
                    }
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    title="Eliminar canto"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Extras, Observaciones y Envío */}
        <div className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Extras de Terminación y Estado
              </div>
              <div className="flex flex-wrap gap-3">
                <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={etiquetado}
                    onChange={(e) => setEtiquetado(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500 rounded"
                  />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Etiquetado ({etiquetado ? 'Sí' : 'No'})
                  </span>
                </label>

                <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={embalado}
                    onChange={(e) => setEmbalado(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500 rounded"
                  />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Embalado ({embalado ? 'Sí' : 'No'})
                  </span>
                </label>

                {destino === 'selco' && (
                  <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={incompleto}
                      onChange={(e) => setIncompleto(e.target.checked)}
                      className="w-4 h-4 accent-amber-500 rounded"
                    />
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                      Marcar INCOMPLETO
                    </span>
                  </label>
                )}
              </div>
            </div>

            <div className="lg:col-span-7">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Observaciones de Producción
              </label>
              <textarea
                rows={2}
                placeholder="Notas de corte, veta, embalaje o entrega..."
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 resize-none"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Placas: {formatDecimal(totalPlacas)} hojas
              </span>
              {destino === 'selco' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                  Desp: {formatDecimal(totalDesp)}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-semibold">
                Cantos (Jade): {formatDecimal(totalCantosMts)} mts
              </span>
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 shadow-lg shadow-emerald-500/25 transition-all cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Guardar y Distribuir Orden
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
