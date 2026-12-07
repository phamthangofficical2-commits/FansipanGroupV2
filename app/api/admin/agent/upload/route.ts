import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { processAgentUpload } from "@/lib/agent/files";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Dữ liệu form không hợp lệ." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ ok: false, error: "Chưa chọn tệp." }, { status: 400 });
  }

  try {
    const result = await processAgentUpload(file);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Không đọc được tệp." },
      { status: 422 },
    );
  }
}
