import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import html2canvas from "html2canvas";

const BRAND_COLOR = [139, 92, 246]; // purple-500
const DARK_BG = [15, 23, 42];       // slate-900
const money = (n) => `$${Number(n || 0).toLocaleString("es-CO")}`;
const today = () => new Date().toLocaleDateString("es-CO", { year: "numeric", month: "long", day: "numeric" });

// ──────────────────────────────────────────────
// 1. Descargar gráfica de finanzas como PDF
// ──────────────────────────────────────────────
export const downloadChartAsPDF = async (chartRef, summaryInfo = {}) => {
  if (!chartRef) return;

  const canvas = await html2canvas(chartRef, {
    backgroundColor: "#0f172a",
    scale: 2,
    useCORS: true,
    logging: false,
  });

  const imgData = canvas.toDataURL("image/png");
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();

  // Fondo oscuro
  pdf.setFillColor(...DARK_BG);
  pdf.rect(0, 0, pageW, pageH, "F");

  // Encabezado
  pdf.setFillColor(...BRAND_COLOR);
  pdf.rect(0, 0, pageW, 18, "F");
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(14);
  pdf.setFont("helvetica", "bold");
  pdf.text("Reporte de finanzas – Ingresos vs Egresos", pageW / 2, 12, { align: "center" });

  pdf.setFontSize(9);
  pdf.setFont("helvetica", "normal");
  pdf.text(`Generado el ${today()}`, pageW / 2, 16.5, { align: "center" });

  // Datos resumen
  let y = 24;
  if (summaryInfo.period) {
    pdf.setFontSize(10);
    pdf.setTextColor(200, 200, 200);
    pdf.text(`Período: ${summaryInfo.period}`, 14, y);

    const cols = [
      { label: "Ingresos", value: money(summaryInfo.ingresos), color: [0, 220, 100] },
      { label: "Egresos", value: money(summaryInfo.egresos), color: [255, 80, 80] },
      { label: "Balance", value: money(summaryInfo.balance), color: summaryInfo.balance >= 0 ? [0, 220, 100] : [255, 80, 80] },
    ];

    cols.forEach((col, i) => {
      const x = 14 + i * 80;
      pdf.setFontSize(8);
      pdf.setTextColor(180, 180, 180);
      pdf.text(col.label, x, y + 8);
      pdf.setFontSize(13);
      pdf.setTextColor(...col.color);
      pdf.setFont("helvetica", "bold");
      pdf.text(col.value, x, y + 15);
      pdf.setFont("helvetica", "normal");
    });

    y += 24;
  }

  // Imagen del gráfico
  const imgRatio = canvas.width / canvas.height;
  const imgW = pageW - 28;
  const imgH = imgW / imgRatio;
  pdf.addImage(imgData, "PNG", 14, y, imgW, Math.min(imgH, pageH - y - 10));

  // Pie de página
  pdf.setFontSize(8);
  pdf.setTextColor(120, 120, 140);
  pdf.text("Shain – Reporte financiero", 14, pageH - 6);

  pdf.save(`reporte-finanzas-${new Date().toISOString().slice(0, 10)}.pdf`);
};

// ──────────────────────────────────────────────
// 2. Descargar historial completo como PDF
// ──────────────────────────────────────────────
export const downloadHistoryAsPDF = (movements, userName = "") => {
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();

  // Fondo
  pdf.setFillColor(...DARK_BG);
  pdf.rect(0, 0, pageW, pageH, "F");

  // Encabezado
  pdf.setFillColor(...BRAND_COLOR);
  pdf.rect(0, 0, pageW, 20, "F");
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(14);
  pdf.setFont("helvetica", "bold");
  pdf.text("Historial de movimientos", pageW / 2, 13, { align: "center" });

  // Subtítulo
  pdf.setFontSize(8);
  pdf.setFont("helvetica", "normal");
  const subtitle = [userName && `Usuario: ${userName}`, `Generado el ${today()}`]
    .filter(Boolean)
    .join("   |   ");
  pdf.text(subtitle, pageW / 2, 18, { align: "center" });

  // Totales resumen
  const totalIngresos = movements.filter(m => m.type?.toLowerCase() === "ingreso").reduce((s, m) => s + Number(m.value || 0), 0);
  const totalEgresos = movements.filter(m => m.type?.toLowerCase() === "egreso").reduce((s, m) => s + Number(m.value || 0), 0);
  const balance = totalIngresos - totalEgresos;

  pdf.setFontSize(9);
  pdf.setTextColor(180, 180, 200);
  pdf.text(`Total movimientos: ${movements.length}`, 14, 28);
  pdf.setTextColor(0, 220, 100);
  pdf.text(`Ingresos: ${money(totalIngresos)}`, 14, 34);
  pdf.setTextColor(255, 80, 80);
  pdf.text(`Egresos: ${money(totalEgresos)}`, 80, 34);
  pdf.setTextColor(balance >= 0 ? 0 : 255, balance >= 0 ? 220 : 80, balance >= 0 ? 100 : 80);
  pdf.text(`Balance: ${money(balance)}`, 150, 34);

  // Tabla
  const rows = movements.map((m) => [
    m.date ? String(m.date).slice(0, 10).replaceAll("-", "/") : "—",
    (m.type || "").charAt(0).toUpperCase() + (m.type || "").slice(1),
    money(m.value),
    m.description || "Sin descripción",
  ]);

  autoTable(pdf, {
    startY: 40,
    head: [["Fecha", "Tipo", "Valor", "Descripción"]],
    body: rows,
    theme: "grid",
    styles: {
      fontSize: 8,
      textColor: [220, 220, 240],
      fillColor: [20, 30, 55],
      lineColor: [50, 60, 90],
      lineWidth: 0.3,
    },
    headStyles: {
      fillColor: BRAND_COLOR,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 9,
    },
    alternateRowStyles: {
      fillColor: [25, 38, 68],
    },
    columnStyles: {
      0: { cellWidth: 28 },
      1: { cellWidth: 24 },
      2: { cellWidth: 32 },
      3: { cellWidth: "auto" },
    },
    didParseCell(data) {
      if (data.section === "body" && data.column.index === 1) {
        const tipo = String(data.cell.raw || "").toLowerCase();
        data.cell.styles.textColor = tipo === "ingreso" ? [0, 220, 100] : [255, 80, 80];
        data.cell.styles.fontStyle = "bold";
      }
      if (data.section === "body" && data.column.index === 2) {
        const tipo = String(rows[data.row.index]?.[1] || "").toLowerCase();
        data.cell.styles.textColor = tipo === "ingreso" ? [0, 220, 100] : [255, 80, 80];
        data.cell.styles.fontStyle = "bold";
      }
    },
  });

  // Pie de página en cada página
  const totalPages = pdf.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i);
    pdf.setFillColor(...DARK_BG);
    pdf.rect(0, pageH - 10, pageW, 10, "F");
    pdf.setFontSize(7);
    pdf.setTextColor(120, 120, 140);
    pdf.text("Shain – Historial financiero", 14, pageH - 4);
    pdf.text(`Página ${i} de ${totalPages}`, pageW - 14, pageH - 4, { align: "right" });
  }

  pdf.save(`historial-movimientos-${new Date().toISOString().slice(0, 10)}.pdf`);
};

// ──────────────────────────────────────────────
// 3. Descargar comprobante individual (factura)
// ──────────────────────────────────────────────
export const downloadMovementInvoice = (movement, userName = "", businessName = "") => {
  const isIngreso = (movement.type || "").toLowerCase() === "ingreso";
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: [80, 140] });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();

  // Fondo
  pdf.setFillColor(...DARK_BG);
  pdf.rect(0, 0, pageW, pageH, "F");

  // Franja superior de color
  pdf.setFillColor(...(isIngreso ? [0, 180, 80] : [200, 40, 40]));
  pdf.rect(0, 0, pageW, 20, "F");

  // Título tipo movimiento
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(13);
  pdf.setFont("helvetica", "bold");
  pdf.text(isIngreso ? "INGRESO" : "EGRESO", pageW / 2, 10, { align: "center" });
  pdf.setFontSize(7);
  pdf.setFont("helvetica", "normal");
  pdf.text("Comprobante de movimiento", pageW / 2, 16, { align: "center" });

  // Separador
  let y = 25;
  pdf.setDrawColor(...BRAND_COLOR);
  pdf.setLineWidth(0.5);
  pdf.line(8, y, pageW - 8, y);

  // Monto grande
  y += 8;
  pdf.setFontSize(22);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(...(isIngreso ? [0, 220, 100] : [255, 80, 80]));
  pdf.text(money(movement.value), pageW / 2, y, { align: "center" });

  // Separador
  y += 5;
  pdf.setDrawColor(50, 60, 90);
  pdf.setLineWidth(0.3);
  pdf.line(8, y, pageW - 8, y);

  // Detalles
  const fields = [
    ["Referencia", String(movement._id || movement.id || "—").slice(-8).toUpperCase()],
    ["Fecha", movement.date ? String(movement.date).slice(0, 10).replaceAll("-", "/") : "—"],
    ["Tipo", isIngreso ? "Ingreso" : "Egreso"],
    ...(movement.description ? [["Descripción", movement.description]] : []),
    ...(userName ? [["Usuario", userName]] : []),
    ...(businessName ? [["Negocio", businessName]] : []),
    ["Generado", today()],
  ];

  y += 6;
  fields.forEach(([label, value]) => {
    pdf.setFontSize(7);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(140, 140, 180);
    pdf.text(label, 10, y);

    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(220, 220, 240);
    const lines = pdf.splitTextToSize(String(value), pageW - 45);
    pdf.text(lines, pageW - 10, y, { align: "right" });
    y += 6 * lines.length;
  });

  // Separador final
  y += 2;
  pdf.setDrawColor(50, 60, 90);
  pdf.line(8, y, pageW - 8, y);

  // Pie
  y += 5;
  pdf.setFontSize(7);
  pdf.setFont("helvetica", "italic");
  pdf.setTextColor(100, 100, 130);
  pdf.text("Shain – Comprobante financiero", pageW / 2, y, { align: "center" });

  const refId = String(movement._id || movement.id || "").slice(-6);
  pdf.save(`comprobante-${isIngreso ? "ingreso" : "egreso"}-${refId || Date.now()}.pdf`);
};
