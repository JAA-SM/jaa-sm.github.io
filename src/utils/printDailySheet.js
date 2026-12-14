import { formatDecimal, formatDateShort, parseDecimal } from './formatters';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getVendorPrintBg(code) {
  switch (String(code || '').toUpperCase()) {
    case 'JAR':
      return '#cccccc';
    case 'JCR':
      return '#ff9900';
    case 'BV':
      return '#fde68a';
    case 'SJ':
      return '#ddd6fe';
    case 'MAA':
      return '#fbcfe8';
    default:
      return '#ffffff';
  }
}

/**
 * Genera e imprime la Planilla Diaria de Taller (A4 apaisado) en un iframe oculto
 * sin alterar la interfaz Dark Mode en pantalla.
 */
export function printDailyProductionSheet({
  machine, // 'selco' | 'vertical'
  dayLabel,
  orders = [],
}) {
  const isSelco = machine === 'selco';
  const machineTitle = isSelco ? 'SELCO SK2' : 'CORTADORA VERTICAL';
  const logoUrl = new URL(`${import.meta.env.BASE_URL}logo-amiano.png`, window.location.href).href;

  const totalPlacas = orders.reduce((acc, r) => acc + parseDecimal(r.cant), 0);
  const totalDesp = isSelco
    ? orders.reduce((acc, r) => acc + parseDecimal(r.desp), 0)
    : 0;

  const blankRowsCount = 4;
  const colCount = isSelco ? 11 : 9;

  const tableHeaders = isSelco
    ? `
      <th style="width: 5%;">ML</th>
      <th style="width: 6.5%;">Ingreso</th>
      <th style="width: 6.5%;">Vendedor</th>
      <th style="width: 17%;">Cliente</th>
      <th style="width: 5.5%;">N°</th>
      <th style="width: 10%;">Factura</th>
      <th style="width: 5%;">Cant</th>
      <th style="width: 24.5%;">Material</th>
      <th style="width: 5%;">Desp</th>
      <th style="width: 4%;">OK</th>
      <th style="width: 11%;">SUCURSAL/RESERVA</th>
    `
    : `
      <th style="width: 7%;">Ingreso</th>
      <th style="width: 7%;">Vendedor</th>
      <th style="width: 19%;">Cliente</th>
      <th style="width: 6%;">N°</th>
      <th style="width: 11%;">Factura</th>
      <th style="width: 6%;">Cant</th>
      <th style="width: 24%;">Material</th>
      <th style="width: 5%;">CTRL</th>
      <th style="width: 15%;">OBSERVACIONES</th>
    `;

  const dataRowsHtml = orders
    .map((row) => {
      const vendorCode = String(row.vendedor || '').toUpperCase();
      const vendorBg = getVendorPrintBg(vendorCode);
      const isDone = Boolean(isSelco ? row.ok || row.estado : row.ctrl || row.estado);
      const checkMark = isDone ? '&#10003;' : '';

      if (isSelco) {
        return `
          <tr>
            <td class="center">${escapeHtml(row.ml && row.ml !== '-' ? row.ml : '')}</td>
            <td class="center">${escapeHtml(formatDateShort(row.ingreso))}</td>
            <td class="center bold" style="background-color: ${vendorBg}; color: #000000;">${escapeHtml(vendorCode)}</td>
            <td class="left">${escapeHtml(row.cliente)}</td>
            <td class="center bold">${escapeHtml(row.numero)}</td>
            <td class="center">${escapeHtml(row.factura && row.factura !== '-' ? row.factura : '')}</td>
            <td class="center bold">${escapeHtml(formatDecimal(row.cant))}</td>
            <td class="left">${escapeHtml(row.material)}</td>
            <td class="center">${escapeHtml(row.desp ? formatDecimal(row.desp) : '')}</td>
            <td class="center bold">${checkMark}</td>
            <td class="left"></td>
          </tr>
        `;
      }

      return `
        <tr>
          <td class="center">${escapeHtml(formatDateShort(row.ingreso))}</td>
          <td class="center bold" style="background-color: ${vendorBg}; color: #000000;">${escapeHtml(vendorCode)}</td>
          <td class="left">${escapeHtml(row.cliente)}</td>
          <td class="center bold">${escapeHtml(row.numero)}</td>
          <td class="center">${escapeHtml(row.factura && row.factura !== '-' ? row.factura : '')}</td>
          <td class="center bold">${escapeHtml(formatDecimal(row.cant))}</td>
          <td class="left">${escapeHtml(row.material)}</td>
          <td class="center bold">${checkMark}</td>
          <td class="left">${escapeHtml(row.observaciones || '')}</td>
        </tr>
      `;
    })
    .join('');

  const blankRowsHtml = Array.from({ length: blankRowsCount })
    .map(() => {
      const emptyCells = Array.from({ length: colCount })
        .map(() => '<td>&nbsp;</td>')
        .join('');
      return `<tr class="blank-row">${emptyCells}</tr>`;
    })
    .join('');

  const totalsRowHtml = isSelco
    ? `
      <div class="header-totals selco-totals">
        <div class="totals-label">Cantidad de placas</div>
        <div class="totals-value">${escapeHtml(formatDecimal(totalPlacas))}</div>
        <div class="totals-value">${escapeHtml(formatDecimal(totalDesp))}</div>
      </div>
    `
    : `
      <div class="header-totals vertical-totals">
        <div class="totals-label">Cantidad de placas</div>
        <div class="totals-value">${escapeHtml(formatDecimal(totalPlacas))}</div>
      </div>
    `;

  const html = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <title>Planilla ${escapeHtml(machineTitle)} - ${escapeHtml(dayLabel)}</title>
    <style>
      @page {
        size: A4 landscape;
        margin: 10mm;
      }

      * {
        box-sizing: border-box;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      html, body {
        margin: 0;
        padding: 0;
        background: #ffffff !important;
        color: #000000 !important;
        font-family: Arial, Helvetica, 'Liberation Sans', sans-serif;
        font-size: 10.5px;
        line-height: 1.25;
      }

      .sheet {
        width: 100%;
      }

      /* Encabezado 2 bloques con borde negro */
      .header-box {
        display: flex;
        width: 100%;
        border: 1px solid #000000;
        margin-bottom: 8px;
      }

      .header-left {
        width: 45%;
        border-right: 1px solid #000000;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 8px 14px;
        min-height: 92px;
      }

      .header-logo {
        max-height: 76px;
        max-width: 92%;
        object-fit: contain;
        display: block;
      }

      .logo-fallback {
        display: none;
        font-size: 22px;
        font-weight: 800;
        letter-spacing: 0.4px;
        text-transform: uppercase;
        color: #000000;
        text-align: center;
      }

      .header-right {
        width: 55%;
        display: flex;
        flex-direction: column;
      }

      .header-row {
        display: flex;
        align-items: center;
        justify-content: center;
        text-align: center;
        border-bottom: 1px solid #000000;
        padding: 5px 10px;
      }

      .machine-title {
        font-size: 20px;
        font-weight: 800;
        letter-spacing: 0.8px;
        flex: 1;
      }

      .day-title {
        font-size: 18px;
        font-weight: 700;
        flex: 1;
      }

      .header-totals {
        display: grid;
        flex: 1;
        min-height: 28px;
      }

      .header-totals.selco-totals {
        grid-template-columns: 52% 24% 24%;
      }

      .header-totals.vertical-totals {
        grid-template-columns: 65% 35%;
      }

      .totals-label,
      .totals-value {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 4px 8px;
        font-size: 13px;
        font-weight: 700;
      }

      .totals-label {
        border-right: 1px solid #000000;
        color: #000000;
      }

      .totals-value {
        color: #cc0000;
        font-size: 15px;
        font-weight: 800;
      }

      .selco-totals .totals-value:first-of-type {
        border-right: 1px solid #000000;
      }

      /* Tabla principal de pedidos */
      table.orders-table {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
      }

      table.orders-table th,
      table.orders-table td {
        border: 1px solid #000000;
        padding: 4px 5px;
        vertical-align: middle;
        word-wrap: break-word;
        overflow-wrap: break-word;
      }

      table.orders-table thead th {
        background-color: #d9d9d9 !important;
        color: #000000 !important;
        font-weight: 700;
        text-align: center;
        font-size: 10px;
        padding: 5px 4px;
      }

      table.orders-table tbody td {
        font-size: 10px;
        height: 24px;
      }

      table.orders-table tbody tr.blank-row td {
        height: 25px;
      }

      .center {
        text-align: center;
      }

      .left {
        text-align: left;
      }

      .bold {
        font-weight: 700;
      }
    </style>
  </head>
  <body>
    <div class="sheet">
      <div class="header-box">
        <div class="header-left">
          <img
            id="amiano-logo"
            class="header-logo"
            src="${escapeHtml(logoUrl)}"
            alt="Maderas Amiano S.A."
            onerror="this.style.display='none'; document.getElementById('amiano-fallback').style.display='block';"
          />
          <div id="amiano-fallback" class="logo-fallback">Maderas Amiano S.A.</div>
        </div>
        <div class="header-right">
          <div class="header-row machine-title">${escapeHtml(machineTitle)}</div>
          <div class="header-row day-title">${escapeHtml(dayLabel)}</div>
          ${totalsRowHtml}
        </div>
      </div>

      <table class="orders-table">
        <thead>
          <tr>${tableHeaders}</tr>
        </thead>
        <tbody>
          ${dataRowsHtml}
          ${blankRowsHtml}
        </tbody>
      </table>
    </div>
  </body>
</html>`;

  // Crear iframe invisible para imprimir sin afectar la interfaz Dark Mode ni el CSS global
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';

  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentWindow?.document;
  if (!iframeDoc) {
    document.body.removeChild(iframe);
    return;
  }

  let printed = false;
  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };

  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } finally {
      cleanup();
    }
  };

  iframeDoc.open();
  iframeDoc.write(html);
  iframeDoc.close();

  // Esperar a que el logo termine de cargar (o falle hacia el fallback) antes de disparar print()
  const logoEl = iframeDoc.getElementById('amiano-logo');
  if (logoEl && !logoEl.complete) {
    logoEl.addEventListener('load', () => setTimeout(triggerPrint, 80), { once: true });
    logoEl.addEventListener('error', () => setTimeout(triggerPrint, 80), { once: true });
    // Red de seguridad en caso de demora
    setTimeout(triggerPrint, 1200);
  } else {
    setTimeout(triggerPrint, 100);
  }
}
