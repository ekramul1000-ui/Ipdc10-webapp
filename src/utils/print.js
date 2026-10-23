import { LOGO_URL, ORG_NAME, APP_NAME } from '@/lib/brand';

// Printing strategy:
// - Desktop: render a clean titled table in a hidden iframe and call print()
//   on it — no new window/tab, so the app stays right where it was.
// - Mobile: browsers can't open separate print windows reliably (the user can
//   get stranded outside the app), so we generate a PDF the user can open,
//   share or print from their files app instead.

const isMobile = () =>
  typeof navigator !== 'undefined' &&
  (/Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent) ||
    (typeof window !== 'undefined' && window.innerWidth < 768));

const headHtml = (title) => `
  <title>${title}</title>
  <style>
    *{box-sizing:border-box}
    body{font-family:ui-sans-serif,system-ui,-apple-system,sans-serif;padding:28px;color:#0f172a}
    .brand{display:flex;align-items:center;gap:12px;margin-bottom:14px;padding-bottom:12px;border-bottom:2px solid #a8e063}
    .brand img{width:52px;height:52px;border-radius:10px;object-fit:cover}
    .brand .org{font-size:16px;font-weight:700;color:#1f2937}
    .brand .org-sub{font-size:11px;color:#6b7280;margin-top:2px}
    h1{font-size:20px;margin:0}
    h2{font-size:13px;font-weight:400;color:#64748b;margin:4px 0 18px}
    h3{font-size:15px;margin:22px 0 8px;color:#1e293b}
    table{width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:4px}
    th,td{border:1px solid #9936eb;padding:7px 10px;text-align:left;vertical-align:top}
    th{background:#eef6df;font-weight:600;color:#2f5233}
    tr:nth-child(even){background:#faf9ec}
    .plain p{margin:0 0 7px;font-size:12.5px;color:#1f2937}
    .plain .muted{color:#94a3b8}
    .footer{margin-top:18px;font-size:11px;color:#94a3b8}
    @media print{ body{padding:0} .no-print{display:none} }
  </style>`;

// A section with no column headers renders as plain text lines — no table
// borders or rules, just the highlighted heading with its details below.
const sectionHtml = ({ heading, columns, rows }) => {
  if (columns.every((c) => !c.header)) {
    return `
  ${heading ? `<h3>${heading}</h3>` : ''}
  <div class="plain">
    ${rows.length === 0 ? '<p class="muted">No records</p>' : rows.map((r) => `<p>${r[columns[0].key] ?? ''}</p>`).join('')}
  </div>`;
  }
  return `
  ${heading ? `<h3>${heading}</h3>` : ''}
  <table>
    <thead><tr>${columns.map((c) => `<th>${c.header}</th>`).join('')}</tr></thead>
    <tbody>
      ${rows.length === 0
        ? `<tr><td colspan="${columns.length}" style="text-align:center;color:#94a3b8">No records</td></tr>`
        : rows.map((r) => `<tr>${columns.map((c) => `<td>${r[c.key] ?? ''}</td>`).join('')}</tr>`).join('')}
    </tbody>
  </table>`;
};

const bodyHtml = ({ title, subtitle, sections, footer }) => `
  <div class="brand"><img src="${LOGO_URL}" alt="Logo"><div><div class="org">${ORG_NAME}</div><div class="org-sub">Manpower Management</div></div></div>
  <h1>${title}</h1>
  ${subtitle ? `<h2>${subtitle}</h2>` : ''}
  ${sections.map(sectionHtml).join('')}
  <div class="footer">${footer || `Printed ${new Date().toLocaleString()}`}</div>`;

function emitPrint(args) {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(iframe);
  const win = iframe.contentWindow;
  win.document.open();
  win.document.write(`<!DOCTYPE html><html><head>${headHtml(args.title)}</head><body>${bodyHtml(args)}</body></html>`);
  win.document.close();
  const cleanup = () => setTimeout(() => iframe.remove(), 1500);
  win.onafterprint = cleanup;
  setTimeout(() => {
    win.focus();
    win.print();
    // Safety net in case afterprint never fires.
    cleanup();
  }, 400);
}

// Fetches the logo as a data URL so jsPDF can embed it (addImage needs data).
async function fetchLogoDataUrl() {
  try {
    const res = await fetch(LOGO_URL);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function emitPdf({ title, subtitle, sections, footer }, viewerWin) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'landscape' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const fit = (w) => Math.max(6, Math.floor(w / 2.3));

  // Brand header: theme-green band with the organization logo and name.
  doc.setFillColor(102, 148, 46);
  doc.rect(0, 0, W, 24, 'F');
  const logo = await fetchLogoDataUrl();
  let textX = 14;
  if (logo) {
    try { doc.addImage(logo, 'PNG', 8, 3, 18, 18); textX = 30; } catch { /* skip logo */ }
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
  doc.text(ORG_NAME, textX, 11);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
  doc.text(APP_NAME, textX, 17);
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
  doc.text(title, 14, 33);
  let y;
  doc.setDrawColor(102, 148, 46); doc.setLineWidth(0.6);
  if (subtitle) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(120);
    doc.text(subtitle, 14, 38);
    doc.line(14, 41, W - 14, 41);
    y = 47;
  } else {
    doc.line(14, 37, W - 14, 37);
    y = 43;
  }
  doc.setTextColor(40);
  sections.forEach((s) => {
    // Headerless sections print as plain text — no column rules or borders.
    const plain = s.columns.every((c) => !c.header);
    if (plain) {
      if (s.heading) {
        if (y > H - 24) { doc.addPage(); y = 20; }
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(80);
        doc.text(s.heading, 14, y);
        y += 6;
      }
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(40);
      if (s.rows.length === 0) { doc.text('No records', 14, y); y += 5; }
      s.rows.forEach((r) => {
        const lines = doc.splitTextToSize(String(r[s.columns[0].key] ?? ''), W - 28);
        lines.forEach((line) => {
          if (y > H - 16) { doc.addPage(); y = 20; }
          doc.text(line, 14, y);
          y += 5;
        });
        y += 1.5;
      });
      y += 4;
      return;
    }
    const colW = (W - 28) / s.columns.length;
    if (s.heading) {
      if (y > H - 24) { doc.addPage(); y = 20; }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(80);
      doc.text(s.heading, 14, y);
      y += 6;
    }
    if (y > H - 24) { doc.addPage(); y = 20; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(100);
    s.columns.forEach((c, i) => doc.text(String(c.header).slice(0, fit(colW)), 14 + i * colW, y));
    y += 2.5; doc.setDrawColor(210); doc.line(14, y, W - 14, y); y += 4.5;
    doc.setFont('helvetica', 'normal'); doc.setTextColor(40);
    if (s.rows.length === 0) { doc.text('No records', 14, y); y += 5; }
    s.rows.forEach((r) => {
      const cellLines = s.columns.map((c) => doc.splitTextToSize(String(r[c.key] ?? ''), colW - 4));
      const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
      if (y + maxLines * 5 > H - 16) { doc.addPage(); y = 20; }
      cellLines.forEach((lines, i) => lines.forEach((line, li) => doc.text(line, 14 + i * colW, y + li * 5)));
      y += maxLines * 5 + 2;
    });
    y += 6;
  });
  if (footer) {
    if (y > H - 14) { doc.addPage(); y = 20; }
    doc.setFontSize(8); doc.setTextColor(150);
    doc.text(footer, 14, y);
  }
  const filename = `${(title || 'report').replace(/[^a-z0-9]+/gi, '_').slice(0, 60)}.pdf`;
  // Embed a meaningful title in the PDF metadata (viewers/files apps show it)
  // and download with a real, human-readable filename via doc.save(), which
  // uses an <a download="filename"> click — respected by modern desktop and
  // mobile browsers, so the saved file is named after its content instead of a
  // random blob hash. Falls back to opening the PDF in a viewer tab if the
  // direct download is blocked.
  doc.setProperties({ title: title || filename, subject: subtitle || '', creator: ORG_NAME });
  try {
    doc.save(filename);
  } catch {
    const blobUrl = doc.output('bloburl');
    if (viewerWin && !viewerWin.closed) {
      viewerWin.location.href = blobUrl;
    } else {
      window.location.href = blobUrl;
    }
    setTimeout(() => { try { URL.revokeObjectURL(blobUrl); } catch { /* ignore */ } }, 60000);
  }
}

// Mobile: download a properly-named PDF (doc.save uses <a download>, respected
// by modern mobile browsers). emitPdf only opens a viewer tab as a fallback
// when the direct download is blocked, so the app doesn't leave a blank tab
// behind on the happy path.
const emit = (args) => {
  if (isMobile()) {
    return emitPdf(args, null);
  }
  return emitPrint(args);
};

// Prints a single titled table (desktop) or saves it as a PDF (mobile).
export function printTable({ title, subtitle, columns, rows, footer }) {
  emit({ title, subtitle, sections: [{ columns, rows }], footer });
}

// Prints several titled tables in one job (desktop) or one PDF with a
// section per table (mobile).
export function printSections({ title, subtitle, sections, footer }) {
  emit({ title, subtitle, sections, footer });
}