export const SUCURSALES = [
  {
    code: 'JCR',
    shortName: 'Juan Carlos',
    name: 'JCR — Juan Carlos',
    aliases: ['JCR', 'JUAN CARLOS', 'J. CARLOS', 'J CARLOS'],
    color: '#10B981',
    badgeClass:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30',
  },
  {
    code: 'JAR',
    shortName: 'Javier',
    name: 'JAR — Javier',
    aliases: ['JAR', 'JAVIER'],
    color: '#06B6D4',
    badgeClass:
      'bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-400 dark:border-cyan-500/30',
  },
  {
    code: 'BV',
    shortName: 'Bernardo',
    name: 'BV — Bernardo',
    aliases: ['BV', 'BERNARDO'],
    color: '#F59E0B',
    badgeClass:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30',
  },
  {
    code: 'SJ',
    shortName: 'San Juan',
    name: 'SJ — San Juan',
    aliases: ['SJ', 'SAN JUAN'],
    color: '#8B5CF6',
    badgeClass:
      'bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-500/15 dark:text-violet-400 dark:border-violet-500/30',
  },
  {
    code: 'MAA',
    shortName: 'Martín Amiano',
    name: 'MAA — Martín Amiano',
    aliases: ['MAA', 'MARTIN AMIANO', 'MARTÍN AMIANO', 'M. AMIANO', 'AMIANO'],
    color: '#EC4899',
    badgeClass:
      'bg-pink-100 text-pink-800 border-pink-200 dark:bg-pink-500/15 dark:text-pink-400 dark:border-pink-500/30',
  },
];

export const getSucursalMeta = (code) =>
  SUCURSALES.find((s) => s.code === code) || {
    code: code || 'N/A',
    shortName: code || 'Sin asignar',
    name: code || 'Sin asignar',
    aliases: [],
    color: '#64748B',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30',
  };

/**
 * Normaliza el nombre/código de sucursal detectado por OCR a un código conocido si coincide.
 */
export function resolveSucursalCode(rawValue) {
  if (!rawValue) return null;
  const normalized = String(rawValue)
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  for (const suc of SUCURSALES) {
    if (suc.code === normalized) return suc.code;
    for (const alias of suc.aliases) {
      const cleanAlias = alias
        .toUpperCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      if (normalized === cleanAlias || normalized.includes(cleanAlias)) {
        return suc.code;
      }
    }
  }
  return null;
}

export const INITIAL_PRODUCTION_CONFIG = {
  goals: {
    selco: 800,
    jade: 8000,
    vertical: 800,
  },
  dailyCapacity: {
    selco: 40, // hojas / día
    jade: 400, // metros / día
    vertical: 35, // hojas / día
  },
};

export const RUBROS_INVENTARIO = [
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
 * Estado inicial 100% limpio (sin datos ficticios).
 */
export function buildEmptyAppState() {
  return {
    selcoOrders: [],
    jadeOrders: [],
    verticalOrders: [],
    productionDays: [],
    operarios: [],
    productionConfig: INITIAL_PRODUCTION_CONFIG,
    remitos: [],
    inventory: RUBROS_INVENTARIO.map((rubro) => ({
      id: rubro.id,
      nombre: rubro.nombre,
      sistemaDefault: rubro.sistemaDefault,
      items: [],
    })),
    inventoryLastUpdated: null,
  };
}
