"use client";

import { useRef, useState, type DragEvent } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  FolderOpen,
  ImagePlus,
  Link2,
  Loader2,
  Search,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type { StaticMediaItem, UploadedMediaItem } from "@/lib/storage";
import { cn } from "@/lib/utils";

const FOLDERS = [
  { id: "news", label: "Tin tức (news)" },
  { id: "projects", label: "Dự án (projects)" },
  { id: "banners", label: "Banner (banners)" },
  { id: "partners", label: "Đối tác (partners)" },
  { id: "editor", label: "Chung / Editor (editor)" },
  { id: "documents", label: "Tài liệu PDF/DOCX (documents)" },
];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MediaLibrary({
  initialUploaded,
  initialStatic,
}: {
  initialUploaded: UploadedMediaItem[];
  initialStatic: StaticMediaItem[];
}) {
  const [uploaded, setUploaded] = useState<UploadedMediaItem[]>(initialUploaded);
  const [staticImages, setStaticImages] = useState<StaticMediaItem[]>(initialStatic);
  const [folder, setFolder] = useState("news");
  const [tab, setTab] = useState<"all" | "uploaded" | "static">("all");
  const [query, setQuery] = useState("");
  const [remoteUrl, setRemoteUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const reload = async () => {
    const res = await fetch("/api/admin/media");
    if (res.ok) {
      const data = (await res.json()) as {
        uploaded?: UploadedMediaItem[];
        staticImages?: StaticMediaItem[];
      };
      if (data.uploaded) setUploaded(data.uploaded);
      if (data.staticImages) setStaticImages(data.staticImages);
    }
  };

  const uploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (!list.length) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append("folder", folder);
      for (const f of list) fd.append("files", f);
      const res = await fetch("/api/admin/media", { method: "POST", body: fd });
      const data = (await res.json()) as { ok?: boolean; urls?: string[]; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Tải tệp lên thất bại.");
      } else {
        setMessage(`Đã tải lên ${data.urls?.length ?? 0} tệp vào MongoDB.`);
        await reload();
      }
    } catch {
      setError("Lỗi kết nối khi tải tệp.");
    } finally {
      setBusy(false);
    }
  };

  const importFromUrl = async () => {
    const clean = remoteUrl.trim();
    if (!clean) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: clean, folder }),
      });
      const data = (await res.json()) as { ok?: boolean; urls?: string[]; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Không thể nhập ảnh từ URL này.");
      } else {
        setRemoteUrl("");
        setMessage(`Đã lưu ảnh về thư viện: ${data.urls?.[0]}`);
        await reload();
      }
    } catch {
      setError("Lỗi kết nối khi tải URL ảnh.");
    } finally {
      setBusy(false);
    }
  };

  const deleteItem = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      await fetch(`/api/admin/media?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      setUploaded((prev) => prev.filter((item) => item.id !== id));
      setMessage("Đã xoá tệp khỏi thư viện MongoDB.");
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (text: string, tag: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(tag);
    window.setTimeout(() => setCopied(null), 1800);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer?.files?.length) void uploadFiles(e.dataTransfer.files);
  };

  const q = query.trim().toLowerCase();
  const filteredUploaded = uploaded.filter(
    (item) =>
      !q ||
      item.filename.toLowerCase().includes(q) ||
      item.folder.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q),
  );
  const filteredStatic = staticImages.filter(
    (item) =>
      !q ||
      item.filename.toLowerCase().includes(q) ||
      item.folder.toLowerCase().includes(q) ||
      item.url.toLowerCase().includes(q),
  );

  return (
    <div className="space-y-5">
      {/* Upload box */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={onDrop}
        className={cn(
          "border border-dashed bg-white p-5 transition-colors",
          dragActive ? "border-accent bg-brand-050/40" : "border-line",
        )}
      >
        <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-4">
            <label htmlFor="media-folder" className="field-label">
              Thư mục lưu
            </label>
            <select
              id="media-folder"
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              className="select mt-1.5 text-[0.82rem]"
            >
              {FOLDERS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-5">
            <label htmlFor="remote-url" className="field-label">
              Hoặc dán link ảnh từ mạng để lưu về kho
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="remote-url"
                value={remoteUrl}
                onChange={(e) => setRemoteUrl(e.target.value)}
                placeholder="https://example.com/image.jpg"
                className="input font-mono text-[0.78rem]"
              />
              <button
                type="button"
                onClick={() => void importFromUrl()}
                disabled={busy || !remoteUrl.trim()}
                className="btn btn-outline btn-sm shrink-0"
              >
                <Link2 className="size-3.5" />
                Lưu URL
              </button>
            </div>
          </div>

          <div className="lg:col-span-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
              className="btn btn-primary w-full"
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <UploadCloud className="size-4" />
              )}
              {busy ? "Đang tải…" : "Chọn ảnh / PDF tải lên"}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp,.avif,.svg,.pdf,.doc,.docx"
              onChange={(e) => {
                if (e.target.files?.length) void uploadFiles(e.target.files);
                e.target.value = "";
              }}
              className="sr-only"
            />
          </div>
        </div>

        <p className="mt-3 flex items-center gap-1.5 text-[0.72rem] text-muted">
          <ImagePlus className="size-3.5 text-brand" />
          Kéo thả nhiều ảnh (JPG, PNG, WEBP, AVIF, SVG ≤ 10 MB) hoặc tài liệu (PDF/DOCX ≤ 14 MB)
          vào khung này. Ảnh được lưu trực tiếp trong MongoDB và cấp URL <code className="font-mono">/api/media/...</code>.
        </p>

        {message ? (
          <p className="mt-3 border border-green/25 bg-green/[0.05] px-3 py-2 text-[0.76rem] text-green">
            {message}
          </p>
        ) : null}
        {error ? (
          <p className="mt-3 border border-danger/25 bg-danger/[0.04] px-3 py-2 text-[0.76rem] text-danger">
            {error}
          </p>
        ) : null}
      </div>

      {/* Filter & Search bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-line bg-white p-3">
        <div className="flex flex-wrap gap-1">
          {[
            { id: "all", label: `Tất cả (${uploaded.length + staticImages.length})` },
            { id: "uploaded", label: `Đã tải lên MongoDB (${uploaded.length})` },
            { id: "static", label: `Ảnh sẵn website (${staticImages.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={cn(
                "px-3 py-1.5 text-[0.74rem] font-medium transition-colors",
                tab === item.id
                  ? "bg-brand text-white"
                  : "text-muted hover:bg-cloud hover:text-ink",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên file hoặc thư mục…"
            className="input !py-1.5 !pl-8 text-[0.78rem]"
          />
        </div>
      </div>

      {/* Uploaded section */}
      {(tab === "all" || tab === "uploaded") && (
        <section className="border border-line bg-white">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <h2 className="text-[0.9rem] font-semibold text-ink">
              Tệp đã tải lên MongoDB ({filteredUploaded.length})
            </h2>
          </div>

          {filteredUploaded.length ? (
            <div className="grid gap-4 p-5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
              {filteredUploaded.map((item) => {
                const isImage = item.contentType.startsWith("image/");
                const md = `![${item.filename.replace(/\.[^.]+$/, "")}](${item.id})`;
                return (
                  <div key={item.id} className="flex flex-col border border-line bg-cloud/50">
                    <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden bg-sky">
                      {isImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.id}
                          alt={item.filename}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <FileText className="size-8 text-brand/60" />
                      )}
                      <span className="absolute left-2 top-2 bg-navy/85 px-1.5 py-0.5 font-mono text-[0.52rem] uppercase text-white">
                        {item.folder}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-3">
                      <div>
                        <p className="truncate text-[0.78rem] font-medium text-ink" title={item.filename}>
                          {item.filename}
                        </p>
                        <p className="mt-0.5 truncate font-mono text-[0.62rem] text-muted">
                          {formatBytes(item.size)} · {item.id}
                        </p>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void copyText(item.id, `url:${item.id}`)}
                          className="inline-flex items-center gap-1 border border-line bg-white px-2 py-1 text-[0.66rem] font-medium text-ink hover:border-brand hover:text-brand"
                        >
                          {copied === `url:${item.id}` ? (
                            <Check className="size-3 text-green" />
                          ) : (
                            <Copy className="size-3" />
                          )}
                          Copy URL
                        </button>
                        {isImage ? (
                          <button
                            type="button"
                            onClick={() => void copyText(md, `md:${item.id}`)}
                            className="inline-flex items-center gap-1 border border-line bg-white px-2 py-1 text-[0.66rem] font-medium text-ink hover:border-brand hover:text-brand"
                          >
                            {copied === `md:${item.id}` ? (
                              <Check className="size-3 text-green" />
                            ) : (
                              <Copy className="size-3" />
                            )}
                            Markdown
                          </button>
                        ) : null}
                        <a
                          href={item.id}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex size-7 items-center justify-center border border-line bg-white text-muted hover:text-brand"
                          title="Mở tệp"
                        >
                          <ExternalLink className="size-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => void deleteItem(item.id)}
                          disabled={busy}
                          className="ml-auto inline-flex size-7 items-center justify-center border border-line bg-white text-muted hover:border-danger/40 hover:text-danger"
                          title="Xoá khỏi MongoDB"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="px-6 py-10 text-center">
              <FolderOpen className="mx-auto size-7 text-muted/40" />
              <p className="mt-2 text-[0.8rem] text-muted">
                Chưa có tệp nào được tải lên MongoDB. Hãy kéo thả ảnh ở khung phía trên để thêm.
              </p>
            </div>
          )}
        </section>
      )}

      {/* Static website images */}
      {(tab === "all" || tab === "static") && (
        <section className="border border-line bg-white">
          <div className="border-b border-line px-5 py-3">
            <h2 className="text-[0.9rem] font-semibold text-ink">
              Ảnh gốc có sẵn trên website ({filteredStatic.length})
            </h2>
          </div>

          <div className="grid gap-4 p-5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {filteredStatic.map((item) => {
              const md = `![${item.filename.replace(/\.[^.]+$/, "")}](${item.url})`;
              return (
                <div key={item.url} className="flex flex-col border border-line bg-cloud/50">
                  <div className="relative aspect-[16/10] overflow-hidden bg-sky">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.url}
                      alt={item.filename}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                    <span className="absolute left-2 top-2 bg-brand/85 px-1.5 py-0.5 font-mono text-[0.52rem] uppercase text-white">
                      {item.folder}
                    </span>
                  </div>
                  <div className="p-3">
                    <p className="truncate text-[0.78rem] font-medium text-ink" title={item.filename}>
                      {item.filename}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[0.62rem] text-muted">{item.url}</p>
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copyText(item.url, `url:${item.url}`)}
                        className="inline-flex items-center gap-1 border border-line bg-white px-2 py-1 text-[0.66rem] font-medium text-ink hover:border-brand hover:text-brand"
                      >
                        {copied === `url:${item.url}` ? (
                          <Check className="size-3 text-green" />
                        ) : (
                          <Copy className="size-3" />
                        )}
                        Copy URL
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyText(md, `md:${item.url}`)}
                        className="inline-flex items-center gap-1 border border-line bg-white px-2 py-1 text-[0.66rem] font-medium text-ink hover:border-brand hover:text-brand"
                      >
                        {copied === `md:${item.url}` ? (
                          <Check className="size-3 text-green" />
                        ) : (
                          <Copy className="size-3" />
                        )}
                        Markdown
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
