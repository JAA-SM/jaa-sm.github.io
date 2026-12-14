/**
 * ============================================================================
 * MADERAS AMIANO — Capa de Integración y Sincronización Bidireccional
 * ============================================================================
 * Soporta 3 modos de persistencia intercambiables:
 *   1. 'local'    -> LocalStorage (offline / pruebas)
 *   2. 'sheets'   -> Google Sheets vía Google Apps Script Web App (google-apps-script/Code.gs)
 *   3. 'supabase' -> Supabase REST / Postgres como base intermedia
 *
 * IMPORTANTE CORS (Google Apps Script):
 *   Los POST a script.google.com se envían con Content-Type: text/plain;charset=utf-8
 *   para evitar preflight OPTIONS (que Apps Script no soporta).
 * ============================================================================
 */

import { RUBROS_INVENTARIO } from '../data/mockData';

const LEGACY_STORAGE_KEY = 'maderas_amiano_state_v1';
const STORAGE_KEY = 'maderas_amiano_state_v2';
const CONFIG_KEY = 'maderas_amiano_sync_config_v1';

export const DEFAULT_SYNC_CONFIG = {
  provider: import.meta.env.VITE_DATA_PROVIDER || 'local',
  sheetsWebhookUrl: import.meta.env.VITE_SHEETS_WEBHOOK_URL || '',
  sheetsApiToken: import.meta.env.VITE_SHEETS_API_TOKEN || '',
  spreadsheetId: import.meta.env.VITE_SHEETS_SPREADSHEET_ID || '',
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
};

/**
 * Pestañas creadas y mantenidas automáticamente por google-apps-script/Code.gs
 */
export const SHEETS_SCHEMA_MAP = {
  selco: 'PROD_SELCO',
  jade: 'PROD_JADE',
  vertical: 'PROD_VERTICAL',
  config: 'PROD_CONFIG',
  remitos: 'REMITOS',
  remitosItems: 'REMITOS_ITEMS',
  inventario: 'INVENTARIO',
  metadata: 'METADATA',
};

export function getSyncConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return DEFAULT_SYNC_CONFIG;
    const saved = JSON.parse(raw);
    // Si .env trae URL de Sheets y en localStorage estaba vacío, priorizar .env
    return {
      ...DEFAULT_SYNC_CONFIG,
      ...saved,
      sheetsWebhookUrl: saved.sheetsWebhookUrl || DEFAULT_SYNC_CONFIG.sheetsWebhookUrl,
      sheetsApiToken: saved.sheetsApiToken || DEFAULT_SYNC_CONFIG.sheetsApiToken,
    };
  } catch {
    return DEFAULT_SYNC_CONFIG;
  }
}

export function saveSyncConfig(config) {
  const merged = { ...getSyncConfig(), ...config };
  localStorage.setItem(CONFIG_KEY, JSON.stringify(merged));
  return merged;
}

/**
 * Normaliza un snapshot leído de Sheets/Supabase/Local para garantizar que
 * siempre existan los 12 rubros de inventario y todas las claves esperadas.
 */
function normalizeLoadedSnapshot(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const existingByRubro = new Map();
  if (Array.isArray(raw.inventory)) {
    raw.inventory.forEach((r) => {
      if (r && r.id) existingByRubro.set(r.id, Array.isArray(r.items) ? r.items : []);
    });
  }

  const normalizedInventory = RUBROS_INVENTARIO.map((rubro) => ({
    id: rubro.id,
    nombre: rubro.nombre,
    sistemaDefault: rubro.sistemaDefault,
    items: existingByRubro.get(rubro.id) || [],
  }));

  return {
    selcoOrders: Array.isArray(raw.selcoOrders) ? raw.selcoOrders : [],
    jadeOrders: Array.isArray(raw.jadeOrders) ? raw.jadeOrders : [],
    verticalOrders: Array.isArray(raw.verticalOrders) ? raw.verticalOrders : [],
    productionDays: Array.isArray(raw.productionDays) ? raw.productionDays : [],
    operarios: Array.isArray(raw.operarios) ? raw.operarios : [],
    productionConfig: raw.productionConfig || {
      goals: { selco: 800, jade: 8000, vertical: 800 },
      dailyCapacity: { selco: 40, jade: 400, vertical: 35 },
    },
    remitos: Array.isArray(raw.remitos) ? raw.remitos : [],
    inventory: normalizedInventory,
    inventoryLastUpdated: raw.inventoryLastUpdated || null,
  };
}

function buildSheetsGetUrl(baseUrl, action, token) {
  const sep = baseUrl.includes('?') ? '&' : '?';
  const params = [`action=${encodeURIComponent(action)}`];
  if (token) params.push(`token=${encodeURIComponent(token)}`);
  params.push(`_t=${Date.now()}`);
  return `${baseUrl}${sep}${params.join('&')}`;
}

/**
 * Prueba la conexión contra Google Apps Script (?action=ping).
 */
export async function testSheetsConnection(webhookUrl, token = '') {
  const url = String(webhookUrl || '').trim();
  if (!url) {
    return { ok: false, error: 'Ingresá la URL del Web App de Google Apps Script (/exec).' };
  }

  try {
    const res = await fetch(buildSheetsGetUrl(url, 'ping', token), {
      method: 'GET',
      redirect: 'follow',
    });
    if (!res.ok) {
      return { ok: false, error: `Google Sheets respondió HTTP ${res.status}` };
    }
    const json = await res.json();
    if (!json?.ok) {
      return { ok: false, error: json?.error || 'Respuesta inválida del script.' };
    }
    return {
      ok: true,
      spreadsheetName: json.spreadsheetName || 'Planilla conectada',
      spreadsheetId: json.spreadsheetId || '',
      serverTime: json.serverTime,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        'No se pudo conectar. Verificá que la URL termine en /exec y que el despliegue tenga acceso "Cualquier persona".',
      detail: err?.message,
    };
  }
}

/**
 * Carga el estado real desde el proveedor activo (con fallback a LocalStorage v2).
 */
export async function loadAllData(overrideConfig = null) {
  try {
    if (localStorage.getItem(LEGACY_STORAGE_KEY)) {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
  } catch {
    // ignore
  }

  const cfg = overrideConfig || getSyncConfig();

  if (cfg.provider === 'sheets' && cfg.sheetsWebhookUrl) {
    try {
      const res = await fetch(
        buildSheetsGetUrl(cfg.sheetsWebhookUrl.trim(), 'getAll', cfg.sheetsApiToken),
        {
          method: 'GET',
          redirect: 'follow',
        }
      );
      if (res.ok) {
        const json = await res.json();
        if (json && json.ok && json.data) {
          const normalized = normalizeLoadedSnapshot(json.data);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
          return { data: normalized, source: 'sheets', ok: true };
        }
      }
    } catch (err) {
      console.warn('[sheetsApi] Falló lectura desde Google Sheets, usando caché local:', err);
    }
  }

  if (cfg.provider === 'supabase' && cfg.supabaseUrl && cfg.supabaseAnonKey) {
    try {
      const res = await fetch(
        `${cfg.supabaseUrl}/rest/v1/amiano_snapshots?id=eq.main&select=payload`,
        {
          headers: {
            apikey: cfg.supabaseAnonKey,
            Authorization: `Bearer ${cfg.supabaseAnonKey}`,
          },
        }
      );
      if (res.ok) {
        const rows = await res.json();
        if (rows?.[0]?.payload) {
          const normalized = normalizeLoadedSnapshot(rows[0].payload);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
          return { data: normalized, source: 'supabase', ok: true };
        }
      }
    } catch (err) {
      console.warn('[sheetsApi] Falló lectura desde Supabase, usando caché local:', err);
    }
  }

  try {
    const cached = localStorage.getItem(STORAGE_KEY);
    if (cached) {
      return { data: normalizeLoadedSnapshot(JSON.parse(cached)), source: 'local', ok: true };
    }
  } catch (err) {
    console.warn('[sheetsApi] Error leyendo LocalStorage:', err);
  }

  return { data: null, source: 'empty', ok: true };
}

/**
 * Guarda cambios localmente de forma inmediata.
 */
export function saveLocalSnapshot(snapshot) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch (err) {
    console.error('[sheetsApi] Error persistiendo en LocalStorage:', err);
  }
}

/**
 * Guarda cambios de forma bidireccional (local inmediato + envío a Sheets/Supabase).
 */
export async function syncStateSnapshot(snapshot, meta = { entity: 'all', action: 'update' }) {
  saveLocalSnapshot(snapshot);

  const cfg = getSyncConfig();

  if (cfg.provider === 'sheets' && cfg.sheetsWebhookUrl) {
    try {
      // IMPORTANTE: text/plain evita el preflight CORS OPTIONS en Google Apps Script
      const res = await fetch(cfg.sheetsWebhookUrl.trim(), {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'syncSnapshot',
          token: cfg.sheetsApiToken || '',
          meta,
          timestamp: new Date().toISOString(),
          payload: snapshot,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json().catch(() => ({ ok: true }));
      if (json && json.ok === false) {
        throw new Error(json.error || 'Error guardando en Google Sheets');
      }
      return { ok: true, provider: 'sheets', syncedAt: json?.syncedAt || new Date().toISOString() };
    } catch (err) {
      return { ok: false, provider: 'sheets', error: err.message };
    }
  }

  if (cfg.provider === 'supabase' && cfg.supabaseUrl && cfg.supabaseAnonKey) {
    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/amiano_snapshots`, {
        method: 'POST',
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        },
        body: JSON.stringify({
          id: 'main',
          updated_at: new Date().toISOString(),
          payload: snapshot,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { ok: true, provider: 'supabase', syncedAt: new Date().toISOString() };
    } catch (err) {
      return { ok: false, provider: 'supabase', error: err.message };
    }
  }

  return { ok: true, provider: 'local', syncedAt: new Date().toISOString() };
}

export function clearLocalCache() {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(LEGACY_STORAGE_KEY);
}

/**
 * Exporta una lista de productos consolidados a un archivo CSV compatible con Excel (UTF-8 con BOM).
 */
export function exportProductsToCSV(rows, filename = 'resumen_productos_maderas_amiano.csv') {
  const headers = ['Código de Producto', 'Cantidad Total', 'Descripción', 'Cantidad de Remitos'];
  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvLines = [
    headers.join(';'),
    ...rows.map((r) =>
      [
        escapeCell(r.codigo),
        escapeCell(r.cantidadTotal),
        escapeCell(r.descripcion),
        escapeCell(r.remitosCount),
      ].join(';')
    ),
  ];

  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
