/**
 * ============================================================================
 * Servicio Blindado de Lectura de Documentos (Órdenes de Corte y Remitos)
 * ============================================================================
 * - Compresión automática en <canvas> (máx. 1600px ancho, JPEG 0.85)
 * - Cadena de respaldo de modelos con fallback silencioso
 * - Hasta 2 reintentos automáticos con backoff (1.5s y 3s) por modelo saturado
 * - Mensajes de error limpios en español (nunca expone texto crudo en inglés)
 */

const MODEL_FALLBACK_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-2.5-flash-lite',
];

const RETRY_DELAYS_MS = [1500, 3000];
const MAX_IMAGE_DIMENSION = 1600;
const JPEG_QUALITY = 0.8;

const FRIENDLY_SATURATED_MSG =
  'El servicio de lectura está temporalmente saturado. Podés reintentar en unos segundos o cargar los datos manualmente.';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function isPdfFile(file) {
  if (!file) return false;
  const type = String(file.type || '').toLowerCase();
  const name = String(file.name || '').toLowerCase();
  return type === 'application/pdf' || name.endsWith('.pdf');
}

export function isImageFile(file) {
  if (!file) return false;
  const type = String(file.type || '').toLowerCase();
  const name = String(file.name || '').toLowerCase();
  return (
    type.startsWith('image/') ||
    /\.(jpe?g|png|webp|heic|heif|bmp|gif)$/i.test(name)
  );
}

function rawFileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      const mimeType =
        file.type || (isPdfFile(file) ? 'application/pdf' : 'image/jpeg');
      resolve({ base64, mimeType });
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Comprime imágenes en el navegador usando <canvas> antes de enviarlas a la API:
 * - Si el archivo es un PDF (o no es imagen), lo devuelve tal cual sin comprimir.
 * - Si es imagen (image/*): redimensiona manteniendo proporción para que el lado
 *   más largo no supere 1600px y exporta en image/jpeg calidad 0.8.
 */
export async function compressImage(
  file,
  maxDimension = MAX_IMAGE_DIMENSION,
  quality = JPEG_QUALITY
) {
  if (!file) return null;

  // PDFs u otros archivos no-imagen pasan intactos sin comprimir
  if (isPdfFile(file) || !isImageFile(file)) {
    return rawFileToBase64(file);
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return rawFileToBase64(file);
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let targetWidth = img.naturalWidth || img.width;
        let targetHeight = img.naturalHeight || img.height;
        const longestSide = Math.max(targetWidth, targetHeight);

        if (longestSide > maxDimension) {
          const scale = maxDimension / longestSide;
          targetWidth = Math.max(1, Math.round(targetWidth * scale));
          targetHeight = Math.max(1, Math.round(targetHeight * scale));
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          rawFileToBase64(file).then(resolve).catch(() => resolve(null));
          return;
        }

        // Fondo blanco para evitar fondos negros si la imagen original tiene transparencia
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const commaIdx = dataUrl.indexOf(',');
        const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

        URL.revokeObjectURL(objectUrl);
        resolve({ base64, mimeType: 'image/jpeg' });
      } catch {
        URL.revokeObjectURL(objectUrl);
        rawFileToBase64(file).then(resolve).catch(() => resolve(null));
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      rawFileToBase64(file).then(resolve).catch(() => resolve(null));
    };

    img.src = objectUrl;
  });
}

/**
 * Convierte DD/MM/AAAA o DD/MM/AA a YYYY-MM-DD para <input type="date">.
 */
export function ddmmyyyyToIso(dateStr) {
  if (!dateStr) return new Date().toISOString().slice(0, 10);
  const clean = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;

  const match = clean.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (!match) return new Date().toISOString().slice(0, 10);

  const dd = match[1].padStart(2, '0');
  const mm = match[2].padStart(2, '0');
  let yyyy = match[3];
  if (yyyy.length === 2) {
    yyyy = `20${yyyy}`;
  }
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Limpia prefijos como "FACT", "FACT.", "FACTURA" del número de factura.
 */
function cleanFactura(raw) {
  if (!raw) return '';
  return String(raw)
    .replace(/^\s*(FACTURA|FACT\.?|N[°º]?\.?\s*FACT\.?)\s*[:\-]?\s*/i, '')
    .trim();
}

const ORDER_EXTRACTION_PROMPT = `Eres un experto en lectura OCR de formularios impresos "Orden de corte" de Maderas Amiano (Argentina).
Analiza la imagen adjunta y devuelve EXCLUSIVAMENTE un objeto JSON puro (sin texto adicional, sin markdown, sin comentarios) con esta estructura exacta:

{
  "cliente": "string (campo 'Cliente/Tel' completo, incluyendo teléfono si figura)",
  "fecha": "string (fecha en esquina superior derecha en formato DD/MM/AAAA)",
  "nro_orden": "string (campo 'N° CORTE SM' o 'Nro.')",
  "factura": "string (campo 'FACTURA', SIN la palabra 'FACT' ni 'FACTURA', dejando ej. 'B 122-30285')",
  "sucursal": "string (código mapeado desde el campo 'Sucursal' de la parte superior: MARTIN AMIANO -> MAA, JUAN CARLOS -> JCR, JAVIER -> JAR, BERNARDO -> BV, SAN JUAN -> SJ)",
  "placas": [
    { "cantidad": "string o número (admite decimales como 0.5, 1.5, 0.25)", "material": "string" }
  ],
  "cantos": [
    { "cantidad": "string o número (metros lineales)", "material": "string" }
  ],
  "etiquetado": true,
  "embalado": false,
  "observaciones": "string (texto de la caja inferior 'OBSERVACIONES')"
}

REGLAS CRÍTICAS:
1. IGNORA POR COMPLETO la columna derecha titulada "RESERVADAS/SUCURSAL" o "RESERVADAS". Nunca pongas datos de esa columna en "sucursal" ni en los materiales.
2. En "sucursal", lee el campo "Sucursal" de la cabecera superior y mapéalo SIEMPRE al código correspondiente:
   - "MARTIN AMIANO" / "MARTÍN AMIANO" / "M. AMIANO" -> "MAA"
   - "JUAN CARLOS" / "J. CARLOS" -> "JCR"
   - "JAVIER" -> "JAR"
   - "BERNARDO" -> "BV"
   - "SAN JUAN" -> "SJ"
   Si ya figura uno de estos códigos (JCR, JAR, BV, SJ, MAA), devuélvelo tal cual.
3. En "factura", elimina siempre prefijos como "FACT", "FACT.", "FC" o "FACTURA". Ejemplo: si dice "FACT B 122-30285", devuelve "B 122-30285".
4. En "placas", incluye únicamente filas con datos reales de la tabla superior de placas/tableros (omite filas vacías).
5. En "cantos", incluye únicamente filas con datos reales de la tabla "PEGADO DE CANTOS" (omite filas vacías).
6. En "etiquetado" y "embalado", devuelve true si está marcada/tildada/rodeada la opción "Sí"/"SI", y false si está marcada "No" o ninguna.
7. Si algún campo está vacío o ilegible, devuelve "" (o [] para arrays, false para booleanos).`;

const REMITO_EXTRACTION_PROMPT = `Eres un experto en lectura OCR de remitos y facturas impresas de Maderas Amiano (Argentina).
Analiza la imagen adjunta del remito/comprobante y devuelve EXCLUSIVAMENTE un objeto JSON puro (sin texto adicional, sin markdown, sin comentarios) con esta estructura exacta:

{
  "cliente": "string (nombre del cliente; si aparece alguna referencia a Selco, N° de orden o corte junto al cliente, consérvala)",
  "factura": "string (número de factura o remito, ej. 'B 122-35251', sin la palabra 'FACT' o 'FACTURA')",
  "fecha": "string (fecha del documento en formato YYYY-MM-DD)",
  "productos": [
    {
      "codigo": "string (código de artículo/producto exacto tal como aparece)",
      "cantidad": "string o número (cantidad despachada o reservada, admite decimales)",
      "descripcion": "string (descripción del producto)"
    }
  ]
}

REGLAS CRÍTICAS:
1. En "cliente", conserva cualquier referencia útil a Selco o N° de orden si figura junto al nombre del cliente.
2. En "factura", limpia prefijos como "FACT", "FACT.", "FACTURA" dejando el comprobante limpio (ej. "B 122-35251").
3. En "fecha", convierte la fecha del documento al formato estricto YYYY-MM-DD (ej. 07/12/2026 -> "2026-12-07").
4. En "productos", extrae únicamente las líneas reales de artículos (omite filas vacías, encabezados, subtotales o totales).
5. Si algún campo está vacío o ilegible, devuelve "" (o [] para productos).`;

export function hasGeminiApiKey() {
  const key = import.meta.env.VITE_GEMINI_API_KEY;
  return Boolean(key && String(key).trim().length > 0);
}

function classifyApiError(status, rawMessage = '') {
  const msg = String(rawMessage || '').toLowerCase();

  // Error de clave inválida (no tiene sentido reintentar otros modelos)
  if (
    status === 401 ||
    (status === 400 && (msg.includes('api key') || msg.includes('api_key'))) ||
    (status === 403 && (msg.includes('api key') || msg.includes('permission')))
  ) {
    return 'auth';
  }

  // Modelo no disponible / retirado -> pasar de inmediato al siguiente modelo
  if (
    status === 404 ||
    msg.includes('not available') ||
    msg.includes('no longer available') ||
    msg.includes('not found') ||
    msg.includes('deprecated') ||
    msg.includes('is not supported')
  ) {
    return 'model_unavailable';
  }

  // Saturación / cuota / alta demanda / errores transitorios de servidor -> reintentar y luego fallback
  if (
    status === 503 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 504 ||
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('unavailable') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('try again')
  ) {
    return 'transient';
  }

  // Cualquier otro error -> permitir fallback al siguiente modelo
  return 'transient';
}

async function callSingleModel({ model, apiKey, promptText, base64Data, mimeType }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: promptText },
            {
              inline_data: {
                mime_type: mimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const rawMsg = payload?.error?.message || `HTTP ${response.status}`;
    const kind = classifyApiError(response.status, rawMsg);
    const err = new Error(rawMsg);
    err.kind = kind;
    err.status = response.status;
    throw err;
  }

  const rawText = payload?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || '')
    .join('')
    .trim();

  if (!rawText) {
    const err = new Error('empty_response');
    err.kind = 'transient';
    throw err;
  }

  const jsonClean = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(jsonClean);
  } catch {
    const err = new Error('invalid_json');
    err.kind = 'invalid_json';
    throw err;
  }
}

async function requestStructuredJsonFromImage(file, promptText, onStatusChange) {
  const notify = (text) => {
    if (typeof onStatusChange === 'function') onStatusChange(text);
  };

  const apiKey = String(import.meta.env.VITE_GEMINI_API_KEY || '').trim();

  if (!apiKey) {
    const err = new Error(
      'Falta configurar VITE_GEMINI_API_KEY en el archivo .env en la raíz del proyecto.'
    );
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  if (!file) {
    throw new Error('Subí primero una foto o imagen del documento.');
  }

  // 1. Si es imagen, comprimir en el navegador (<canvas> máx 1600px lado mayor, JPEG 0.8); si es PDF, pasa directo
  notify(isPdfFile(file) ? 'Preparando PDF...' : 'Optimizando imagen...');
  const prepared = await compressImage(file);
  if (!prepared?.base64) {
    throw new Error('No se pudo procesar el archivo seleccionado. Probá con otra foto o PDF.');
  }

  const { base64: base64Data, mimeType } = prepared;

  // 2. Recorrer la cadena de respaldo de modelos con hasta 2 reintentos (1.5s y 3s)
  let hadInvalidJson = false;

  for (let mIdx = 0; mIdx < MODEL_FALLBACK_CHAIN.length; mIdx += 1) {
    const model = MODEL_FALLBACK_CHAIN[mIdx];

    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
      if (mIdx === 0 && attempt === 0) {
        notify('Procesando documento...');
      } else {
        notify('Reintentando conexión...');
      }

      try {
        return await callSingleModel({
          model,
          apiKey,
          promptText,
          base64Data,
          mimeType,
        });
      } catch (err) {
        // Error de autenticación: cortar inmediatamente con aviso claro en español
        if (err?.kind === 'auth') {
          const authErr = new Error(
            'La clave configurada en .env no es válida o no tiene permisos activos.'
          );
          authErr.retryable = false;
          throw authErr;
        }

        // Modelo no disponible / 404: saltar inmediatamente al siguiente modelo
        if (err?.kind === 'model_unavailable') {
          break;
        }

        // JSON malformado: probar siguiente modelo si queda alguno
        if (err?.kind === 'invalid_json') {
          hadInvalidJson = true;
          break;
        }

        // Saturación / 503 / 429 / error de red: esperar 1.5s y luego 3s antes de pasar al siguiente modelo
        if (attempt < RETRY_DELAYS_MS.length) {
          notify('Reintentando conexión...');
          await sleep(RETRY_DELAYS_MS[attempt]);
          continue;
        }

        // Se agotaron los reintentos para este modelo -> continuar con el siguiente modelo en la cadena
        break;
      }
    }
  }

  // 3. Si todos los modelos y reintentos fallaron -> mensaje limpio en español
  const finalError = new Error(
    hadInvalidJson
      ? 'No pudimos interpretar con claridad la foto. Probá reintentar con una imagen más nítida o cargar los datos manualmente.'
      : FRIENDLY_SATURATED_MSG
  );
  finalError.retryable = true;
  throw finalError;
}

export async function analyzeOrderImageWithGemini(file, options = {}) {
  const parsed = await requestStructuredJsonFromImage(
    file,
    ORDER_EXTRACTION_PROMPT,
    options.onStatusChange
  );

  const placas = Array.isArray(parsed.placas)
    ? parsed.placas
        .filter((p) => p && (p.material || p.cantidad))
        .map((p) => ({
          cantidad: String(p.cantidad ?? '').trim(),
          material: String(p.material ?? '').trim(),
        }))
    : [];

  const cantos = Array.isArray(parsed.cantos)
    ? parsed.cantos
        .filter((c) => c && (c.material || c.cantidad))
        .map((c) => ({
          cantidad: String(c.cantidad ?? '').trim(),
          material: String(c.material ?? '').trim(),
        }))
    : [];

  return {
    cliente: String(parsed.cliente ?? '').trim(),
    fecha: String(parsed.fecha ?? '').trim(),
    fechaIso: ddmmyyyyToIso(parsed.fecha),
    nro_orden: String(parsed.nro_orden ?? '').trim(),
    factura: cleanFactura(parsed.factura),
    sucursal: String(parsed.sucursal ?? '').trim(),
    placas,
    cantos,
    etiquetado: Boolean(parsed.etiquetado),
    embalado: Boolean(parsed.embalado),
    observaciones: String(parsed.observaciones ?? '').trim(),
  };
}

export async function analyzeRemitoImage(file, options = {}) {
  const parsed = await requestStructuredJsonFromImage(
    file,
    REMITO_EXTRACTION_PROMPT,
    options.onStatusChange
  );

  const productos = Array.isArray(parsed.productos)
    ? parsed.productos
        .filter((p) => p && (p.codigo || p.descripcion || p.cantidad))
        .map((p) => ({
          codigo: String(p.codigo ?? '').trim(),
          cantidad: String(p.cantidad ?? '1').trim() || '1',
          descripcion: String(p.descripcion ?? '').trim(),
        }))
    : [];

  return {
    cliente: String(parsed.cliente ?? '').trim(),
    factura: cleanFactura(parsed.factura),
    fecha: ddmmyyyyToIso(parsed.fecha),
    productos,
  };
}
