import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { buildEmptyAppState } from '../data/mockData';
import {
  loadAllData,
  saveLocalSnapshot,
  syncStateSnapshot,
  clearLocalCache,
  getSyncConfig,
  saveSyncConfig,
} from '../services/sheetsApi';
import { parseDecimal, uid, formatIsoToDayLabel } from '../utils/formatters';

const AppContext = createContext(null);

const AUTH_STORAGE_KEY = 'amiano_auth_session_v1';

// Credenciales configurables desde .env (fallback únicamente para desarrollo local)
const CONFIGURED_USER = (import.meta.env.VITE_APP_USER || 'admin').trim();
const CONFIGURED_PASS = (import.meta.env.VITE_APP_PASS || 'amiano2026').trim();

function readPersistedSession() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.authenticated && parsed.username) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function buildDayLabelFromIso(isoDate) {
  try {
    const [y, m, d] = String(isoDate || new Date().toISOString().slice(0, 10)).split('-');
    const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return `${days[dateObj.getDay()]} ${String(d).padStart(2, '0')}/${months[Number(m) - 1]} ${String(y).slice(2)}`;
  } catch {
    return 'Jornada actual';
  }
}

export function AppProvider({ children }) {
  // Theme & Navigation UI state
  const [theme, setTheme] = useState(() => localStorage.getItem('amiano_theme') || 'dark');
  const [activeModule, setActiveModule] = useState('produccion');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Strict Authentication State (persisted in localStorage, required before any view)
  const [session, setSession] = useState(() => readPersistedSession());
  const isAuthenticated = Boolean(session?.authenticated);

  const user = useMemo(() => {
    const username = session?.username || CONFIGURED_USER;
    const initials = username
      .split(/[\s._-]+/)
      .filter(Boolean)
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
    return {
      name: username,
      role: 'Operador Autorizado',
      initials: initials || 'MA',
    };
  }, [session]);

  const login = useCallback((usernameInput, passwordInput) => {
    const u = String(usernameInput || '').trim();
    const p = String(passwordInput || '').trim();

    if (u.toLowerCase() === CONFIGURED_USER.toLowerCase() && p === CONFIGURED_PASS) {
      const nextSession = {
        authenticated: true,
        username: u,
        loggedInAt: new Date().toISOString(),
      };
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextSession));
      setSession(nextSession);
      return { ok: true };
    }

    return {
      ok: false,
      error: 'Usuario o contraseña incorrectos. Verificá tus credenciales.',
    };
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setSession(null);
    setMobileMenuOpen(false);
  }, []);

  // Sync & Notifications
  const [syncConfig, setSyncConfig] = useState(() => getSyncConfig());
  const [syncStatus, setSyncStatus] = useState({
    state: 'idle',
    provider: getSyncConfig().provider,
    lastSyncedAt: null,
  });
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Domain State — Starts 100% CLEAN (zero mock data)
  const [data, setData] = useState(buildEmptyAppState);
  const hydratedRef = useRef(false);
  const syncTimerRef = useRef(null);
  const hasPendingPushRef = useRef(false);

  const pushToast = useCallback((message, type = 'success') => {
    const id = uid('toast');
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Apply dark/light theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('amiano_theme', theme);
  }, [theme]);

  // Hydrate persisted real data only when authenticated
  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    loadAllData().then(({ data: loaded, source }) => {
      if (!active) return;
      if (loaded && Array.isArray(loaded.selcoOrders) && Array.isArray(loaded.inventory)) {
        setData((prev) => ({ ...prev, ...loaded }));
      }
      hydratedRef.current = true;
      setSyncStatus({
        state: 'synced',
        provider: source === 'empty' ? getSyncConfig().provider : source,
        lastSyncedAt: new Date().toISOString(),
      });
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  // Persist helper whenever domain data mutates (local inmediato + envío con debounce 700ms a la nube)
  const commitData = useCallback(
    (updater, meta = { entity: 'all', action: 'update' }) => {
      setData((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (hydratedRef.current) {
          saveLocalSnapshot(next);
          const cfg = getSyncConfig();

          if (cfg.provider === 'local') {
            setSyncStatus({
              state: 'synced',
              provider: 'local',
              lastSyncedAt: new Date().toISOString(),
            });
          } else {
            hasPendingPushRef.current = true;
            setSyncStatus((s) => ({ ...s, state: 'syncing', provider: cfg.provider }));

            if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
            syncTimerRef.current = setTimeout(() => {
              syncStateSnapshot(next, meta).then((res) => {
                hasPendingPushRef.current = false;
                setSyncStatus({
                  state: res.ok ? 'synced' : 'error',
                  provider: res.provider,
                  lastSyncedAt: res.syncedAt || new Date().toISOString(),
                });
              });
            }, 700);
          }
        }
        return next;
      });
    },
    []
  );

  // Recargar datos desde Google Sheets / Supabase (multi-dispositivo)
  const pullFromCloud = useCallback(
    async ({ silent = false, overrideConfig = null } = {}) => {
      const cfg = overrideConfig || getSyncConfig();
      if (cfg.provider === 'local') {
        if (!silent) pushToast('Modo local activo. Configurá Google Sheets para sincronizar en la nube.', 'info');
        return false;
      }
      if (hasPendingPushRef.current) return false;

      setSyncStatus((s) => ({ ...s, state: 'syncing', provider: cfg.provider }));
      const { data: loaded, source } = await loadAllData(cfg);
      if (loaded && Array.isArray(loaded.selcoOrders) && Array.isArray(loaded.inventory)) {
        setData((prev) => ({ ...prev, ...loaded }));
        setSyncStatus({
          state: source === cfg.provider ? 'synced' : 'error',
          provider: source === 'empty' ? cfg.provider : source,
          lastSyncedAt: new Date().toISOString(),
        });
        if (!silent) {
          if (source === cfg.provider) {
            pushToast(`Datos actualizados desde ${cfg.provider === 'sheets' ? 'Google Sheets' : 'Supabase'}.`, 'success');
          } else {
            pushToast('No se pudo leer desde la nube; se muestran los datos locales.', 'warning');
          }
        }
        return source === cfg.provider;
      }
      setSyncStatus((s) => ({ ...s, state: 'synced', provider: cfg.provider }));
      return false;
    },
    [pushToast]
  );

  // Auto-actualizar al volver a la pestaña del navegador cuando Google Sheets está activo
  useEffect(() => {
    if (!isAuthenticated) return;
    const handleFocus = () => {
      const cfg = getSyncConfig();
      if (cfg.provider === 'sheets' && cfg.sheetsWebhookUrl && !hasPendingPushRef.current) {
        pullFromCloud({ silent: true });
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [isAuthenticated, pullFromCloud]);

  // =========================================================================
  // MÓDULO 1: PRODUCCIÓN — Acciones y Regla de Distribución Automática
  // =========================================================================
  const addProductionOrder = useCallback(
    (payload) => {
      const orderGroupId = uid('ord');
      const validPlacas = (payload.placas || []).filter(
        (p) => p.material?.trim() && parseDecimal(p.cant) > 0
      );
      const validCantos = (payload.cantos || []).filter(
        (c) => c.material?.trim() && parseDecimal(c.cant) > 0
      );

      const cleanObs = payload.observaciones?.trim() || '';

      const newSelcoRows = [];
      const newVerticalRows = [];
      const newJadeRows = [];

      validPlacas.forEach((placa) => {
        const cantNum = parseDecimal(placa.cant);
        const despNum = parseDecimal(placa.desp);
        if (payload.destino === 'selco') {
          newSelcoRows.push({
            id: uid('sel'),
            orderGroupId,
            ml: placa.ml?.trim() || '-',
            ingreso: payload.ingreso,
            vendedor: payload.vendedor,
            cliente: payload.cliente.trim(),
            numero: payload.numero.trim(),
            factura: payload.factura.trim() || '-',
            cant: cantNum,
            material: placa.material.trim().toUpperCase(),
            desp: despNum,
            ok: false,
            sucursalReserva: payload.incompleto ? 'Incompleto' : 'Pendiente',
            incompleto: Boolean(payload.incompleto),
            programadoDia: null,
            programadoFechaIso: null,
            estado: false,
            operario: '',
            ayudante: '',
            etiquetado: Boolean(payload.etiquetado),
            embalado: Boolean(payload.embalado),
            observaciones: cleanObs,
          });
        } else {
          newVerticalRows.push({
            id: uid('ver'),
            orderGroupId,
            ingreso: payload.ingreso,
            programadoDia: null,
            programadoFechaIso: null,
            cliente: payload.cliente.trim(),
            vendedor: payload.vendedor,
            numero: payload.numero.trim(),
            factura: payload.factura.trim() || '-',
            cant: cantNum,
            material: placa.material.trim().toUpperCase(),
            ctrl: false,
            estado: false,
            operario: '',
            ayudante: '',
            etiquetado: Boolean(payload.etiquetado),
            embalado: Boolean(payload.embalado),
            observaciones: cleanObs,
          });
        }
      });

      validCantos.forEach((canto) => {
        newJadeRows.push({
          id: uid('jad'),
          orderGroupId,
          ingreso: payload.ingreso,
          programadoDia: null,
          programadoFechaIso: null,
          vendedor: payload.vendedor,
          cliente: payload.cliente.trim(),
          numero: payload.numero.trim(),
          factura: payload.factura.trim() || '-',
          cant: parseDecimal(canto.cant),
          material: canto.material.trim().toUpperCase(),
          estado: false,
          operario: '',
          ayudante: '',
          observaciones: cleanObs,
        });
      });

      commitData(
        (prev) => ({
          ...prev,
          selcoOrders: [...newSelcoRows, ...prev.selcoOrders],
          verticalOrders: [...newVerticalRows, ...prev.verticalOrders],
          jadeOrders: [...newJadeRows, ...prev.jadeOrders],
        }),
        { entity: 'produccion', action: 'create_order', orderNumber: payload.numero }
      );

      const summaryParts = [];
      if (newSelcoRows.length) summaryParts.push(`${newSelcoRows.length} placa(s) → Selco SK2`);
      if (newVerticalRows.length) summaryParts.push(`${newVerticalRows.length} placa(s) → Vertical`);
      if (newJadeRows.length) summaryParts.push(`${newJadeRows.length} canto(s) → Jade 240`);

      pushToast(`Orden #${payload.numero} distribuida: ${summaryParts.join(' · ')}`, 'success');
      return { newSelcoRows, newVerticalRows, newJadeRows };
    },
    [commitData, data.productionDays, pushToast]
  );

  const updateSelcoOrder = useCallback(
    (id, patch) => {
      commitData(
        (prev) => ({
          ...prev,
          selcoOrders: prev.selcoOrders.map((row) => {
            if (row.id !== id) return row;
            const updated = { ...row, ...patch };
            // Sincronización bidireccional exacta entre OK (Pendientes/Agenda) y Estado (Seguimiento)
            if ('estado' in patch && !('ok' in patch)) {
              updated.ok = Boolean(patch.estado);
            }
            if ('ok' in patch && !('estado' in patch)) {
              updated.estado = Boolean(patch.ok);
            }
            return updated;
          }),
        }),
        { entity: 'selco', action: 'update', id }
      );
    },
    [commitData]
  );

  const deleteSelcoOrder = useCallback(
    (id) => {
      commitData(
        (prev) => ({
          ...prev,
          selcoOrders: prev.selcoOrders.filter((r) => r.id !== id),
        }),
        { entity: 'selco', action: 'delete', id }
      );
      pushToast('Registro eliminado de Selco SK2.', 'info');
    },
    [commitData, pushToast]
  );

  const assignSelcoToDay = useCallback(
    (ids, dayLabel, isoDate = null) => {
      const idSet = new Set(ids);
      commitData(
        (prev) => {
          const nextDays =
            dayLabel && !prev.productionDays.includes(dayLabel)
              ? [...prev.productionDays, dayLabel]
              : prev.productionDays;

          // Identificar grupos de orden afectados para propagar la fecha de programación a Jade 240
          const affectedGroupIds = new Set();
          const affectedOrderKeys = new Set();

          const nextSelco = prev.selcoOrders.map((row) => {
            if (!idSet.has(row.id)) return row;
            if (row.orderGroupId) affectedGroupIds.add(row.orderGroupId);
            if (row.numero) affectedOrderKeys.add(`${row.numero}::${row.cliente}`);
            return {
              ...row,
              programadoDia: dayLabel || null,
              programadoFechaIso: dayLabel ? isoDate || row.programadoFechaIso || null : null,
              sucursalReserva: dayLabel
                ? 'Programado'
                : row.incompleto
                ? 'Incompleto'
                : 'Pendiente',
            };
          });

          const nextJade = prev.jadeOrders.map((jRow) => {
            const matches =
              (jRow.orderGroupId && affectedGroupIds.has(jRow.orderGroupId)) ||
              (jRow.numero && affectedOrderKeys.has(`${jRow.numero}::${jRow.cliente}`));
            if (!matches) return jRow;
            return {
              ...jRow,
              programadoDia: dayLabel || null,
              programadoFechaIso: dayLabel ? isoDate || jRow.programadoFechaIso || null : null,
            };
          });

          return {
            ...prev,
            productionDays: nextDays,
            selcoOrders: nextSelco,
            jadeOrders: nextJade,
          };
        },
        { entity: 'selco', action: 'schedule', dayLabel }
      );
      pushToast(
        dayLabel
          ? `${ids.length} pedido(s) de Selco programado(s) para ${dayLabel}.`
          : `${ids.length} pedido(s) de Selco devuelto(s) a Pendientes.`,
        'success'
      );
    },
    [commitData, pushToast]
  );

  const scheduleSelcoByDate = useCallback(
    (ids, isoDate) => {
      if (!isoDate) {
        assignSelcoToDay(ids, null, null);
        return null;
      }
      const dayLabel = formatIsoToDayLabel(isoDate);
      assignSelcoToDay(ids, dayLabel, isoDate);
      return dayLabel;
    },
    [assignSelcoToDay]
  );

  const assignVerticalToDay = useCallback(
    (ids, dayLabel, isoDate = null) => {
      const idSet = new Set(ids);
      commitData(
        (prev) => {
          const nextDays =
            dayLabel && !prev.productionDays.includes(dayLabel)
              ? [...prev.productionDays, dayLabel]
              : prev.productionDays;

          const affectedGroupIds = new Set();
          const affectedOrderKeys = new Set();

          const nextVertical = prev.verticalOrders.map((row) => {
            if (!idSet.has(row.id)) return row;
            if (row.orderGroupId) affectedGroupIds.add(row.orderGroupId);
            if (row.numero) affectedOrderKeys.add(`${row.numero}::${row.cliente}`);
            return {
              ...row,
              programadoDia: dayLabel || null,
              programadoFechaIso: dayLabel ? isoDate || row.programadoFechaIso || null : null,
            };
          });

          const nextJade = prev.jadeOrders.map((jRow) => {
            const matches =
              (jRow.orderGroupId && affectedGroupIds.has(jRow.orderGroupId)) ||
              (jRow.numero && affectedOrderKeys.has(`${jRow.numero}::${jRow.cliente}`));
            if (!matches) return jRow;
            return {
              ...jRow,
              programadoDia: dayLabel || null,
              programadoFechaIso: dayLabel ? isoDate || jRow.programadoFechaIso || null : null,
            };
          });

          return {
            ...prev,
            productionDays: nextDays,
            verticalOrders: nextVertical,
            jadeOrders: nextJade,
          };
        },
        { entity: 'vertical', action: 'schedule', dayLabel }
      );
      pushToast(
        dayLabel
          ? `${ids.length} pedido(s) de Vertical programado(s) para ${dayLabel}.`
          : `${ids.length} pedido(s) de Vertical devuelto(s) a Pendientes.`,
        'success'
      );
    },
    [commitData, pushToast]
  );

  const scheduleVerticalByDate = useCallback(
    (ids, isoDate) => {
      if (!isoDate) {
        assignVerticalToDay(ids, null, null);
        return null;
      }
      const dayLabel = formatIsoToDayLabel(isoDate);
      assignVerticalToDay(ids, dayLabel, isoDate);
      return dayLabel;
    },
    [assignVerticalToDay]
  );

  const addProductionDay = useCallback(
    (dayLabel) => {
      const clean = dayLabel.trim();
      if (!clean) return;
      commitData(
        (prev) => {
          if (prev.productionDays.includes(clean)) return prev;
          return { ...prev, productionDays: [...prev.productionDays, clean] };
        },
        { entity: 'produccion', action: 'add_day', dayLabel: clean }
      );
      pushToast(`Jornada "${clean}" agregada a la programación.`, 'success');
    },
    [commitData, pushToast]
  );

  const deleteProductionDay = useCallback(
    (dayLabel) => {
      const movedCount =
        data.selcoOrders.filter((r) => r.programadoDia === dayLabel).length +
        data.verticalOrders.filter((r) => r.programadoDia === dayLabel).length;

      commitData(
        (prev) => ({
          ...prev,
          productionDays: prev.productionDays.filter((d) => d !== dayLabel),
          selcoOrders: prev.selcoOrders.map((row) =>
            row.programadoDia !== dayLabel
              ? row
              : {
                  ...row,
                  programadoDia: null,
                  programadoFechaIso: null,
                  sucursalReserva: row.incompleto ? 'Incompleto' : 'Pendiente',
                }
          ),
          verticalOrders: prev.verticalOrders.map((row) =>
            row.programadoDia !== dayLabel
              ? row
              : {
                  ...row,
                  programadoDia: null,
                  programadoFechaIso: null,
                }
          ),
          jadeOrders: prev.jadeOrders.map((row) =>
            row.programadoDia !== dayLabel
              ? row
              : {
                  ...row,
                  programadoDia: null,
                  programadoFechaIso: null,
                }
          ),
        }),
        { entity: 'produccion', action: 'delete_day', dayLabel }
      );

      pushToast(
        movedCount > 0
          ? `Jornada "${dayLabel}" eliminada. ${movedCount} pedido(s) volvieron a Pendientes sin programar.`
          : `Jornada "${dayLabel}" eliminada.`,
        'info'
      );
    },
    [commitData, data.selcoOrders, data.verticalOrders, pushToast]
  );

  const updateJadeOrder = useCallback(
    (id, patch) => {
      commitData(
        (prev) => ({
          ...prev,
          jadeOrders: prev.jadeOrders.map((r) => (r.id === id ? { ...r, ...patch } : r)),
        }),
        { entity: 'jade', action: 'update', id }
      );
    },
    [commitData]
  );

  const deleteJadeOrder = useCallback(
    (id) => {
      commitData(
        (prev) => ({
          ...prev,
          jadeOrders: prev.jadeOrders.filter((r) => r.id !== id),
        }),
        { entity: 'jade', action: 'delete', id }
      );
      pushToast('Registro eliminado de Jade 240.', 'info');
    },
    [commitData, pushToast]
  );

  const updateVerticalOrder = useCallback(
    (id, patch) => {
      commitData(
        (prev) => ({
          ...prev,
          verticalOrders: prev.verticalOrders.map((r) => {
            if (r.id !== id) return r;
            const updated = { ...r, ...patch };
            // Sincronización bidireccional exacta entre Ctrl (Pendientes/Agenda) y Estado (Seguimiento)
            if ('estado' in patch && !('ctrl' in patch)) {
              updated.ctrl = Boolean(patch.estado);
            }
            if ('ctrl' in patch && !('estado' in patch)) {
              updated.estado = Boolean(patch.ctrl);
            }
            return updated;
          }),
        }),
        { entity: 'vertical', action: 'update', id }
      );
    },
    [commitData]
  );

  const deleteVerticalOrder = useCallback(
    (id) => {
      commitData(
        (prev) => ({
          ...prev,
          verticalOrders: prev.verticalOrders.filter((r) => r.id !== id),
        }),
        { entity: 'vertical', action: 'delete', id }
      );
      pushToast('Registro eliminado de Cortadora Vertical.', 'info');
    },
    [commitData, pushToast]
  );

  const updateProductionConfig = useCallback(
    (patch) => {
      commitData(
        (prev) => ({
          ...prev,
          productionConfig: {
            goals: { ...prev.productionConfig.goals, ...(patch.goals || {}) },
            dailyCapacity: {
              ...prev.productionConfig.dailyCapacity,
              ...(patch.dailyCapacity || {}),
            },
          },
        }),
        { entity: 'produccion_config', action: 'update' }
      );
      pushToast('Metas mensuales y capacidades diarias actualizadas.', 'success');
    },
    [commitData, pushToast]
  );

  // Gestión de Operarios y Ayudantes del taller
  const addOperario = useCallback(
    (rawName) => {
      const name = String(rawName || '').trim();
      if (!name) return false;
      const exists = (data.operarios || []).some(
        (op) => op.toLowerCase() === name.toLowerCase()
      );
      if (exists) {
        pushToast(`"${name}" ya existe en la lista de operarios.`, 'warning');
        return false;
      }
      commitData(
        (prev) => ({
          ...prev,
          operarios: [...(prev.operarios || []), name],
        }),
        { entity: 'operarios', action: 'add', name }
      );
      pushToast(`Operario "${name}" agregado.`, 'success');
      return true;
    },
    [commitData, data.operarios, pushToast]
  );

  const renameOperario = useCallback(
    (oldName, rawNewName) => {
      const newName = String(rawNewName || '').trim();
      if (!newName || newName === oldName) return false;
      const exists = (data.operarios || []).some(
        (op) => op.toLowerCase() === newName.toLowerCase() && op !== oldName
      );
      if (exists) {
        pushToast(`Ya existe un operario llamado "${newName}".`, 'warning');
        return false;
      }
      const remapOrder = (row) => ({
        ...row,
        operario: row.operario === oldName ? newName : row.operario,
        ayudante: row.ayudante === oldName ? newName : row.ayudante,
      });

      commitData(
        (prev) => ({
          ...prev,
          operarios: (prev.operarios || []).map((op) => (op === oldName ? newName : op)),
          selcoOrders: prev.selcoOrders.map(remapOrder),
          jadeOrders: prev.jadeOrders.map(remapOrder),
          verticalOrders: prev.verticalOrders.map(remapOrder),
        }),
        { entity: 'operarios', action: 'rename', oldName, newName }
      );
      pushToast(`Nombre actualizado a "${newName}".`, 'success');
      return true;
    },
    [commitData, data.operarios, pushToast]
  );

  const deleteOperario = useCallback(
    (name) => {
      commitData(
        (prev) => ({
          ...prev,
          operarios: (prev.operarios || []).filter((op) => op !== name),
        }),
        { entity: 'operarios', action: 'delete', name }
      );
      pushToast(`"${name}" quitado de la lista de operarios.`, 'info');
    },
    [commitData, pushToast]
  );

  // =========================================================================
  // MÓDULO 2: CONTROL DE REMITOS (JAA REMITOS)
  // =========================================================================
  const addRemito = useCallback(
    (remitoPayload) => {
      const newRemito = {
        id: uid('rem'),
        cliente: remitoPayload.cliente.trim(),
        factura: remitoPayload.factura.trim(),
        fecha: remitoPayload.fecha,
        items: remitoPayload.items.map((item) => ({
          id: item.id || uid('ri'),
          codigo: item.codigo.trim().toUpperCase(),
          cantidad: parseDecimal(item.cantidad),
          descripcion: item.descripcion.trim(),
          contabilizar: Boolean(item.contabilizar),
        })),
      };
      commitData(
        (prev) => ({
          ...prev,
          remitos: [newRemito, ...prev.remitos],
        }),
        { entity: 'remitos', action: 'create', id: newRemito.id }
      );
      pushToast(
        `Remito para "${newRemito.cliente}" guardado (${newRemito.items.length} ítems).`,
        'success'
      );
      return newRemito;
    },
    [commitData, pushToast]
  );

  const updateRemito = useCallback(
    (id, remitoPayload) => {
      commitData(
        (prev) => ({
          ...prev,
          remitos: prev.remitos.map((rem) =>
            rem.id === id
              ? {
                  ...rem,
                  cliente: remitoPayload.cliente.trim(),
                  factura: remitoPayload.factura.trim(),
                  fecha: remitoPayload.fecha,
                  items: remitoPayload.items.map((item) => ({
                    id: item.id || uid('ri'),
                    codigo: item.codigo.trim().toUpperCase(),
                    cantidad: parseDecimal(item.cantidad),
                    descripcion: item.descripcion.trim(),
                    contabilizar: Boolean(item.contabilizar),
                  })),
                }
              : rem
          ),
        }),
        { entity: 'remitos', action: 'update', id }
      );
      pushToast('Remito actualizado correctamente.', 'success');
    },
    [commitData, pushToast]
  );

  const deleteRemito = useCallback(
    (id) => {
      commitData(
        (prev) => ({
          ...prev,
          remitos: prev.remitos.filter((r) => r.id !== id),
        }),
        { entity: 'remitos', action: 'delete', id }
      );
      pushToast('Remito eliminado del historial.', 'info');
    },
    [commitData, pushToast]
  );

  // =========================================================================
  // MÓDULO 3: CONTROL DE INVENTARIO (12 RUBROS)
  // =========================================================================
  const toggleInventoryItem = useCallback(
    (rubroId, itemId) => {
      const now = new Date().toISOString();
      commitData(
        (prev) => ({
          ...prev,
          inventoryLastUpdated: now,
          inventory: prev.inventory.map((rubro) =>
            rubro.id !== rubroId
              ? rubro
              : {
                  ...rubro,
                  items: rubro.items.map((item) =>
                    item.id === itemId
                      ? { ...item, contabilizado: !item.contabilizado }
                      : item
                  ),
                }
          ),
        }),
        { entity: 'inventario', action: 'toggle_item', rubroId, itemId }
      );
    },
    [commitData]
  );

  const updateInventoryQty = useCallback(
    (rubroId, itemId, newQty) => {
      const now = new Date().toISOString();
      const parsed = parseDecimal(newQty);
      commitData(
        (prev) => ({
          ...prev,
          inventoryLastUpdated: now,
          inventory: prev.inventory.map((rubro) =>
            rubro.id !== rubroId
              ? rubro
              : {
                  ...rubro,
                  items: rubro.items.map((item) =>
                    item.id === itemId ? { ...item, cantidad: parsed } : item
                  ),
                }
          ),
        }),
        { entity: 'inventario', action: 'update_qty', rubroId, itemId }
      );
    },
    [commitData]
  );

  const addInventoryItem = useCallback(
    (rubroId, newItem) => {
      const now = new Date().toISOString();
      commitData(
        (prev) => ({
          ...prev,
          inventoryLastUpdated: now,
          inventory: prev.inventory.map((rubro) =>
            rubro.id !== rubroId
              ? rubro
              : {
                  ...rubro,
                  items: [
                    {
                      id: uid('inv'),
                      codigo: newItem.codigo.trim().toUpperCase(),
                      producto: newItem.producto.trim().toUpperCase(),
                      cantidad: parseDecimal(newItem.cantidad),
                      sistema:
                        newItem.sistema ||
                        rubro.sistemaDefault ||
                        rubro.items[0]?.sistema ||
                        'CONTROL',
                      contabilizado: Boolean(newItem.contabilizado),
                    },
                    ...rubro.items,
                  ],
                }
          ),
        }),
        { entity: 'inventario', action: 'add_item', rubroId }
      );
      pushToast(`Ítem "${newItem.codigo}" agregado al rubro.`, 'success');
    },
    [commitData, pushToast]
  );

  // =========================================================================
  // GLOBAL UTILIDADES Y BADGES DEL SIDEBAR
  // =========================================================================
  const updateSyncConfiguration = useCallback(
    (newCfg) => {
      const saved = saveSyncConfig(newCfg);
      setSyncConfig(saved);
      setSyncStatus((s) => ({ ...s, provider: saved.provider }));
      pushToast(
        `Configuración de sincronización guardada (${saved.provider.toUpperCase()}).`,
        'success'
      );
    },
    [pushToast]
  );

  const triggerManualSync = useCallback(async () => {
    setSyncStatus((s) => ({ ...s, state: 'syncing' }));
    const res = await syncStateSnapshot(data, { entity: 'all', action: 'manual_sync' });
    setSyncStatus({
      state: res.ok ? 'synced' : 'error',
      provider: res.provider,
      lastSyncedAt: res.syncedAt || new Date().toISOString(),
    });
    if (res.ok) {
      pushToast(`Datos sincronizados (${res.provider.toUpperCase()}).`, 'success');
    } else {
      pushToast(`No se pudo conectar a ${res.provider}: guardado localmente.`, 'warning');
    }
  }, [data, pushToast]);

  const clearAllData = useCallback(() => {
    clearLocalCache();
    const empty = buildEmptyAppState();
    setData(empty);
    syncStateSnapshot(empty, { entity: 'all', action: 'clear_all' });
    pushToast('Todos los registros locales fueron vaciados.', 'info');
  }, [pushToast]);

  const globalBadges = useMemo(() => {
    const pendingSelco =
      data.selcoOrders.filter((o) => !o.programadoDia).length +
      data.verticalOrders.filter((o) => !o.programadoDia).length;
    const totalRemitos = data.remitos.length;
    let totalItems = 0;
    let countedItems = 0;
    data.inventory.forEach((r) => {
      totalItems += r.items.length;
      countedItems += r.items.filter((i) => i.contabilizado).length;
    });
    const inventoryPct = totalItems > 0 ? Math.round((countedItems / totalItems) * 100) : 0;
    return { pendingSelco, totalRemitos, inventoryPct };
  }, [data]);

  const value = {
    theme,
    toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
    activeModule,
    setActiveModule,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    user,
    isAuthenticated,
    login,
    logout,
    syncConfig,
    updateSyncConfiguration,
    syncStatus,
    syncModalOpen,
    setSyncModalOpen,
    triggerManualSync,
    pullFromCloud,
    clearAllData,
    toasts,
    pushToast,
    dismissToast,
    // Domain data
    selcoOrders: data.selcoOrders,
    jadeOrders: data.jadeOrders,
    verticalOrders: data.verticalOrders,
    productionDays: data.productionDays,
    operarios: data.operarios || [],
    productionConfig: data.productionConfig,
    remitos: data.remitos,
    inventory: data.inventory,
    inventoryLastUpdated: data.inventoryLastUpdated,
    globalBadges,
    // Production actions
    addProductionOrder,
    updateSelcoOrder,
    deleteSelcoOrder,
    assignSelcoToDay,
    scheduleSelcoByDate,
    assignVerticalToDay,
    scheduleVerticalByDate,
    addProductionDay,
    deleteProductionDay,
    updateJadeOrder,
    deleteJadeOrder,
    updateVerticalOrder,
    deleteVerticalOrder,
    updateProductionConfig,
    addOperario,
    renameOperario,
    deleteOperario,
    // Remitos actions
    addRemito,
    updateRemito,
    deleteRemito,
    // Inventory actions
    toggleInventoryItem,
    updateInventoryQty,
    addInventoryItem,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe utilizarse dentro de AppProvider');
  return ctx;
}
