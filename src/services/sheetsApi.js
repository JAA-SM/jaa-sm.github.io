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
 *   Todos los POST al webhook de Apps Script usan:
 *     headers: { 'Content-Type': 'text/plain;charset=utf-8' }
 *   (NUNCA 'application/json') para evitar preflight CORS OPTIONS.
 * ============================================================================
 */

import { RUBROS_INVENTARIO } from '../data/mockData';

const LEGACY_STORAGE_KEY = 'maderas_amiano_state_v1';
const STORAGE_KEY = 'maderas_amiano_state_v2';
const CONFIG_KEY = 'maderas_amiano_sync_config_v1';

const ENV_SHEETS_URL = String(import.meta.env.VITE_SHEETS_WEBHOOK_URL || '').trim();
const ENV_SHEETS_TOKEN = String(import.meta.env.VITE_SHEETS_API_TOKEN || '').trim();
const ENV_PROVIDER = String(import.meta.env.VITE_DATA_PROVIDER || '').trim().toLowerCase();

export const DEFAULT_SYNC_CONFIG = {
  // Si hay URL de Google Sheets en .env / GitHub Secrets, activar 'sheets' automáticamente
  provider: ENV_PROVIDER || (ENV_SHEETS_URL ? 'sheets' : 'local'),
  sheetsWebhookUrl: ENV_SHEETS_URL,
  sheetsApiToken: ENV_SHEETS_TOKEN,
  spreadsheetId: String(import.meta.env.VITE_SHEETS_SPREADSHEET_ID || '').trim(),
  supabaseUrl: String(import.meta.env.VITE_SUPABASE_URL || '').trim(),
  supabaseAnonKey: String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim(),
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

    const effectiveWebhook = String(
      saved.sheetsWebhookUrl || DEFAULT_SYNC_CONFIG.sheetsWebhookUrl || ''
    ).trim();
    const effectiveToken = String(
      saved.sheetsApiToken || DEFAULT_SYNC_CONFIG.sheetsApiToken || ''
    ).trim();

    // Si en localStorage quedó 'local' de una sesión vieja pero el despliegue trae
    // VITE_SHEETS_WEBHOOK_URL (y el usuario no eligió 'supabase'), promover a 'sheets'
    let effectiveProvider = saved.provider || DEFAULT_SYNC_CONFIG.provider;
    if (
      effectiveProvider === 'local' &&
      !saved.explicitlyLocal &&
      DEFAULT_SYNC_CONFIG.provider === 'sheets' &&
      effectiveWebhook
    ) {
      effectiveProvider = 'sheets';
    }

    return {
      ...DEFAULT_SYNC_CONFIG,
      ...saved,
      provider: effectiveProvider,
      sheetsWebhookUrl: effectiveWebhook,
      sheetsApiToken: effectiveToken,
    };
  } catch {
    return DEFAULT_SYNC_CONFIG;
  }
}

export function saveSyncConfig(config) {
  const merged = {
    ...getSyncConfig(),
    ...config,
    explicitlyLocal: config.provider === 'local',
  };
  localStorage.setItem(CONFIG_KEY, JSON.stringify(merged));
  return merged;
}

/**
 * Normaliza un snapshot leído de Sheets/Supabase/Local para garantizar que
 * siempre existan los 12 rubros de inventario, todas las claves esperadas y
 * el mapeo consistente de la fecha de último control (`lastCheckedAt` / `ultimoControl`).
 */
function normalizeLoadedSnapshot(raw, localBackup = null) {
  if (!raw || typeof raw !== 'object') return null;

  // Mapa opcional de timestamps locales para no perder `lastCheckedAt` si un despliegue
  // viejo de Apps Script todavía no devolvía la columna `ultimoControl`
  const backupTimestampsById = new Map();
  if (localBackup && Array.isArray(localBackup.inventory)) {
    localBackup.inventory.forEach((rubro) => {
      (rubro.items || []).forEach((it) => {
        const ts = it.lastCheckedAt || it.ultimoControl || it.lastControlAt || null;
        if (it.id && ts) backupTimestampsById.set(it.id, ts);
      });
    });
  }

  const existingByRubro = new Map();
  if (Array.isArray(raw.inventory)) {
    raw.inventory.forEach((r) => {
      if (r && r.id) {
        const items = Array.isArray(r.items)
          ? r.items.map((it) => {
              const incomingTs =
                it.lastCheckedAt || it.ultimoControl || it.lastControlAt || null;
              const resolvedTs =
                incomingTs ||
                (it.contabilizado && backupTimestampsById.get(it.id)) ||
                null;
              return {
                ...it,
                lastCheckedAt: resolvedTs,
                ultimoControl: resolvedTs,
              };
            })
          : [];
        existingByRubro.set(r.id, items);
      }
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

function validateSheetsWebhookUrl(url) {
  const clean = String(url || '').trim();
  if (!clean) {
    return 'Falta configurar la URL del webhook de Google Apps Script (/exec).';
  }
  if (clean.includes('docs.google.com/spreadsheets')) {
    return 'Pegaste el link de la planilla de Google Sheets, no la URL del Web App de Apps Script (debe empezar con https://script.google.com/macros/s/... y terminar en /exec).';
  }
  if (clean.endsWith('/dev')) {
    return 'La URL termina en /dev (modo prueba). Usá la URL de implementación pública terminada en /exec.';
  }
  return null;
}

function buildSheetsGetUrl(baseUrl, action, token) {
  const sep = baseUrl.includes('?') ? '&' : '?';
  const params = [`action=${encodeURIComponent(action)}`];
  if (token) params.push(`token=${encodeURIComponent(token)}`);
  params.push(`_t=${Date.now()}`);
  return `${baseUrl}${sep}${params.join('&')}`;
}

/**
 * Interpreta estrictamente la respuesta del Web App de Google Apps Script.
 * Nunca devuelve ok: true si Google devolvió una página HTML de error o login.
 */
async function parseAppsScriptResponse(res) {
  const rawText = await res.text();
  const trimmed = rawText.trim();

  if (!res.ok) {
    return {
      ok: false,
      error: `Google Sheets respondió con error HTTP ${res.status}.`,
    };
  }

  if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html') || trimmed.startsWith('<HTML')) {
    if (trimmed.toLowerCase().includes('accounts.google.com') || trimmed.toLowerCase().includes('servicelogin')) {
      return {
        ok: false,
        error:
          'Google Apps Script pidió iniciar sesión. Volvé a implementar el script como Aplicación web con "Quién tiene acceso: Cualquier persona".',
      };
    }
    return {
      ok: false,
      error:
        'Google Apps Script devolvió una página HTML en lugar de JSON. Revisá que la URL termine en /exec y que el despliegue esté actualizado.',
    };
  }

  let json;
  try {
    json = JSON.parse(trimmed);
  } catch {
    return {
      ok: false,
      error: 'Respuesta inesperada de Google Sheets (no es JSON válido).',
    };
  }

  if (!json || json.ok === false) {
    return {
      ok: false,
      error: json?.error || 'Google Sheets rechazó la operación.',
    };
  }

  return json;
}

/**
 * Prueba la conexión contra Google Apps Script (?action=ping).
 */
export async function testSheetsConnection(webhookUrl, token = '') {
  const url = String(webhookUrl || '').trim();
  const urlError = validateSheetsWebhookUrl(url);
  if (urlError) {
    return { ok: false, error: urlError };
  }

  try {
    const res = await fetch(buildSheetsGetUrl(url, 'ping', token), {
      method: 'GET',
      redirect: 'follow',
    });
    const parsed = await parseAppsScriptResponse(res);
    if (!parsed.ok) return parsed;

    return {
      ok: true,
      spreadsheetName: parsed.spreadsheetName || 'Planilla conectada',
      spreadsheetId: parsed.spreadsheetId || '',
      serverTime: parsed.serverTime,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        'No se pudo conectar con Google Sheets (posible bloqueo de red o permisos de despliegue). Verificá que la URL termine en /exec y que tenga acceso "Cualquier persona".',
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

  if (cfg.provider === 'sheets') {
    const urlError = validateSheetsWebhookUrl(cfg.sheetsWebhookUrl);
    if (!urlError) {
      try {
        const res = await fetch(
          buildSheetsGetUrl(cfg.sheetsWebhookUrl.trim(), 'getAll', cfg.sheetsApiToken),
          {
            method: 'GET',
            redirect: 'follow',
          }
        );
        const parsed = await parseAppsScriptResponse(res);
        if (parsed.ok && parsed.data) {
          const localBackup = readLocalFallback();
          const normalized = normalizeLoadedSnapshot(parsed.data, localBackup);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
          return { data: normalized, source: 'sheets', ok: true };
        }
        return {
          data: readLocalFallback(),
          source: 'local',
          ok: false,
          error: parsed.error || 'No se pudo leer desde Google Sheets.',
        };
      } catch (err) {
        console.warn('[sheetsApi] Falló lectura desde Google Sheets, usando caché local:', err);
        return {
          data: readLocalFallback(),
          source: 'local',
          ok: false,
          error: 'No se pudo conectar con Google Sheets al leer los datos.',
        };
      }
    } else {
      return {
        data: readLocalFallback(),
        source: 'local',
        ok: false,
        error: urlError,
      };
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

  const cached = readLocalFallback();
  if (cached) {
    return { data: cached, source: 'local', ok: true };
  }

  return { data: null, source: 'empty', ok: true };
}

function readLocalFallback() {
  try {
    const cached = localStorage.getItem(STORAGE_KEY);
    if (cached) return normalizeLoadedSnapshot(JSON.parse(cached));
  } catch {
    // ignore
  }
  return null;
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
 * Guarda cambios de forma bidireccional (local inmediato + envío POST a Sheets/Supabase).
 *
 * Payload enviado a Google Apps Script (doPost):
 * {
 *   action: 'syncSnapshot',
 *   token: '<API_TOKEN opcional>',
 *   meta: { entity, action, ... },
 *   timestamp: '<ISO>',
 *   payload: {
 *     selcoOrders, jadeOrders, verticalOrders, productionDays,
 *     operarios, productionConfig, remitos, inventory, inventoryLastUpdated
 *   }
 * }
 */
export async function syncStateSnapshot(snapshot, meta = { entity: 'all', action: 'update' }) {
  saveLocalSnapshot(snapshot);

  const cfg = getSyncConfig();

  if (cfg.provider === 'sheets') {
    const urlError = validateSheetsWebhookUrl(cfg.sheetsWebhookUrl);
    if (urlError) {
      return { ok: false, provider: 'sheets', error: urlError };
    }

    try {
      // Garantizar que cada ítem de inventario incluya explícitamente `lastCheckedAt` y `ultimoControl`
      const preparedSnapshot = {
        ...snapshot,
        inventory: Array.isArray(snapshot?.inventory)
          ? snapshot.inventory.map((rubro) => ({
              ...rubro,
              items: (rubro.items || []).map((it) => {
                const ts = it.lastCheckedAt || it.ultimoControl || it.lastControlAt || null;
                return {
                  ...it,
                  lastCheckedAt: ts,
                  ultimoControl: ts,
                };
              }),
            }))
          : [],
      };

      const bodyPayload = {
        action: 'syncSnapshot',
        token: cfg.sheetsApiToken || '',
        meta,
        timestamp: new Date().toISOString(),
        payload: preparedSnapshot,
      };

      // CRÍTICO: text/plain;charset=utf-8 evita el preflight CORS OPTIONS en Google Apps Script
      const res = await fetch(cfg.sheetsWebhookUrl.trim(), {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(bodyPayload),
      });

      const parsed = await parseAppsScriptResponse(res);
      if (!parsed.ok) {
        return {
          ok: false,
          provider: 'sheets',
          error: parsed.error || 'Google Sheets rechazó el guardado.',
        };
      }

      return {
        ok: true,
        provider: 'sheets',
        syncedAt: parsed.syncedAt || new Date().toISOString(),
        written: parsed.written || null,
      };
    } catch (err) {
      return {
        ok: false,
        provider: 'sheets',
        error:
          'Error de red/CORS al guardar en Google Sheets. Verificá que el Web App esté publicado como "Cualquier persona" y que la URL termine en /exec.',
        detail: err?.message,
      };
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
