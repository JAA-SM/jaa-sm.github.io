export function parseDecimal(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (!value && value !== 0) return 0;
  const normalized = String(value).trim().replace(',', '.');
  const parsed = parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatDecimal(value, maxDecimals = 2) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(num);
}

export function formatDateShort(isoDate) {
  if (!isoDate) return '-';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0].slice(2)}`;
}

export function formatDateFull(isoDate) {
  if (!isoDate) return '-';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Convierte una fecha ISO (ej. "2026-12-07") en una etiqueta legible de jornada (ej. "lun 07/dic 26").
 */
export function formatIsoToDayLabel(isoDate) {
  if (!isoDate) return '';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return String(isoDate).trim();
  const [y, m, d] = parts;
  const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
  if (Number.isNaN(dateObj.getTime())) return String(isoDate).trim();
  const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const months = [
    'ene', 'feb', 'mar', 'abr', 'may', 'jun',
    'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
  ];
  return `${days[dateObj.getDay()]} ${String(d).padStart(2, '0')}/${months[Number(m) - 1]} ${String(y).slice(2)}`;
}

export function getMonthKey(isoDate) {
  if (!isoDate) return '';
  return String(isoDate).slice(0, 7); // YYYY-MM
}

export function getCurrentMonthKey() {
  return new Date().toISOString().slice(0, 7);
}

/**
 * Extrae YYYY-MM desde una etiqueta de jornada legible (ej. "jue 10/dic 26" -> "2026-12").
 */
export function parseDayLabelToMonthKey(dayLabel) {
  if (!dayLabel) return '';
  const match = String(dayLabel)
    .toLowerCase()
    .match(/(\d{1,2})\/([a-záéíóú]{3})\s+(\d{2,4})/);
  if (!match) return '';
  const monthNames = {
    ene: '01',
    feb: '02',
    mar: '03',
    abr: '04',
    may: '05',
    jun: '06',
    jul: '07',
    ago: '08',
    sep: '09',
    oct: '10',
    nov: '11',
    dic: '12',
  };
  const mm = monthNames[match[2]];
  if (!mm) return '';
  const yyyy = match[3].length === 2 ? `20${match[3]}` : match[3];
  return `${yyyy}-${mm}`;
}

/**
 * Determina el mes de producción (YYYY-MM) de un pedido según su fecha de programación de corte.
 * - Si tiene fecha/jornada programada -> devuelve el mes de esa jornada.
 * - Si aún está en "Pendientes sin programar" -> devuelve el mes actual.
 */
export function getProductionMonthKey(order, fallbackMonth = getCurrentMonthKey()) {
  if (!order) return fallbackMonth;
  if (order.programadoFechaIso) {
    const k = getMonthKey(order.programadoFechaIso);
    if (k) return k;
  }
  if (order.programadoDia) {
    const k = parseDayLabelToMonthKey(order.programadoDia);
    if (k) return k;
  }
  return fallbackMonth;
}

/**
 * Para Jade 240: hereda automáticamente el mes de programación de sus placas asociadas
 * (Selco SK2 o Cortadora Vertical). Si no tiene programación, usa el mes actual.
 */
export function getJadeProductionMonthKey(
  jadeOrder,
  plateOrders = [],
  fallbackMonth = getCurrentMonthKey()
) {
  if (!jadeOrder) return fallbackMonth;

  // 1. Buscar placa vinculada por orderGroupId (o por número + cliente)
  const linkedPlate = plateOrders.find(
    (p) =>
      (jadeOrder.orderGroupId && p.orderGroupId === jadeOrder.orderGroupId) ||
      (jadeOrder.numero &&
        p.numero === jadeOrder.numero &&
        p.cliente === jadeOrder.cliente)
  );

  if (linkedPlate && (linkedPlate.programadoFechaIso || linkedPlate.programadoDia)) {
    return getProductionMonthKey(linkedPlate, fallbackMonth);
  }

  // 2. Fallback a los campos propios del canto si ya fueron propagados
  return getProductionMonthKey(jadeOrder, fallbackMonth);
}

export function formatMonthLabel(monthKey) {
  if (!monthKey || monthKey === 'all') return 'Todos los meses';
  const [year, month] = monthKey.split('-');
  const months = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
  ];
  const mIdx = parseInt(month, 10) - 1;
  return `${months[mIdx] || month} ${year}`;
}

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function formatTimeAgo(isoString) {
  if (!isoString) return 'Hace instantes';
  try {
    const d = new Date(isoString);
    return d.toLocaleString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return isoString;
  }
}

/**
 * Formatea una fecha ISO (o DD/MM/AAAA manual) de control de inventario como { date: "14/12/2026", time: "02:55" }.
 */
export function formatControlTimestamp(rawValue) {
  if (!rawValue) return null;
  const clean = String(rawValue).trim();
  if (!clean) return null;

  // Soporte por si alguien escribió manualmente "19/12/2026" en Google Sheets
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(clean)) {
    return { date: clean, time: '' };
  }

  try {
    const d = new Date(clean);
    if (Number.isNaN(d.getTime())) return null;
    const date = d.toLocaleDateString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const time = d.toLocaleTimeString('es-AR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return { date, time };
  } catch {
    return null;
  }
}
