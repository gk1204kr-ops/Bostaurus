import "server-only";
import "regenerator-runtime/runtime.js";
import fontkit from "@pdf-lib/fontkit";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import type { ReportSnapshot } from "./schemas";

export type ReportIssueMetadata = {
  verifiedBy: string | null;
  verifiedAt: Date | null;
  publishedAt: Date | null;
};

const pageWidth = 595.28;
const pageHeight = 841.89;
const margin = 48;
const navy = rgb(0.07, 0.15, 0.25);
const green = rgb(0.1, 0.42, 0.3);
const gray = rgb(0.35, 0.39, 0.43);
const pale = rgb(0.94, 0.97, 0.96);
const fontDirectory = path.join(process.cwd(), "assets", "fonts");
const fontBytes = Promise.all([
  readFile(path.join(fontDirectory, "NotoSans-Regular.ttf")),
  readFile(path.join(fontDirectory, "NotoSans-Bold.ttf")),
  readFile(path.join(fontDirectory, "NotoSansDevanagari-Regular.ttf")),
  readFile(path.join(fontDirectory, "NotoSansDevanagari-Bold.ttf")),
]);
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
  return new Intl.DateTimeFormat("en-IN", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(typeof value === "string" ? new Date(value) : value);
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

export async function renderReportPdf(snapshot: ReportSnapshot, issue: ReportIssueMetadata) {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const [latinRegularBytes, latinBoldBytes, devanagariRegularBytes, devanagariBoldBytes] =
    await fontBytes;
  const regular: ReportFont = {
    latin: await document.embedFont(latinRegularBytes, { subset: true }),
    devanagari: await document.embedFont(devanagariRegularBytes, { subset: true }),
  };
  const bold: ReportFont = {
    latin: await document.embedFont(latinBoldBytes, { subset: true }),
    devanagari: await document.embedFont(devanagariBoldBytes, { subset: true }),
  };
  let page!: PDFPage;
  let y = 0;

  const addPage = () => {
    page = document.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;
    drawText(page, "BOSTAURUS LAB", bold, margin, y, 18, navy);
    drawText(
      page,
      "LABORATORY TEST REPORT",
      bold,
      pageWidth - margin - textWidth("LABORATORY TEST REPORT", bold, 10),
      y + 3,
      10,
      green,
    );
    y -= 28;
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageWidth - margin, y },
      thickness: 1.5,
      color: green,
    });
    y -= 22;
  };

  const ensure = (height: number) => {
    if (y - height < 58) {
      addPage();
      return true;
    }
    return false;
  };

  const line = (label: string, value: string, x = margin) => {
    const offset = Math.min(132, textWidth(label, bold, 8.5) + 8);
    const lines = wrap(value || "-", regular, 9, pageWidth - margin - x - offset);
    lines.forEach((text, index) => {
      const addedPage = ensure(17);
      if (index === 0 || addedPage) drawText(page, label, bold, x, y, 8.5, gray);
      drawText(page, text, regular, x + offset, y, 9, navy);
      y -= 12;
    });
    y -= 5;
  };

  const heading = (title: string) => {
    ensure(32);
    page.drawRectangle({
      x: margin,
      y: y - 4,
      width: pageWidth - margin * 2,
      height: 22,
      color: pale,
    });
    drawText(page, title, bold, margin + 8, y + 3, 10, navy);
    y -= 30;
  };

  const tableHeader = () => {
    ensure(28);
    const columns = [margin, margin + 190, margin + 292, margin + 362];
    drawText(page, "Parameter", bold, columns[0], y, 8, gray);
    drawText(page, "Result", bold, columns[1], y, 8, gray);
    drawText(page, "Unit", bold, columns[2], y, 8, gray);
    drawText(page, "Reference", bold, columns[3], y, 8, gray);
    y -= 13;
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageWidth - margin, y },
      thickness: 0.5,
      color: gray,
    });
    y -= 11;
    return columns;
  };

  addPage();
  drawText(
    page,
    `${snapshot.reportNumber}  |  Version ${snapshot.versionNumber}`,
    bold,
    margin,
    y,
    13,
    navy,
  );
  y -= 24;
  line("Booking", snapshot.booking.bookingNumber);
  line("Customer", snapshot.customer.fullName);
  line("Sample accession", snapshot.sample.accessionNumber);
  line("Sample type", `${snapshot.sample.sampleTypeName} (${snapshot.sample.sampleTypeCode})`);
  line("Received", date(snapshot.sample.receivedAt));
  line("Accepted", date(snapshot.sample.acceptedAt));
  line("Condition", snapshot.sample.condition.replaceAll("_", " "));
  if (snapshot.sample.receivedQuantity)
    line(
      "Received quantity",
      `${snapshot.sample.receivedQuantity}${snapshot.sample.quantityUnit ? ` ${snapshot.sample.quantityUnit}` : ""}`,
    );
  y -= 6;

  for (const test of snapshot.tests) {
    ensure(110);
    heading(`${test.testName} (${test.testCode}) - Test version ${test.testVersion}`);
    line("Completed", date(test.completedAt));
    let columns = tableHeader();
    for (const result of test.results) {
      const reference =
        result.referenceText || [result.referenceMin, result.referenceMax].some(Boolean)
          ? result.referenceText || `${result.referenceMin ?? "-"} to ${result.referenceMax ?? "-"}`
          : "-";
      const parameterLines = wrap(result.parameterName, regular, 8.5, 178);
      const valueLines = wrap(result.displayValue, bold, 8.5, 92);
      const unitLines = wrap(result.unit ?? "-", regular, 8.5, 60);
      const referenceLines = wrap(reference, regular, 8.2, 133);
      const rows = Math.max(
        parameterLines.length,
        valueLines.length,
        unitLines.length,
        referenceLines.length,
      );
      if (ensure(rows * 12 + 8)) columns = tableHeader();
      [parameterLines, valueLines, unitLines, referenceLines].forEach((lines, column) =>
        lines.forEach((text, index) =>
          drawText(
            page,
            text,
            column === 1 ? bold : regular,
            columns[column],
            y - index * 11,
            column === 3 ? 8.2 : 8.5,
            navy,
          ),
        ),
      );
      y -= rows * 12 + 8;
      page.drawLine({
        start: { x: margin, y: y + 3 },
        end: { x: pageWidth - margin, y: y + 3 },
        thickness: 0.25,
        color: rgb(0.82, 0.84, 0.86),
      });
    }
    y -= 8;
  }

  ensure(145);
  heading("Verification and issue");
  line("Generated", date(snapshot.generatedAt));
  line("Verified by", issue.verifiedBy ?? "Pending verification");
  line("Verified", date(issue.verifiedAt));
  line("Published / issued", date(issue.publishedAt));
  y -= 5;
  const note =
    "Reference information is provided for context. This report does not assign an abnormal result classification.";
  for (const text of wrap(note, regular, 8, pageWidth - margin * 2)) {
    ensure(12);
    drawText(page, text, regular, margin, y, 8, gray);
    y -= 11;
  }
  if (snapshot.laboratory.address || snapshot.laboratory.contact) {
    y -= 5;
    for (const text of [snapshot.laboratory.address, snapshot.laboratory.contact].filter(
      Boolean,
    ) as string[]) {
      for (const wrapped of wrap(text, regular, 8, pageWidth - margin * 2)) {
        ensure(12);
        drawText(page, wrapped, regular, margin, y, 8, gray);
        y -= 11;
      }
    }
  }

  const pages = document.getPages();
  pages.forEach((item, index) => {
    item.drawLine({
      start: { x: margin, y: 44 },
      end: { x: pageWidth - margin, y: 44 },
      thickness: 0.5,
      color: rgb(0.8, 0.82, 0.84),
    });
    drawText(item, "Bostaurus Lab - Confidential customer report", regular, margin, 29, 7.5, gray);
    const counter = `Page ${index + 1} of ${pages.length}`;
    drawText(
      item,
      counter,
      regular,
      pageWidth - margin - textWidth(counter, regular, 7.5),
      29,
      7.5,
      gray,
    );
  });
  document.setTitle(`${snapshot.reportNumber} v${snapshot.versionNumber}`);
  document.setAuthor("Bostaurus Lab");
  document.setSubject("Laboratory test report");
  document.setCreator("Bostaurus Lab reporting service");
  return document.save({ useObjectStreams: false });
}
