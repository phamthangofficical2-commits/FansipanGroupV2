import "server-only";
import path from "path";
import ExcelJS from "exceljs";
import type { AgentAttachmentRecord } from "@/lib/db";
import { extractDocument } from "@/lib/import";
import { savePublicUpload } from "@/lib/storage";

const MAX_CONTEXT_TEXT = 28_000;
const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".svg"]);
const DOC_EXT = new Set([".docx", ".pdf"]);
const SHEET_EXT = new Set([".xlsx", ".csv"]);
const TEXT_EXT = new Set([".txt", ".md", ".json"]);

function cellToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "object") {
    if ("text" in val && typeof val.text === "string") return val.text;
    if ("result" in val && val.result !== undefined) return String(val.result);
    if ("richText" in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text).join("");
    }
    if (val instanceof Date) return val.toISOString().slice(0, 10);
    return JSON.stringify(val);
  }
  return String(val);
}

async function parseSpreadsheet(buffer: Buffer, ext: string): Promise<string> {
  if (ext === ".csv") {
    return buffer.toString("utf8").slice(0, MAX_CONTEXT_TEXT);
  }

  const workbook = new ExcelJS.Workbook();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await workbook.xlsx.load(buffer as any);
  const parts: string[] = [];

  workbook.eachSheet((sheet) => {
    const rows: string[] = [];
    let count = 0;
    sheet.eachRow({ includeEmpty: false }, (row) => {
      if (count >= 120) return;
      const cells: string[] = [];
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        if (colNumber <= 20) cells.push(cellToString(cell.value).trim());
      });
      if (cells.some(Boolean)) {
        rows.push(`| ${cells.join(" | ")} |`);
        count += 1;
      }
    });
    parts.push(
      `### Sheet: ${sheet.name} (${sheet.rowCount} dòng)\n${rows.join("\n")}${
        sheet.rowCount > 120 ? `\n... (đã hiển thị 120/${sheet.rowCount} dòng)` : ""
      }`,
    );
  });

  return parts.join("\n\n").slice(0, MAX_CONTEXT_TEXT);
}

export interface ParsedAgentUpload {
  attachment: AgentAttachmentRecord;
  imageDataUrl?: string;
}

export async function processAgentUpload(file: File): Promise<ParsedAgentUpload> {
  if (!file || file.size === 0) {
    throw new Error("Tệp trống.");
  }

  const ext = path.extname(file.name).toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());

  if (IMAGE_EXT.has(ext)) {
    const saved = await savePublicUpload(file, "editor", "image");
    if (!saved.ok) {
      throw new Error(
        saved.error === "size"
          ? "Ảnh vượt quá 10 MB."
          : "Định dạng ảnh không hợp lệ (hỗ trợ JPG, PNG, WEBP, AVIF, SVG).",
      );
    }

    const mime = file.type || (ext === ".svg" ? "image/svg+xml" : `image/${ext.slice(1)}`);
    const canVision = ext !== ".svg" && buffer.length <= 4 * 1024 * 1024;
    const imageDataUrl = canVision
      ? `data:${mime};base64,${buffer.toString("base64")}`
      : undefined;

    return {
      attachment: {
        name: file.name,
        kind: "image",
        mimeType: mime,
        size: file.size,
        url: saved.url,
        extractedText: `Đã tải ảnh lên thư viện tại URL: ${saved.url}. Có thể dùng URL này làm ảnh bìa, banner, logo hoặc chèn vào bài viết bằng cú pháp ![Mô tả](${saved.url}).`,
      },
      imageDataUrl,
    };
  }

  if (DOC_EXT.has(ext)) {
    const stored = await savePublicUpload(file, "documents", "document");
    const docUrl = stored.ok ? stored.url : undefined;
    let extractedText = "";

    try {
      const parsed = await extractDocument(file.name, buffer);
      extractedText = [
        `Tiêu đề gợi ý: ${parsed.title}`,
        `Chủ đề gợi ý: ${parsed.category}`,
        `Tags gợi ý: ${parsed.tags.join(", ")}`,
        docUrl ? `URL tài liệu đã lưu: ${docUrl}` : "",
        `--- Nội dung trích xuất ---`,
        parsed.body,
      ]
        .filter(Boolean)
        .join("\n")
        .slice(0, MAX_CONTEXT_TEXT);
    } catch {
      extractedText =
        `File ${file.name} không có text lớp văn bản (có thể là PDF scan).` +
        (docUrl ? ` URL đã lưu: ${docUrl}` : "");
    }

    return {
      attachment: {
        name: file.name,
        kind: "document",
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        url: docUrl,
        extractedText,
      },
    };
  }

  if (SHEET_EXT.has(ext)) {
    if (file.size > 12 * 1024 * 1024) {
      throw new Error("File Excel/CSV vượt quá 12 MB.");
    }
    const extractedText = await parseSpreadsheet(buffer, ext);
    return {
      attachment: {
        name: file.name,
        kind: "spreadsheet",
        mimeType: file.type || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        size: file.size,
        extractedText,
      },
    };
  }

  if (TEXT_EXT.has(ext)) {
    if (file.size > 5 * 1024 * 1024) {
      throw new Error("File văn bản vượt quá 5 MB.");
    }
    return {
      attachment: {
        name: file.name,
        kind: "text",
        mimeType: file.type || "text/plain",
        size: file.size,
        extractedText: buffer.toString("utf8").slice(0, MAX_CONTEXT_TEXT),
      },
    };
  }

  throw new Error(
    "Định dạng chưa hỗ trợ. Hỗ trợ: Ảnh (JPG/PNG/WEBP/AVIF/SVG), Word (.docx), PDF (.pdf), Excel (.xlsx/.csv), TXT/MD/JSON.",
  );
}
