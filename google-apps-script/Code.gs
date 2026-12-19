/**
 * ============================================================================
 * MADERAS AMIANO — Backend Google Sheets (Google Apps Script)
 * ============================================================================
 * Cómo instalarlo (2 minutos):
 *   1. Abrí una planilla nueva en Google Sheets (ej. "Maderas Amiano - Base de Datos").
 *   2. Andá a Extensiones -> Apps Script.
 *   3. Borrá el contenido inicial y pegá TODO este archivo.
 *   4. Guardá (Ctrl + S).
 *   5. Hacé clic en "Implementar" -> "Nueva implementación":
 *        - Tipo: Aplicación web
 *        - Ejecutar como: Yo (tu cuenta)
 *        - Quién tiene acceso: Cualquier persona
 *   6. Autorizá los permisos y copiá la URL terminada en `/exec`.
 *   7. Pegá esa URL en tu `.env` como `VITE_SHEETS_WEBHOOK_URL=...` (y `VITE_DATA_PROVIDER=sheets`)
 *      o directamente en el botón "Sheets / Supabase" dentro de la app.
 * ============================================================================
 */

// Opcional: si querés proteger el endpoint con una clave secreta, escribila aquí
// y poné exactamente el mismo valor en VITE_SHEETS_API_TOKEN (o en el modal de la app).
var API_TOKEN = '';

var SHEETS_DEF = {
  PROD_SELCO: [
    'id',
    'orderGroupId',
    'ml',
    'ingreso',
    'vendedor',
    'cliente',
    'numero',
    'factura',
    'cant',
    'material',
    'desp',
    'ok',
    'sucursalReserva',
    'incompleto',
    'programadoDia',
    'programadoFechaIso',
    'estado',
    'operario',
    'ayudante',
    'etiquetado',
    'embalado',
    'observaciones',
  ],
  PROD_JADE: [
    'id',
    'orderGroupId',
    'ingreso',
    'programadoDia',
    'programadoFechaIso',
    'vendedor',
    'cliente',
    'numero',
    'factura',
    'cant',
    'material',
    'estado',
    'operario',
    'ayudante',
    'observaciones',
  ],
  PROD_VERTICAL: [
    'id',
    'orderGroupId',
    'ingreso',
    'programadoDia',
    'programadoFechaIso',
    'cliente',
    'vendedor',
    'numero',
    'factura',
    'cant',
    'material',
    'ctrl',
    'estado',
    'operario',
    'ayudante',
    'etiquetado',
    'embalado',
    'observaciones',
  ],
  PROD_CONFIG: ['clave', 'valor_json'],
  REMITOS: ['id', 'cliente', 'factura', 'fecha'],
  REMITOS_ITEMS: ['id', 'remitoId', 'codigo', 'cantidad', 'descripcion', 'contabilizar'],
  INVENTARIO: [
    'rubroId',
    'rubroNombre',
    'id',
    'codigo',
    'producto',
    'cantidad',
    'sistema',
    'contabilizado',
    'ultimoControl',
  ],
  METADATA: ['clave', 'valor'],
};

var RUBROS_BASE = [
  { id: 'adhesivos', nombre: 'ADHESIVOS', sistemaDefault: 'CONTROL 1/12' },
  { id: 'ench-chapad-fenol-terc', nombre: 'ENCH/CHAPAD/FENOL/TERC', sistemaDefault: 'CONTROL 2/12' },
  { id: 'placas', nombre: 'PLACAS', sistemaDefault: 'CONTROL 3/12' },
  { id: 'cantos', nombre: 'CANTOS', sistemaDefault: 'CONTROL 4/12' },
  { id: 'molduras', nombre: 'MOLDURAS', sistemaDefault: 'CONTROL 5/12' },
  { id: 'pisos', nombre: 'PISOS', sistemaDefault: 'CONTROL 6/12' },
  { id: 'herrajes', nombre: 'HERRAJES', sistemaDefault: 'CONTROL 7/12' },
  { id: 'lustres-cetol', nombre: 'LUSTRES/CETOL', sistemaDefault: 'CONTROL 8/12' },
  { id: 'pino-saligna-deck', nombre: 'PINO/SALIGNA/DECK', sistemaDefault: 'CONTROL 9/12' },
  { id: 'tornilleria', nombre: 'TORNILLERIA', sistemaDefault: 'CONTROL 10/12' },
  { id: 'herramientas', nombre: 'HERRAMIENTAS', sistemaDefault: 'CONTROL 11/12' },
  { id: 'varios', nombre: 'VARIOS', sistemaDefault: 'CONTROL 12/12' },
];

/**
 * Menú personalizado dentro de Google Sheets para inicializar pestañas con 1 clic.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Maderas Amiano')
    .addItem('Inicializar pestañas del sistema', 'initAllSheets')
    .addToUi();
}

/**
 * Crea automáticamente las 8 pestañas con encabezados formateados si aún no existen,
 * y agrega automáticamente cualquier columna nueva (ej. `ultimoControl` en INVENTARIO)
 * si la hoja ya existía de una versión anterior.
 */
function initAllSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEETS_DEF).forEach(function (sheetName) {
    var headers = SHEETS_DEF[sheetName];
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }
    if (sheet.getLastRow() === 0) {
      var range = sheet.getRange(1, 1, 1, headers.length);
      range.setValues([headers]);
      range
        .setFontWeight('bold')
        .setBackground('#0f172a')
        .setFontColor('#ffffff');
      sheet.setFrozenRows(1);
    } else {
      // Si la pestaña ya existía pero le faltan columnas nuevas (ej. ultimoControl), agregarlas al encabezado
      var currentLastCol = Math.max(1, sheet.getLastColumn());
      var existingHeaders = sheet.getRange(1, 1, 1, currentLastCol).getValues()[0].map(function (h) {
        return String(h || '').trim();
      });
      var missingHeaders = headers.filter(function (h) {
        return existingHeaders.indexOf(h) === -1;
      });
      if (missingHeaders.length > 0) {
        var startCol = existingHeaders.length + 1;
        var addRange = sheet.getRange(1, startCol, 1, missingHeaders.length);
        addRange.setValues([missingHeaders]);
        addRange
          .setFontWeight('bold')
          .setBackground('#0f172a')
          .setFontColor('#ffffff');
      }
    }
  });
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function isAuthorized(token) {
  if (!API_TOKEN) return true;
  return String(token || '') === String(API_TOKEN);
}

/**
 * GET ?action=ping | ?action=getAll
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    if (!isAuthorized(params.token)) {
      return jsonResponse({ ok: false, error: 'Token inválido' });
    }

    initAllSheets();
    var action = params.action || 'getAll';

    if (action === 'ping') {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      return jsonResponse({
        ok: true,
        spreadsheetName: ss.getName(),
        spreadsheetId: ss.getId(),
        serverTime: new Date().toISOString(),
      });
    }

    if (action === 'getAll') {
      var snapshot = readFullSnapshot();
      return jsonResponse({
        ok: true,
        data: snapshot,
        syncedAt: new Date().toISOString(),
      });
    }

    return jsonResponse({ ok: false, error: 'Acción GET desconocida: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/**
 * POST (Content-Type: text/plain;charset=utf-8 para evitar preflight CORS en navegadores)
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    initAllSheets();

    var rawBody = (e && e.postData && e.postData.contents) || '{}';
    var body = JSON.parse(rawBody);
    var incomingToken = body.token || (e && e.parameter && e.parameter.token) || '';

    if (!isAuthorized(incomingToken)) {
      return jsonResponse({ ok: false, error: 'Token inválido (verificá API_TOKEN)' });
    }

    var action = body.action || 'syncSnapshot';

    if (action === 'syncSnapshot' && body.payload) {
      var written = writeFullSnapshot(body.payload);
      return jsonResponse({
        ok: true,
        written: written,
        syncedAt: new Date().toISOString(),
      });
    }

    return jsonResponse({ ok: false, error: 'Acción POST desconocida: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (_) {}
  }
}

/* ============================================================================
 * Helpers de serialización segura (fechas ISO, booleanos, números)
 * ==========================================================================*/

function formatCellAsIsoDate(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(val).trim();
}

function formatCellAsIsoTimestamp(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return val.toISOString();
  }
  return String(val).trim();
}

function toBool(val) {
  if (typeof val === 'boolean') return val;
  var s = String(val || '').trim().toLowerCase();
  return s === 'true' || s === 'si' || s === 'sí' || s === '1';
}

function toNum(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  var n = parseFloat(String(val || '0').replace(',', '.'));
  return isNaN(n) ? 0 : n;
}

function toStr(val) {
  if (val === null || val === undefined) return '';
  return String(val);
}

function asText(val) {
  var s = toStr(val);
  return s ? "'" + s : '';
}

function readSheetObjects(sheetName) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return [];

  var lastCol = Math.max(sheet.getLastColumn(), SHEETS_DEF[sheetName].length);
  var actualHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h, idx) {
    var clean = String(h || '').trim();
    return clean || SHEETS_DEF[sheetName][idx] || ('col_' + idx);
  });

  var numRows = sheet.getLastRow() - 1;
  var values = sheet.getRange(2, 1, numRows, actualHeaders.length).getValues();
  var out = [];

  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    // Saltar filas completamente vacías
    var hasAny = row.some(function (cell) {
      return cell !== '' && cell !== null && cell !== undefined;
    });
    if (!hasAny) continue;

    var obj = {};
    for (var j = 0; j < actualHeaders.length; j++) {
      obj[actualHeaders[j]] = row[j];
    }
    out.push(obj);
  }
  return out;
}

function overwriteSheetRows(sheetName, rowsMatrix) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  var headers = SHEETS_DEF[sheetName];
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }

  sheet.clearContents();
  var headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setValues([headers]);
  headerRange
    .setFontWeight('bold')
    .setBackground('#0f172a')
    .setFontColor('#ffffff');
  sheet.setFrozenRows(1);

  if (rowsMatrix && rowsMatrix.length > 0) {
    // Usar formato texto plano en columnas de fecha/código para que Sheets no altere strings
    sheet
      .getRange(2, 1, rowsMatrix.length, headers.length)
      .setValues(rowsMatrix);
  }
}

/* ============================================================================
 * Lectura completa (Sheets -> React App)
 * ==========================================================================*/

function readFullSnapshot() {
  var selcoOrders = readSheetObjects('PROD_SELCO').map(function (r) {
    return {
      id: toStr(r.id),
      orderGroupId: toStr(r.orderGroupId),
      ml: toStr(r.ml || '-'),
      ingreso: formatCellAsIsoDate(r.ingreso),
      vendedor: toStr(r.vendedor),
      cliente: toStr(r.cliente),
      numero: toStr(r.numero),
      factura: toStr(r.factura || '-'),
      cant: toNum(r.cant),
      material: toStr(r.material),
      desp: toNum(r.desp),
      ok: toBool(r.ok),
      sucursalReserva: toStr(r.sucursalReserva || 'Pendiente'),
      incompleto: toBool(r.incompleto),
      programadoDia: toStr(r.programadoDia) || null,
      programadoFechaIso: formatCellAsIsoDate(r.programadoFechaIso) || null,
      estado: toBool(r.estado),
      operario: toStr(r.operario),
      ayudante: toStr(r.ayudante),
      etiquetado: toBool(r.etiquetado),
      embalado: toBool(r.embalado),
      observaciones: toStr(r.observaciones),
    };
  });

  var jadeOrders = readSheetObjects('PROD_JADE').map(function (r) {
    return {
      id: toStr(r.id),
      orderGroupId: toStr(r.orderGroupId),
      ingreso: formatCellAsIsoDate(r.ingreso),
      programadoDia: toStr(r.programadoDia) || null,
      programadoFechaIso: formatCellAsIsoDate(r.programadoFechaIso) || null,
      vendedor: toStr(r.vendedor),
      cliente: toStr(r.cliente),
      numero: toStr(r.numero),
      factura: toStr(r.factura || '-'),
      cant: toNum(r.cant),
      material: toStr(r.material),
      estado: toBool(r.estado),
      operario: toStr(r.operario),
      ayudante: toStr(r.ayudante),
      observaciones: toStr(r.observaciones),
    };
  });

  var verticalOrders = readSheetObjects('PROD_VERTICAL').map(function (r) {
    return {
      id: toStr(r.id),
      orderGroupId: toStr(r.orderGroupId),
      ingreso: formatCellAsIsoDate(r.ingreso),
      programadoDia: toStr(r.programadoDia) || null,
      programadoFechaIso: formatCellAsIsoDate(r.programadoFechaIso) || null,
      cliente: toStr(r.cliente),
      vendedor: toStr(r.vendedor),
      numero: toStr(r.numero),
      factura: toStr(r.factura || '-'),
      cant: toNum(r.cant),
      material: toStr(r.material),
      ctrl: toBool(r.ctrl),
      estado: toBool(r.estado),
      operario: toStr(r.operario),
      ayudante: toStr(r.ayudante),
      etiquetado: toBool(r.etiquetado),
      embalado: toBool(r.embalado),
      observaciones: toStr(r.observaciones),
    };
  });

  // Configuración de Producción (días, operarios, metas)
  var configMap = {};
  readSheetObjects('PROD_CONFIG').forEach(function (r) {
    try {
      configMap[toStr(r.clave)] = JSON.parse(toStr(r.valor_json));
    } catch (_) {}
  });

  var productionDays = Array.isArray(configMap.productionDays) ? configMap.productionDays : [];
  var operarios = Array.isArray(configMap.operarios) ? configMap.operarios : [];
  var productionConfig = configMap.productionConfig || {
    goals: { selco: 800, jade: 8000, vertical: 800 },
    dailyCapacity: { selco: 40, jade: 400, vertical: 35 },
  };

  // Remitos + Ítems
  var itemsByRemito = {};
  readSheetObjects('REMITOS_ITEMS').forEach(function (it) {
    var rid = toStr(it.remitoId);
    if (!itemsByRemito[rid]) itemsByRemito[rid] = [];
    itemsByRemito[rid].push({
      id: toStr(it.id),
      codigo: toStr(it.codigo),
      cantidad: toNum(it.cantidad),
      descripcion: toStr(it.descripcion),
      contabilizar: toBool(it.contabilizar),
    });
  });

  var remitos = readSheetObjects('REMITOS').map(function (r) {
    var rid = toStr(r.id);
    return {
      id: rid,
      cliente: toStr(r.cliente),
      factura: toStr(r.factura),
      fecha: formatCellAsIsoDate(r.fecha),
      items: itemsByRemito[rid] || [],
    };
  });

  // Inventario (siempre preservando los 12 rubros base y fecha de último control)
  var invByRubro = {};
  readSheetObjects('INVENTARIO').forEach(function (it) {
    var rubroId = toStr(it.rubroId);
    if (!invByRubro[rubroId]) invByRubro[rubroId] = [];
    var checkedTs =
      formatCellAsIsoTimestamp(it.ultimoControl || it.lastCheckedAt || it.lastControlAt) || null;
    invByRubro[rubroId].push({
      id: toStr(it.id),
      codigo: toStr(it.codigo),
      producto: toStr(it.producto),
      cantidad: toNum(it.cantidad),
      sistema: toStr(it.sistema),
      contabilizado: toBool(it.contabilizado),
      lastCheckedAt: checkedTs,
      ultimoControl: checkedTs,
    });
  });

  var inventory = RUBROS_BASE.map(function (rubro) {
    return {
      id: rubro.id,
      nombre: rubro.nombre,
      sistemaDefault: rubro.sistemaDefault,
      items: invByRubro[rubro.id] || [],
    };
  });

  // Metadata
  var metaMap = {};
  readSheetObjects('METADATA').forEach(function (r) {
    metaMap[toStr(r.clave)] = toStr(r.valor);
  });

  return {
    selcoOrders: selcoOrders,
    jadeOrders: jadeOrders,
    verticalOrders: verticalOrders,
    productionDays: productionDays,
    operarios: operarios,
    productionConfig: productionConfig,
    remitos: remitos,
    inventory: inventory,
    inventoryLastUpdated: metaMap.inventoryLastUpdated || null,
  };
}

/* ============================================================================
 * Escritura completa (React App -> Sheets)
 * ==========================================================================*/

function writeFullSnapshot(data) {
  var selcoRows = (data.selcoOrders || []).map(function (r) {
    return [
      toStr(r.id),
      toStr(r.orderGroupId),
      toStr(r.ml || '-'),
      asText(r.ingreso),
      toStr(r.vendedor),
      toStr(r.cliente),
      asText(r.numero),
      toStr(r.factura || '-'),
      toNum(r.cant),
      toStr(r.material),
      toNum(r.desp),
      Boolean(r.ok),
      toStr(r.sucursalReserva || 'Pendiente'),
      Boolean(r.incompleto),
      toStr(r.programadoDia || ''),
      asText(r.programadoFechaIso),
      Boolean(r.estado),
      toStr(r.operario || ''),
      toStr(r.ayudante || ''),
      Boolean(r.etiquetado),
      Boolean(r.embalado),
      toStr(r.observaciones || ''),
    ];
  });
  overwriteSheetRows('PROD_SELCO', selcoRows);

  var jadeRows = (data.jadeOrders || []).map(function (r) {
    return [
      toStr(r.id),
      toStr(r.orderGroupId),
      asText(r.ingreso),
      toStr(r.programadoDia || ''),
      asText(r.programadoFechaIso),
      toStr(r.vendedor),
      toStr(r.cliente),
      asText(r.numero),
      toStr(r.factura || '-'),
      toNum(r.cant),
      toStr(r.material),
      Boolean(r.estado),
      toStr(r.operario || ''),
      toStr(r.ayudante || ''),
      toStr(r.observaciones || ''),
    ];
  });
  overwriteSheetRows('PROD_JADE', jadeRows);

  var verticalRows = (data.verticalOrders || []).map(function (r) {
    return [
      toStr(r.id),
      toStr(r.orderGroupId),
      asText(r.ingreso),
      toStr(r.programadoDia || ''),
      asText(r.programadoFechaIso),
      toStr(r.cliente),
      toStr(r.vendedor),
      asText(r.numero),
      toStr(r.factura || '-'),
      toNum(r.cant),
      toStr(r.material),
      Boolean(r.ctrl),
      Boolean(r.estado),
      toStr(r.operario || ''),
      toStr(r.ayudante || ''),
      Boolean(r.etiquetado),
      Boolean(r.embalado),
      toStr(r.observaciones || ''),
    ];
  });
  overwriteSheetRows('PROD_VERTICAL', verticalRows);

  var configRows = [
    ['productionDays', JSON.stringify(data.productionDays || [])],
    ['operarios', JSON.stringify(data.operarios || [])],
    [
      'productionConfig',
      JSON.stringify(
        data.productionConfig || {
          goals: { selco: 800, jade: 8000, vertical: 800 },
          dailyCapacity: { selco: 40, jade: 400, vertical: 35 },
        }
      ),
    ],
  ];
  overwriteSheetRows('PROD_CONFIG', configRows);

  var remitoRows = [];
  var remitoItemRows = [];
  (data.remitos || []).forEach(function (rem) {
    remitoRows.push([
      toStr(rem.id),
      toStr(rem.cliente),
      toStr(rem.factura),
      asText(rem.fecha),
    ]);
    (rem.items || []).forEach(function (it) {
      remitoItemRows.push([
        toStr(it.id),
        toStr(rem.id),
        asText(it.codigo),
        toNum(it.cantidad),
        toStr(it.descripcion),
        Boolean(it.contabilizar),
      ]);
    });
  });
  overwriteSheetRows('REMITOS', remitoRows);
  overwriteSheetRows('REMITOS_ITEMS', remitoItemRows);

  var invRows = [];
  (data.inventory || []).forEach(function (rubro) {
    (rubro.items || []).forEach(function (it) {
      var ts = it.lastCheckedAt || it.ultimoControl || it.lastControlAt || '';
      invRows.push([
        toStr(rubro.id),
        toStr(rubro.nombre),
        toStr(it.id),
        asText(it.codigo),
        toStr(it.producto),
        toNum(it.cantidad),
        toStr(it.sistema),
        Boolean(it.contabilizado),
        asText(ts),
      ]);
    });
  });
  overwriteSheetRows('INVENTARIO', invRows);

  var metaRows = [
    ['inventoryLastUpdated', toStr(data.inventoryLastUpdated || '')],
    ['lastSyncedAt', new Date().toISOString()],
    ['version', '2'],
  ];
  overwriteSheetRows('METADATA', metaRows);

  return {
    selco: selcoRows.length,
    jade: jadeRows.length,
    vertical: verticalRows.length,
    remitos: remitoRows.length,
    remitosItems: remitoItemRows.length,
    inventario: invRows.length,
  };
}
