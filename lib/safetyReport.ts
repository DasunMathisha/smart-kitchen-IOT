"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { AlertLogItem } from "@/lib/thresholds";

export interface SafetyReportOptions {
  nodeId: string;
  nodeName: string;
  location: string;
  alerts: AlertLogItem[];
}

function formatAlertReading(alert: AlertLogItem): string {
  const lower = alert.sensorName.toLowerCase();
  if (lower.includes("gas")) {
    return `${alert.value} ADC`;
  }
  if (lower.includes("temp")) {
    return typeof alert.value === "number"
      ? `${alert.value.toFixed(1)}°C`
      : `${alert.value}°C`;
  }
  if (lower.includes("floor") || lower.includes("water")) {
    return alert.value === true ? "Wet Floor" : String(alert.value);
  }
  if (lower.includes("dustbin") || lower.includes("bin")) {
    return `${alert.value}%`;
  }
  return String(alert.value);
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--";
  return d.toLocaleString();
}

export function downloadSafetyCompliancePdf({
  nodeId,
  nodeName,
  location,
  alerts,
}: SafetyReportOptions): void {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const generatedAt = new Date();

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 34, "F");

  doc.setFillColor(16, 185, 129); // emerald-500 accent strip
  doc.rect(0, 34, pageWidth, 1.5, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Commercial Kitchen Safety & Compliance Report", margin, 16);

  doc.setTextColor(148, 163, 184); // slate-400
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    "Smart Commercial Kitchen Monitor • Automated Hazard & Compliance Audit",
    margin,
    24
  );

  // Node Metadata Section
  let cursorY = 44;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, cursorY, pageWidth - margin * 2, 22, 2, 2, "FD");

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.setFont("helvetica", "bold");
  doc.text("NODE NAME:", margin + 4, cursorY + 7);
  doc.text("LOCATION:", margin + 4, cursorY + 14);
  doc.text("GENERATED:", pageWidth / 2 + 4, cursorY + 7);
  doc.text("NODE ID:", pageWidth / 2 + 4, cursorY + 14);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);
  doc.text(nodeName, margin + 30, cursorY + 7);
  doc.text(location || "Not specified", margin + 30, cursorY + 14);
  doc.text(generatedAt.toLocaleString(), pageWidth / 2 + 28, cursorY + 7);
  doc.text(nodeId, pageWidth / 2 + 28, cursorY + 14);

  // Summary Stats
  cursorY += 29;
  const totalAlerts = alerts.length;
  const gasAlerts = alerts.filter((a) =>
    a.sensorName.toLowerCase().includes("gas")
  ).length;
  const wetFloorAlerts = alerts.filter((a) => {
    const s = a.sensorName.toLowerCase();
    return s.includes("floor") || s.includes("water");
  }).length;
  const highTempAlerts = alerts.filter((a) =>
    a.sensorName.toLowerCase().includes("temp")
  ).length;

  const stats = [
    { label: "Total Alerts", value: String(totalAlerts), color: [15, 23, 42] as const },
    { label: "Gas Alerts", value: String(gasAlerts), color: [217, 119, 6] as const },
    { label: "Wet Floor Alerts", value: String(wetFloorAlerts), color: [2, 132, 199] as const },
    { label: "High Temp Alerts", value: String(highTempAlerts), color: [225, 29, 72] as const },
  ];

  const gap = 4;
  const boxWidth = (pageWidth - margin * 2 - gap * 3) / 4;

  stats.forEach((stat, idx) => {
    const x = margin + idx * (boxWidth + gap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, cursorY, boxWidth, 18, 2, 2, "FD");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(stat.label, x + 4, cursorY + 6.5);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(stat.color[0], stat.color[1], stat.color[2]);
    doc.text(stat.value, x + 4, cursorY + 14);
  });

  // Alert History Table
  cursorY += 25;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("Alert History Log", margin, cursorY);

  const tableRows =
    alerts.length > 0
      ? alerts.map((alert) => [
          formatTimestamp(alert.timestamp),
          alert.sensorName,
          formatAlertReading(alert),
          alert.severity.toUpperCase(),
          alert.message,
        ])
      : [
          [
            "--",
            "All Sensors",
            "Nominal",
            "SAFE",
            "No safety violations recorded for this kitchen node.",
          ],
        ];

  autoTable(doc, {
    startY: cursorY + 4,
    margin: { left: margin, right: margin, bottom: 18 },
    head: [["Timestamp", "Sensor", "Reading", "Severity", "Message"]],
    body: tableRows,
    theme: "grid",
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [30, 41, 59],
      cellPadding: 2.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 34 },
      1: { cellWidth: 26 },
      2: { cellWidth: 22 },
      3: { cellWidth: 20, halign: "center", fontStyle: "bold" },
      4: { cellWidth: "auto" },
    },
    didParseCell(data) {
      if (data.section === "body" && data.column.index === 3) {
        const val = String(data.cell.raw ?? "").toUpperCase();
        if (val === "CRITICAL" || val === "DANGER") {
          data.cell.styles.textColor = [190, 18, 60];
        } else if (val === "WARNING") {
          data.cell.styles.textColor = [180, 83, 9];
        } else if (val === "SAFE") {
          data.cell.styles.textColor = [5, 150, 105];
        }
      }
    },
    didDrawPage(data) {
      const pageHeight = doc.internal.pageSize.getHeight();
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Smart Commercial Kitchen Monitor • ${nodeName} (${nodeId}) • Page ${data.pageNumber}`,
        margin,
        pageHeight - 8
      );
    },
  });

  const dateSlug = generatedAt.toISOString().slice(0, 10);
  const safeNodeSlug = nodeId.toLowerCase().replace(/[^a-z0-9_-]/g, "-");
  doc.save(`safety-report-${safeNodeSlug}-${dateSlug}.pdf`);
}
