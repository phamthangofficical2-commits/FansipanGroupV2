import path from "path";
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import {
  deletePublicUpload,
  listMediaLibrary,
  saveImageFromRemoteUrl,
  savePublicUpload,
} from "@/lib/storage";

export const runtime = "nodejs";

const VALID_FOLDERS = new Set([
  "editor",
  "news",
  "projects",
  "banners",
  "partners",
  "capabilities",
  "documents",
]);

export async function GET(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const folder = searchParams.get("folder") || undefined;
  const media = await listMediaLibrary(folder, 200);
  return NextResponse.json({ ok: true, ...media });
}

export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = (await request.json().catch(() => ({}))) as {
      url?: string;
      folder?: string;
      filename?: string;
    };
    if (!body.url) {
      return NextResponse.json({ ok: false, error: "Thiếu URL ảnh." }, { status: 400 });
    }
    const folder = (VALID_FOLDERS.has(body.folder || "") ? body.folder : "editor") as
      | "editor"
      | "news"
      | "projects"
      | "banners"
      | "partners"
      | "capabilities"
      | "documents";
    const result = await saveImageFromRemoteUrl(body.url, folder, body.filename);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, urls: [result.url] });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Form không hợp lệ." }, { status: 400 });
  }

  const folderRaw = String(formData.get("folder") ?? "editor");
  const folder = (VALID_FOLDERS.has(folderRaw) ? folderRaw : "editor") as
    | "editor"
    | "news"
    | "projects"
    | "banners"
    | "partners"
    | "capabilities"
    | "documents";

  const files = [...formData.getAll("files"), ...formData.getAll("file")].filter(
    (entry): entry is File => entry instanceof File && entry.size > 0,
  );
  if (files.length === 0) {
    return NextResponse.json({ ok: false, error: "Chưa chọn tệp." }, { status: 400 });
  }

  const urls: string[] = [];
  const errors: string[] = [];

  for (const file of files) {
    const ext = path.extname(file.name).toLowerCase();
    const kind = [".pdf", ".doc", ".docx"].includes(ext) ? "document" : "image";
    const stored = await savePublicUpload(file, folder, kind);
    if (stored.ok) urls.push(stored.url);
    else errors.push(`${file.name}: ${stored.error === "size" ? "quá dung lượng" : "sai định dạng"}`);
  }

  if (urls.length === 0) {
    return NextResponse.json(
      { ok: false, error: errors.join(", ") || "Upload thất bại." },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true, urls, errors });
}

export async function DELETE(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") || "";
  if (!id) {
    return NextResponse.json({ ok: false, error: "missing-id" }, { status: 400 });
  }
  const deleted = await deletePublicUpload(id);
  return NextResponse.json({ ok: deleted });
}
