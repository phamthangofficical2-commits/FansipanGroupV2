import { listMediaLibrary } from "@/lib/storage";
import { MediaLibrary } from "@/components/admin/media-library";

export const metadata = { title: "Thư viện Media" };
export const dynamic = "force-dynamic";

export default async function AdminMediaPage() {
  const { uploaded, staticImages } = await listMediaLibrary(undefined, 200);

  return (
    <div>
      <div>
        <p className="font-mono text-[0.6rem] uppercase tracking-[0.18em] text-accent">
          Kho lưu trữ
        </p>
        <h1 className="mt-2 text-[1.7rem] font-semibold tracking-[-0.03em] text-ink">
          Thư viện Media
        </h1>
        <p className="mt-1.5 max-w-2xl text-[0.8rem] leading-relaxed text-muted">
          Tải ảnh hoặc tài liệu lên kho MongoDB, lưu ảnh từ link mạng, lấy nhanh URL hoặc mã
          Markdown để chèn vào tin tức, dự án, banner và đối tác (hoặc để AGENT DeepSI tự dùng).
        </p>
      </div>

      <div className="mt-6">
        <MediaLibrary initialUploaded={uploaded} initialStatic={staticImages} />
      </div>
    </div>
  );
}
