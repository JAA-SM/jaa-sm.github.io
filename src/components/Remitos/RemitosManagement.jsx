import React, { useState, useMemo, useRef } from 'react';
import {
  Plus,
  Trash2,
  Save,
  Search,
  Eye,
  Pencil,
  X,
  FileText,
  Package,
  Calendar,
  CheckCircle2,
  XCircle,
  Camera,
  UploadCloud,
  Sparkles,
  Loader2,
  AlertCircle,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useCatalog } from '../../hooks/useCatalog';
import { analyzeRemitoImage, hasGeminiApiKey, isPdfFile } from '../../services/geminiOcr';
import { formatDateFull, formatDecimal, parseDecimal, uid } from '../../utils/formatters';
import CatalogAutocomplete from '../Common/CatalogAutocomplete';

const emptyProductRow = () => ({
  id: uid('ri'),
  codigo: '',
  cantidad: '1',
  descripcion: '',
  contabilizar: true,
});

const todayIso = () => new Date().toISOString().slice(0, 10);

export default function RemitosManagement() {
  const { remitos, addRemito, updateRemito, deleteRemito, pushToast, isReader } = useApp();
  const { findByCode } = useCatalog();
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  // Form state (Left column)
  const [editingId, setEditingId] = useState(null);
  const [cliente, setCliente] = useState('');
  const [factura, setFactura] = useState('');
  const [fecha, setFecha] = useState(todayIso);
  const [items, setItems] = useState([emptyProductRow()]);

  // Lector de Remitos state
  const [uploadedImage, setUploadedImage] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzingStatus, setAnalyzingStatus] = useState('Procesando documento...');
  const [ocrError, setOcrError] = useState('');
  const [ocrSummary, setOcrSummary] = useState(null);

  const apiKeyPresent = hasGeminiApiKey();

  // History state (Right column)
  const [search, setSearch] = useState('');
  const [detailRemito, setDetailRemito] = useState(null);

  const handleImageSelect = (file) => {
    if (!file) return;
    setUploadedFile(file);
    setOcrError('');
    setOcrSummary(null);
    if (isPdfFile(file)) {
      setUploadedImage(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => setUploadedImage(e.target.result);
    reader.readAsDataURL(file);
  };

  const handleAnalyzeRemito = async () => {
    setOcrError('');
    setOcrSummary(null);

    if (!apiKeyPresent) {
      const msg =
        'Falta configurar VITE_GEMINI_API_KEY en el archivo .env en la raíz del proyecto para habilitar el lector automático.';
      setOcrError(msg);
      pushToast(msg, 'warning');
      return;
    }

    if (!uploadedFile) {
      const msg = 'Subí primero una foto del remito.';
      setOcrError(msg);
      pushToast(msg, 'warning');
      return;
    }

    setIsAnalyzing(true);
    setAnalyzingStatus('Procesando documento...');
    try {
      const parsed = await analyzeRemitoImage(uploadedFile, {
        onStatusChange: (statusText) => setAnalyzingStatus(statusText),
      });

      // Salir de modo edición si estaba editando otro remito
      setEditingId(null);

      if (parsed.cliente) setCliente(parsed.cliente);
      if (parsed.factura) setFactura(parsed.factura);
      if (parsed.fecha) setFecha(parsed.fecha);

      let matchedCatalogCount = 0;

      if (parsed.productos.length > 0) {
        const mappedItems = parsed.productos.map((prod) => {
          const catalogMatch = prod.codigo ? findByCode(prod.codigo) : null;
          if (catalogMatch) {
            matchedCatalogCount += 1;
          }
          return {
            id: uid('ri'),
            codigo: catalogMatch ? catalogMatch.code : prod.codigo,
            cantidad: prod.cantidad || '1',
            descripcion: catalogMatch ? catalogMatch.description : prod.descripcion,
            contabilizar: true,
          };
        });
        setItems(mappedItems);
      } else {
        setItems([emptyProductRow()]);
      }

      setOcrSummary({
        totalProducts: parsed.productos.length,
        matchedCatalogCount,
      });

      pushToast(
        `Remito leído (${parsed.productos.length} ítem(s), ${matchedCatalogCount} cruzado(s) con catálogo). Revisá los datos antes de guardar.`,
        'success'
      );
    } catch (err) {
      const msg = err?.message || 'No se pudo analizar la imagen del remito.';
      setOcrError(msg);
      pushToast(msg, 'warning');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const liveTotals = useMemo(() => {
    const validItems = items.filter((i) => i.codigo.trim() || i.descripcion.trim());
    const units = items.reduce((acc, i) => acc + parseDecimal(i.cantidad), 0);
    return { itemsCount: validItems.length || items.length, units };
  }, [items]);

  const handleRowChange = (idx, field, value) => {
    setItems((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleSelectCatalogProduct = (idx, catalogItem) => {
    setItems((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              codigo: catalogItem.code,
              descripcion: catalogItem.description,
            }
          : row
      )
    );
  };

  const resetForm = () => {
    setEditingId(null);
    setCliente('');
    setFactura('');
    setFecha(todayIso());
    setItems([emptyProductRow()]);
    setUploadedImage(null);
    setUploadedFile(null);
    setOcrError('');
    setOcrSummary(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!cliente.trim() || !factura.trim()) {
      pushToast('Completá Cliente y N° de Factura.', 'warning');
      return;
    }
    const validItems = items.filter(
      (i) => i.codigo.trim() && parseDecimal(i.cantidad) > 0
    );
    if (!validItems.length) {
      pushToast('Agregá al menos un producto con Código y Cantidad válida.', 'warning');
      return;
    }

    const payload = {
      cliente,
      factura,
      fecha,
      items: validItems.map((it) => ({
        ...it,
        descripcion: it.descripcion.trim() || it.codigo.trim().toUpperCase(),
      })),
    };

    if (editingId) {
      updateRemito(editingId, payload);
    } else {
      addRemito(payload);
    }
    resetForm();
  };

  const handleStartEdit = (remito) => {
    setEditingId(remito.id);
    setCliente(remito.cliente);
    setFactura(remito.factura);
    setFecha(remito.fecha);
    setItems(
      remito.items.map((it) => ({
        ...it,
        cantidad: String(it.cantidad),
      }))
    );
  };

  const filteredRemitos = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return remitos;
    return remitos.filter(
      (r) =>
        r.cliente.toLowerCase().includes(q) ||
        r.factura.toLowerCase().includes(q) ||
        r.items.some(
          (it) =>
            it.codigo.toLowerCase().includes(q) ||
            it.descripcion.toLowerCase().includes(q)
        )
    );
  }, [remitos, search]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* ================================================================= */}
      {/* COLUMNA IZQUIERDA — LECTOR DE REMITOS + NUEVO / EDITAR REMITO (SOLO ADMIN) */}
      {/* ================================================================= */}
      {!isReader && (
      <div className="xl:col-span-6 min-w-0 space-y-4">
        {/* Tarjeta compacta: Lector de Remitos */}
        <div
          className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm"
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: '12px', width: '100%' }}
        >
          {/* Fila superior (100% de ancho): Ícono + Título y descripción */}
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', width: '100%' }}>
            <div
              className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-500/30 text-emerald-500"
              style={{ flexShrink: 0 }}
            >
              <Camera className="w-4 h-4" />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Lector de Remitos
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                Subí una foto o PDF para completar cliente, factura, fecha y productos con cruce de catálogo.
              </p>
            </div>
          </div>

          {/* Fila inferior (debajo del texto): 3 botones */}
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Camera className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              Sacar foto
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isAnalyzing}
              style={{ whiteSpace: 'nowrap' }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-[#0B0F19] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              <UploadCloud className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
              Subir archivo
            </button>
            <button
              type="button"
              onClick={handleAnalyzeRemito}
              disabled={isAnalyzing || !uploadedFile}
              style={{ whiteSpace: 'nowrap' }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 disabled:opacity-50 shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  {analyzingStatus}
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  Leer Remito
                </>
              )}
            </button>
          </div>

          {!apiKeyPresent && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <span>
                Falta configurar{' '}
                <code className="px-1 py-0.5 rounded bg-amber-500/15 tabular-nums font-bold">
                  VITE_GEMINI_API_KEY
                </code>{' '}
                en <code className="tabular-nums font-bold">.env</code> para usar el lector automático.
              </span>
            </div>
          )}

          {ocrError && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span>{ocrError}</span>
              </div>
              {uploadedFile && apiKeyPresent && (
                <button
                  type="button"
                  onClick={handleAnalyzeRemito}
                  disabled={isAnalyzing}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-500 hover:bg-rose-600 text-white shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reintentar
                </button>
              )}
            </div>
          )}

          {uploadedFile && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3">
              <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 shrink-0 bg-slate-900 flex items-center justify-center">
                {uploadedImage ? (
                  <img src={uploadedImage} alt="Remito cargado" className="w-full h-full object-cover" />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-0.5 text-rose-400">
                    <FileText className="w-6 h-6" />
                    <span className="text-[9px] font-bold uppercase">PDF</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setUploadedImage(null);
                    setUploadedFile(null);
                    setOcrSummary(null);
                    setOcrError('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                    if (cameraInputRef.current) cameraInputRef.current.value = '';
                  }}
                  className="absolute top-1 right-1 p-0.5 rounded-full bg-slate-950/80 text-white hover:bg-rose-600 cursor-pointer"
                  title="Quitar archivo"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              <div className="text-xs min-w-0 flex-1 space-y-1">
                <div className="font-semibold text-slate-900 dark:text-white truncate">
                  {uploadedFile?.name || 'remito.jpg'}
                </div>
                {isAnalyzing ? (
                  <p className="text-cyan-600 dark:text-cyan-400 font-medium flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {analyzingStatus}
                  </p>
                ) : ocrSummary ? (
                  <p className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="tabular-nums">
                      {ocrSummary.totalProducts} producto(s) cargado(s) ({ocrSummary.matchedCatalogCount} encontrado(s) en catálogo).
                    </span>
                  </p>
                ) : (
                  <p className="text-slate-500 dark:text-slate-400">
                    Archivo listo. Tocá <strong>&ldquo;Leer Remito&rdquo;</strong> para completar el formulario.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Formulario: Nuevo / Editar Remito */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 shadow-sm"
        >
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                {editingId ? 'Editar Remito Existente' : 'Nuevo Remito'}
                {editingId && (
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30">
                    Editando
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Buscador conectado al catálogo real (<code className="tabular-nums">catalogo.json</code>).
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancelar edición
              </button>
            )}
          </div>

          <div className="p-5 space-y-5">
            {/* Paso 1: Encabezado */}
            <div className="space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Paso 1 · Datos del Comprobante
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Cliente *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Nombre del cliente"
                    value={cliente}
                    onChange={(e) => setCliente(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    N° de Factura *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. B 122-35251"
                    value={factura}
                    onChange={(e) => setFactura(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm tabular-nums bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Fecha *
                  </label>
                  <input
                    type="date"
                    required
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm tabular-nums bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            {/* Paso 2: Carga dinámica de productos con CatalogAutocomplete optimizado */}
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                  Paso 2 · Productos del Remito
                </div>
                <button
                  type="button"
                  onClick={() => setItems((prev) => [...prev, emptyProductRow()])}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar producto
                </button>
              </div>

              <div className="space-y-2.5">
                {items.map((row, idx) => (
                  <div
                    key={row.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-5">
                        <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
                          Código (busca por cód. o desc.)
                        </label>
                        <CatalogAutocomplete
                          value={row.codigo}
                          onChange={(val) => handleRowChange(idx, 'codigo', val)}
                          onSelectItem={(item) => handleSelectCatalogProduct(idx, item)}
                          showCodePrimary={true}
                          placeholder="Ej. 115.70 o tirador..."
                          inputClassName="w-full px-2.5 py-2 rounded-lg text-xs tabular-nums bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div className="col-span-3">
                        <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
                          Cantidad
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="1"
                          value={row.cantidad}
                          onChange={(e) => handleRowChange(idx, 'cantidad', e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg text-xs tabular-nums text-right bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div className="col-span-4 flex items-end justify-between gap-2 pb-1">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={row.contabilizar}
                            onChange={(e) =>
                              handleRowChange(idx, 'contabilizar', e.target.checked)
                            }
                            className="w-4 h-4 accent-emerald-500 rounded"
                          />
                          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            Contabilizar
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setItems((prev) =>
                              prev.length > 1
                                ? prev.filter((_, i) => i !== idx)
                                : [emptyProductRow()]
                            )
                          }
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          title="Eliminar fila"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div>
                      <CatalogAutocomplete
                        value={row.descripcion}
                        onChange={(val) => handleRowChange(idx, 'descripcion', val)}
                        onSelectItem={(item) => handleSelectCatalogProduct(idx, item)}
                        showCodePrimary={false}
                        placeholder="Descripción del producto (también busca en catálogo)..."
                        inputClassName="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Live counter + Save button */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {liveTotals.itemsCount} ítems
                </span>
                <span className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatDecimal(liveTotals.units)} unidades
                </span>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 shadow-lg shadow-emerald-500/20 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {editingId ? 'Actualizar remito' : 'Guardar remito'}
              </button>
            </div>
          </div>
        </form>
      </div>
      )}

      {/* ================================================================= */}
      {/* COLUMNA DERECHA — HISTORIAL DE REMITOS */}
      {/* ================================================================= */}
      <div
        className={`${
          isReader ? 'xl:col-span-12' : 'xl:col-span-6'
        } rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden`}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Historial de Remitos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {filteredRemitos.length} remito(s) registrado(s)
              </p>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por cliente, N° de factura o código de producto..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[640px] overflow-y-auto">
          {filteredRemitos.map((remito) => {
            const totalQty = remito.items.reduce(
              (acc, it) => acc + parseDecimal(it.cantidad),
              0
            );
            const isBeingEdited = editingId === remito.id;
            return (
              <div
                key={remito.id}
                className={`p-4 transition-colors ${
                  isBeingEdited
                    ? 'bg-amber-500/10'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                        <Calendar className="w-3 h-3" />
                        {formatDateFull(remito.fecha)}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[11px] tabular-nums font-bold bg-slate-100 dark:bg-[#0B0F19] text-emerald-600 dark:text-emerald-400 border border-slate-200 dark:border-slate-700">
                        {remito.factura}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {remito.cliente}
                    </h3>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25 tabular-nums">
                        <Package className="w-3 h-3" />
                        {remito.items.length} ítems · {formatDecimal(totalQty)} unid.
                      </span>
                      {remito.items.some((i) => !i.contabilizar) && (
                        <span className="text-[10px] text-amber-500 font-medium">
                          (Incluye ítems no contabilizados)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setDetailRemito(remito)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-300 hover:text-cyan-500 hover:bg-cyan-500/10 transition-colors cursor-pointer"
                      title="Ver detalle"
                    >
                      <Eye className="w-4 h-4" />
                      {isReader && <span>Ver detalle</span>}
                    </button>
                    {!isReader && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(remito)}
                          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-emerald-500 hover:bg-emerald-500/10 transition-colors cursor-pointer"
                          title="Editar remito"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingId === remito.id) resetForm();
                            deleteRemito(remito.id);
                          }}
                          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          title="Eliminar remito"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {filteredRemitos.length === 0 && (
            <div className="p-12 text-center space-y-2">
              <FileText className="w-8 h-8 text-slate-400/60 mx-auto" />
              <div className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                {remitos.length === 0
                  ? 'No hay registros cargados todavía'
                  : 'No se encontraron remitos con ese criterio de búsqueda'}
              </div>
              {remitos.length === 0 && (
                <p className="text-xs text-slate-400">
                  Cargá tu primer remito manualmente o usando el Lector de Remitos.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal de Detalle de Remito */}
      {detailRemito && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#161E2E] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {detailRemito.cliente}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Factura: {detailRemito.factura} · Fecha: {formatDateFull(detailRemito.fecha)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setDetailRemito(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 max-h-[65vh] overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Código</th>
                    <th className="py-2 pr-3">Descripción</th>
                    <th className="py-2 pr-3 text-right">Cantidad</th>
                    <th className="py-2 text-center">Contabiliza</th>
                  </tr>
                </thead>
                <tbody>
                  {detailRemito.items.map((it) => (
                    <tr
                      key={it.id}
                      className="border-b border-slate-200/60 dark:border-slate-800/60"
                    >
                      <td className="py-2.5 pr-3 tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                        {it.codigo}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-200">
                        {it.descripcion}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums font-bold text-slate-900 dark:text-white">
                        {formatDecimal(it.cantidad)}
                      </td>
                      <td className="py-2.5 text-center">
                        {it.contabilizar ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 inline" />
                        ) : (
                          <XCircle className="w-4 h-4 text-slate-400 inline" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
