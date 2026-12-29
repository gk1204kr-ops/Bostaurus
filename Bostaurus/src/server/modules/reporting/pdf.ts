import "server-only";
import "regenerator-runtime/runtime.js";
import fontkit from "@pdf-lib/fontkit";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import type { ReportSnapshot } from "./schemas";

export type ReportIssueMetadata = {
  verifiedBy: string | null;
  verifiedAt: Date | null;
  publishedAt: Date | null;
};

const pageWidth = 595.28;
const pageHeight = 841.89;
const margin = 42;
const contentWidth = pageWidth - margin * 2;

const navy = rgb(0.07, 0.23, 0.46);
const darkText = rgb(0.09, 0.14, 0.22);
const blueAccent = rgb(0.08, 0.4, 0.75);
const green = rgb(0.09, 0.45, 0.3);
const muted = rgb(0.39, 0.45, 0.52);
const paleHeader = rgb(0.92, 0.96, 0.99);
const paleCard = rgb(0.97, 0.985, 0.998);
const borderLight = rgb(0.84, 0.89, 0.95);
const warnBg = rgb(0.996, 0.965, 0.89);
const warnText = rgb(0.57, 0.25, 0.05);

const fontDirectory = path.join(process.cwd(), "assets", "fonts");
const fontBytes = Promise.all([
  readFile(path.join(fontDirectory, "NotoSans-Regular.ttf")),
  readFile(path.join(fontDirectory, "NotoSans-Bold.ttf")),
  readFile(path.join(fontDirectory, "NotoSansDevanagari-Regular.ttf")),
  readFile(path.join(fontDirectory, "NotoSansDevanagari-Bold.ttf")),
]);

const logoBytesPromise = readFile(
  path.join(process.cwd(), "public", "brand", "bostaurus-mark-transparent.png"),
).catch(() =>
  readFile(path.join(process.cwd(), "public", "brand", "bostaurus-logo-transparent.png")).catch(
    () => null,
  ),
);

const graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

type ReportFont = { latin: PDFFont; devanagari: PDFFont };

function usesDevanagariFont(text: string) {
  return Array.from(text).some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return (
      (codePoint >= 0x0900 && codePoint <= 0x097f) ||
      (codePoint >= 0x1cd0 && codePoint <= 0x1cff) ||
      (codePoint >= 0xa8e0 && codePoint <= 0xa8ff)
    );
  });
}

function runs(text: string, font: ReportFont) {
  const output: Array<{ text: string; font: PDFFont }> = [];
  for (const { segment } of graphemeSegmenter.segment(text)) {
    const selected = usesDevanagariFont(segment) ? font.devanagari : font.latin;
    const previous = output.at(-1);
    if (previous?.font === selected) previous.text += segment;
    else output.push({ text: segment, font: selected });
  }
  return output;
}

function textWidth(text: string, font: ReportFont, size: number) {
  return runs(text, font).reduce(
    (width, run) => width + run.font.widthOfTextAtSize(run.text, size),
    0,
  );
}

function drawText(
  page: PDFPage,
  text: string,
  font: ReportFont,
  x: number,
  y: number,
  size: number,
  color: RGB,
) {
  let cursor = x;
  for (const run of runs(text, font)) {
    page.drawText(run.text, { x: cursor, y, size, font: run.font, color });
    cursor += run.font.widthOfTextAtSize(run.text, size);
  }
}

function date(value: string | Date | null) {
  if (!value) return "Pending";
  const parsed = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(parsed.getTime())) return "Pending";
  return new Intl.DateTimeFormat("en-IN", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(parsed);
}

function wrap(text: string, font: ReportFont, size: number, width: number) {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const pieces: string[] = [];
    if (textWidth(word, font, size) <= width) pieces.push(word);
    else {
      let piece = "";
      for (const { segment } of graphemeSegmenter.segment(word)) {
        const candidate = `${piece}${segment}`;
        if (piece && textWidth(candidate, font, size) > width) {
          pieces.push(piece);
          piece = segment;
        } else piece = candidate;
      }
      if (piece) pieces.push(piece);
    }
    for (const piece of pieces) {
      const candidate = line ? `${line} ${piece}` : piece;
      if (textWidth(candidate, font, size) <= width) line = candidate;
      else {
        if (line) lines.push(line);
        line = piece;
      }
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function deriveParamStatus(result: ReportSnapshot["tests"][number]["results"][number]): {
  label: string;
  color: RGB;
} {
  if (result.numericValue === null || result.numericValue === "") {
    return { label: "Recorded", color: blueAccent };
  }
  const num = Number.parseFloat(result.numericValue);
  if (Number.isNaN(num)) return { label: "Recorded", color: blueAccent };
  const min = result.referenceMin !== null ? Number.parseFloat(result.referenceMin) : null;
  const max = result.referenceMax !== null ? Number.parseFloat(result.referenceMax) : null;
  if (min !== null && !Number.isNaN(min) && num < min) {
    return { label: "Below Ref", color: warnText };
  }
  if (max !== null && !Number.isNaN(max) && num > max) {
    return { label: "Above Ref", color: warnText };
  }
  if ((min !== null && !Number.isNaN(min)) || (max !== null && !Number.isNaN(max))) {
    return { label: "Within Ref", color: green };
  }
  return { label: "Reported", color: blueAccent };
}

export async function renderReportPdf(snapshot: ReportSnapshot, issue: ReportIssueMetadata) {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const [[latinRegularBytes, latinBoldBytes, devanagariRegularBytes, devanagariBoldBytes], logoBytes] =
    await Promise.all([fontBytes, logoBytesPromise]);

  const regular: ReportFont = {
    latin: await document.embedFont(latinRegularBytes, { subset: true }),
    devanagari: await document.embedFont(devanagariRegularBytes, { subset: true }),
  };
  const bold: ReportFont = {
    latin: await document.embedFont(latinBoldBytes, { subset: true }),
    devanagari: await document.embedFont(devanagariBoldBytes, { subset: true }),
  };

  let logoImage: PDFImage | null = null;
  if (logoBytes) {
    try {
      logoImage = await document.embedPng(logoBytes);
    } catch {
      logoImage = null;
    }
  }

  let page!: PDFPage;
  let y = 0;

  const addPage = (isFirst = false) => {
    page = document.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;

    if (isFirst) {
      // Branded Enterprise Header Band
      const headerHeight = 68;
      page.drawRectangle({
        x: margin,
        y: y - headerHeight,
        width: contentWidth,
        height: headerHeight,
        color: paleHeader,
        borderColor: borderLight,
        borderWidth: 1,
      });
      page.drawRectangle({
        x: margin,
        y: y - 4,
        width: contentWidth,
        height: 4,
        color: navy,
      });

      const textStartX = logoImage ? margin + 60 : margin + 14;
      if (logoImage) {
        const dims = logoImage.scaleToFit(40, 42);
        page.drawRectangle({
          x: margin + 10,
          y: y - 56,
          width: 44,
          height: 46,
          color: rgb(1, 1, 1),
          borderColor: borderLight,
          borderWidth: 0.75,
        });
        page.drawImage(logoImage, {
          x: margin + 12 + (40 - dims.width) / 2,
          y: y - 54 + (42 - dims.height) / 2,
          width: dims.width,
          height: dims.height,
        });
      }

      drawText(page, "BOSTAURUS LAB", bold, textStartX, y - 24, 16, navy);
      drawText(
        page,
        snapshot.laboratory.description || "Agricultural Laboratory Testing & Sample Management",
        regular,
        textStartX,
        y - 38,
        8.5,
        muted,
      );
      const labContact = [snapshot.laboratory.address, snapshot.laboratory.contact]
        .filter(Boolean)
        .join("  |  ");
      if (labContact) {
        const clampedContact = wrap(labContact, regular, 7.6, 260)[0] ?? "";
        drawText(page, clampedContact, regular, textStartX, y - 51, 7.6, muted);
      }

      const badgeText = "AGRICULTURAL LABORATORY REPORT";
      const badgeW = textWidth(badgeText, bold, 7.8) + 14;
      page.drawRectangle({
        x: pageWidth - margin - badgeW - 12,
        y: y - 28,
        width: badgeW,
        height: 16,
        color: navy,
      });
      drawText(page, badgeText, bold, pageWidth - margin - badgeW - 5, y - 22.5, 7.8, rgb(1, 1, 1));

      const rptMeta = `Report: ${snapshot.reportNumber}  |  v${snapshot.versionNumber}`;
      drawText(
        page,
        rptMeta,
        bold,
        pageWidth - margin - 12 - textWidth(rptMeta, bold, 9),
        y - 43,
        9,
        darkText,
      );
      const dateStr = `Issued: ${date(issue.publishedAt ?? snapshot.generatedAt)}`;
      drawText(
        page,
        dateStr,
        regular,
        pageWidth - margin - 12 - textWidth(dateStr, regular, 8),
        y - 55,
        8,
        muted,
      );

      y -= headerHeight + 14;
    } else {
      // Compact continuation header
      drawText(page, "BOSTAURUS LAB  —  Laboratory Test Report", bold, margin, y - 6, 10, navy);
      const rptRight = `${snapshot.reportNumber}  (v${snapshot.versionNumber})`;
      drawText(
        page,
        rptRight,
        regular,
        pageWidth - margin - textWidth(rptRight, regular, 8.5),
        y - 6,
        8.5,
        muted,
      );
      y -= 14;
      page.drawLine({
        start: { x: margin, y },
        end: { x: pageWidth - margin, y },
        thickness: 1,
        color: borderLight,
      });
      y -= 16;
    }
  };

  const ensure = (height: number) => {
    if (y - height < 58) {
      addPage(false);
      return true;
    }
    return false;
  };

  const line = (label: string, value: string, x = margin, maxW = contentWidth) => {
    const offset = Math.min(130, textWidth(label, bold, 8.2) + 8);
    const lines = wrap(value || "—", regular, 8.6, maxW - offset);
    lines.forEach((text, index) => {
      const addedPage = ensure(15);
      if (index === 0 || addedPage) drawText(page, label, bold, x, y, 8.2, muted);
      drawText(page, text, regular, x + offset, y, 8.6, darkText);
      y -= 12;
    });
    y -= 3;
  };

  const heading = (title: string) => {
    ensure(28);
    page.drawRectangle({
      x: margin,
      y: y - 5,
      width: contentWidth,
      height: 21,
      color: paleHeader,
      borderColor: borderLight,
      borderWidth: 0.6,
    });
    drawText(page, title, bold, margin + 8, y + 2, 9.5, navy);
    y -= 28;
  };

  const tableHeader = () => {
    ensure(26);
    const cols = [margin + 6, margin + 178, margin + 266, margin + 322, margin + 432];
    page.drawRectangle({
      x: margin,
      y: y - 4,
      width: contentWidth,
      height: 18,
      color: navy,
    });
    drawText(page, "Test Parameter", bold, cols[0], y + 1.5, 8, rgb(1, 1, 1));
    drawText(page, "Result", bold, cols[1], y + 1.5, 8, rgb(1, 1, 1));
    drawText(page, "Unit", bold, cols[2], y + 1.5, 8, rgb(1, 1, 1));
    drawText(page, "Reference Range", bold, cols[3], y + 1.5, 8, rgb(1, 1, 1));
    drawText(page, "Status", bold, cols[4], y + 1.5, 8, rgb(1, 1, 1));
    y -= 18;
    return cols;
  };

  addPage(true);

  if (snapshot.isDemoSample) {
    page.drawRectangle({
      x: margin,
      y: y - 24,
      width: contentWidth,
      height: 24,
      color: warnBg,
      borderColor: rgb(0.95, 0.78, 0.45),
      borderWidth: 0.8,
    });
    drawText(
      page,
      "REFERENCE SAMPLE RECORD: Seeded demonstration report generated from linked booking and sample records.",
      bold,
      margin + 8,
      y - 15,
      8,
      warnText,
    );
    y -= 34;
  }

  // Two-column Metadata Panel: Customer & Sample Details
  const customerRows: Array<[string, string]> = [
    ["Customer", snapshot.customer.fullName],
    ["Booking Ref", snapshot.booking.bookingNumber],
    ...(snapshot.customer.companyName ? [["Organization", snapshot.customer.companyName] as [string, string]] : []),
    ...(snapshot.customer.phone ? [["Contact Phone", snapshot.customer.phone] as [string, string]] : []),
    ...(snapshot.customer.email ? [["Email", snapshot.customer.email] as [string, string]] : []),
    ...(snapshot.customer.address ? [["Service Address", snapshot.customer.address] as [string, string]] : []),
  ];
  const sampleRows: Array<[string, string]> = [
    ["Sample ID", snapshot.sample.sampleIdentifier],
    ["Accession No.", snapshot.sample.accessionNumber],
    ["Sample Type", `${snapshot.sample.sampleTypeName} (${snapshot.sample.sampleTypeCode})`],
    ["Condition", snapshot.sample.condition.replaceAll("_", " ")],
    ...(snapshot.sample.receivedQuantity
      ? [
          [
            "Received Qty",
            `${snapshot.sample.receivedQuantity}${snapshot.sample.quantityUnit ? ` ${snapshot.sample.quantityUnit}` : ""}`,
          ] as [string, string],
        ]
      : []),
    ["Received At", date(snapshot.sample.receivedAt)],
    ["Accepted At", date(snapshot.sample.acceptedAt)],
  ];

  const halfW = (contentWidth - 12) / 2;
  const colRightX = margin + halfW + 12;

  const estimateHeight = (rowsList: Array<[string, string]>) =>
    rowsList.reduce((acc, [, v]) => acc + wrap(v, regular, 8.2, halfW - 88).length * 11 + 4, 28);

  const boxHeight = Math.max(estimateHeight(customerRows), estimateHeight(sampleRows));
  ensure(boxHeight + 8);

  page.drawRectangle({
    x: margin,
    y: y - boxHeight,
    width: halfW,
    height: boxHeight,
    color: paleCard,
    borderColor: borderLight,
    borderWidth: 0.8,
  });
  page.drawRectangle({
    x: colRightX,
    y: y - boxHeight,
    width: halfW,
    height: boxHeight,
    color: paleCard,
    borderColor: borderLight,
    borderWidth: 0.8,
  });

  drawText(page, "CUSTOMER & BOOKING INFORMATION", bold, margin + 8, y - 15, 7.8, blueAccent);
  drawText(page, "SAMPLE & WORKFLOW INFORMATION", bold, colRightX + 8, y - 15, 7.8, blueAccent);

  let cy = y - 30;
  for (const [k, v] of customerRows) {
    drawText(page, k, bold, margin + 8, cy, 7.8, muted);
    const wrapped = wrap(v, regular, 8.2, halfW - 88);
    wrapped.forEach((ln, idx) => {
      drawText(page, ln, regular, margin + 78, cy - idx * 10.5, 8.2, darkText);
    });
    cy -= wrapped.length * 11 + 4;
  }

  let sy = y - 30;
  for (const [k, v] of sampleRows) {
    drawText(page, k, bold, colRightX + 8, sy, 7.8, muted);
    const wrapped = wrap(v, regular, 8.2, halfW - 88);
    wrapped.forEach((ln, idx) => {
      drawText(page, ln, regular, colRightX + 78, sy - idx * 10.5, 8.2, darkText);
    });
    sy -= wrapped.length * 11 + 4;
  }

  y -= boxHeight + 18;

  // Test Results Sections
  for (const test of snapshot.tests) {
    ensure(95);
    heading(`${test.testName} (${test.testCode})  —  Test Version ${test.testVersion}`);
    line("Completed At", date(test.completedAt));
    if (test.methodReference) line("Testing Method", test.methodReference);

    let cols = tableHeader();
    test.results.forEach((result, rowIdx) => {
      const reference =
        result.referenceText || [result.referenceMin, result.referenceMax].some(Boolean)
          ? result.referenceText || `${result.referenceMin ?? "-"} to ${result.referenceMax ?? "-"}`
          : "Not configured";
      const status = deriveParamStatus(result);

      const parameterLines = wrap(result.parameterName, regular, 8.3, 164);
      const valueLines = wrap(result.displayValue, bold, 8.4, 82);
      const unitLines = wrap(result.unit ?? "—", regular, 8.3, 48);
      const referenceLines = wrap(reference, regular, 8, 104);
      const rows = Math.max(
        parameterLines.length,
        valueLines.length,
        unitLines.length,
        referenceLines.length,
      );
      const rowH = rows * 11 + 8;

      if (ensure(rowH + 4)) cols = tableHeader();
      if (rowIdx % 2 === 1) {
        page.drawRectangle({
          x: margin,
          y: y - rowH + 6,
          width: contentWidth,
          height: rowH,
          color: paleCard,
        });
      }

      [parameterLines, valueLines, unitLines, referenceLines].forEach((lines, colIdx) =>
        lines.forEach((text, lineIdx) =>
          drawText(
            page,
            text,
            colIdx === 1 ? bold : regular,
            cols[colIdx],
            y - 4 - lineIdx * 11,
            colIdx === 3 ? 8 : 8.3,
            darkText,
          ),
        ),
      );
      drawText(page, status.label, bold, cols[4], y - 4, 8, status.color);

      y -= rowH;
      page.drawLine({
        start: { x: margin, y: y + 6 },
        end: { x: pageWidth - margin, y: y + 6 },
        thickness: 0.4,
        color: borderLight,
      });
    });

    if (test.notes) {
      y -= 6;
      line("Lab Remarks", test.notes);
    }
    y -= 10;
  }

  // Verification, Conclusion & Disclaimer
  ensure(125);
  heading("Report Conclusion, Verification & Issue Details");
  line("Report Status", issue.publishedAt ? "Published & Verified" : "Awaiting Verification");
  line("Generated Date", date(snapshot.generatedAt));
  line("Verified By", issue.verifiedBy ?? "Pending authorized verification");
  line("Verified At", date(issue.verifiedAt));
  line("Published At", date(issue.publishedAt));

  y -= 4;
  const note =
    "Analytical Notice: Results apply strictly to the sample submitted and tested under recorded laboratory conditions. Reference intervals are displayed solely from configured test parameters.";
  for (const text of wrap(note, regular, 7.8, contentWidth)) {
    ensure(12);
    drawText(page, text, regular, margin, y, 7.8, muted);
    y -= 10.5;
  }

  // Page Footers & Page Numbers
  const pages = document.getPages();
  pages.forEach((item, index) => {
    item.drawLine({
      start: { x: margin, y: 40 },
      end: { x: pageWidth - margin, y: 40 },
      thickness: 0.6,
      color: borderLight,
    });
    const leftFooter = snapshot.laboratory.contact
      ? `Bostaurus Lab  |  ${snapshot.laboratory.contact}`
      : "Bostaurus Lab  |  Official Customer Laboratory Report";
    drawText(item, leftFooter, regular, margin, 26, 7.5, muted);
    const counter = `Page ${index + 1} of ${pages.length}`;
    drawText(
      item,
      counter,
      bold,
      pageWidth - margin - textWidth(counter, bold, 7.5),
      26,
      7.5,
      navy,
    );
  });

  document.setTitle(`${snapshot.reportNumber} v${snapshot.versionNumber}`);
  document.setAuthor("Bostaurus Lab");
  document.setSubject("Agricultural Laboratory Test Report");
  document.setCreator("Bostaurus Lab Enterprise Reporting Engine");
  return document.save({ useObjectStreams: false });
}
