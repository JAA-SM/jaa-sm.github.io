/**
 * Servicio optimizado para cargar y buscar en public/catalogo.json (miles de ítems)
 * Estructura esperada: [{ "code": "...", "description": "..." }]
 */

let cachedCatalog = null;
let loadPromise = null;

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Carga y pre-indexa public/catalogo.json una única vez en memoria.
 */
export async function loadCatalog() {
  if (cachedCatalog) return cachedCatalog;
  if (loadPromise) return loadPromise;

  const catalogUrl = `${import.meta.env.BASE_URL}catalogo.json`;

  loadPromise = fetch(catalogUrl)
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`No se pudo cargar ${catalogUrl} (HTTP ${res.status})`);
      }
      const raw = await res.json();
      if (!Array.isArray(raw)) {
        throw new Error('catalogo.json no tiene el formato de array esperado');
      }
      cachedCatalog = raw.map((item) => {
        const code = String(item.code ?? '').trim();
        const description = String(item.description ?? '').trim();
        const codeNorm = normalizeText(code);
        const descNorm = normalizeText(description);
        return {
          code,
          description,
          _codeNorm: codeNorm,
          _descNorm: descNorm,
          _fullNorm: `${codeNorm} ${descNorm}`,
        };
      });
      return cachedCatalog;
    })
    .catch((err) => {
      console.error('[catalogService] Error cargando catálogo:', err);
      loadPromise = null;
      return [];
    });

  return loadPromise;
}

/**
 * Busca coincidencias por código o descripción (soporta búsqueda multi-palabra).
 * Prioriza coincidencias exactas o prefijos de código y limita resultados para fluidez total.
 */
export function searchCatalogItems(catalog, query, limit = 18) {
  if (!Array.isArray(catalog) || !catalog.length) return [];
  const trimmed = normalizeText(query).trim();
  if (!trimmed) return [];

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const codeStarts = [];
  const otherMatches = [];

  for (let i = 0; i < catalog.length; i++) {
    const item = catalog[i];

    // Todos los tokens deben coincidir en código o descripción
    let matchesAll = true;
    for (let t = 0; t < tokens.length; t++) {
      if (!item._fullNorm.includes(tokens[t])) {
        matchesAll = false;
        break;
      }
    }
    if (!matchesAll) continue;

    if (item._codeNorm.startsWith(trimmed)) {
      codeStarts.push(item);
      if (codeStarts.length >= limit) break;
    } else if (otherMatches.length < limit) {
      otherMatches.push(item);
    }
  }

  return [...codeStarts, ...otherMatches].slice(0, limit);
}

/**
 * Busca un ítem exacto por código (insensible a mayúsculas/espacios).
 */
export function findExactByCode(catalog, code) {
  if (!Array.isArray(catalog) || !code) return null;
  const target = normalizeText(code).trim();
  if (!target) return null;
  return catalog.find((item) => item._codeNorm === target) || null;
}
