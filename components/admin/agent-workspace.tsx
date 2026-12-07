"use client";

import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Database,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageSquarePlus,
  Paperclip,
  Send,
  Sparkles,
  Trash2,
  Wrench,
  X,
  AlertCircle,
} from "lucide-react";
import type {
  AgentAttachmentRecord,
  AgentMessageRecord,
  AgentSessionDoc,
  AgentToolCallRecord,
} from "@/lib/db";
import { cn } from "@/lib/utils";

type SessionSummary = Omit<AgentSessionDoc, "messages">;

interface PendingAttachment extends AgentAttachmentRecord {
  localId: string;
  imageDataUrl?: string;
}

interface LiveToolState {
  id: string;
  name: string;
  args: unknown;
  status: "running" | "done" | "error";
  durationMs?: number;
  summary?: string;
  resultPreview?: unknown;
}

const MODELS = [
  { id: "deepsi-s1", label: "DeepSI-S1 (Agent chủ lực)" },
  { id: "deepsi-m1", label: "DeepSI-M1 (Nhanh)" },
  { id: "claude-sonnet-5", label: "Claude Sonnet 5 (Plus/Ultral)" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 (Plus/Ultral)" },
  { id: "claude-opus-4-8", label: "Claude Opus 4.8 (Plus/Ultral)" },
];

const QUICK_PROMPTS = [
  "Tổng hợp nhanh lượt truy cập tuần này, yêu cầu báo giá mới và hồ sơ ứng tuyển chưa đọc.",
  "Liệt kê các ảnh đang có trong thư viện Media và hướng dẫn chèn vào bài viết.",
  "Viết 1 bài tin tức về bảo trì hệ thống HVAC công nghiệp, tự phân loại chủ đề và lưu nháp.",
  "Kiểm tra cấu hình thông tin liên hệ, Facebook, Zalo hiện tại trong database.",
  "Liệt kê tất cả collection trong MongoDB và số lượng bản ghi từng bảng.",
];

function safeLink(raw: string): string | null {
  const url = raw.trim();
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  if (/^https?:\/\//i.test(url)) return url;
  return null;
}

function renderInlineMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g).filter(Boolean);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={idx} className="bg-cloud px-1.5 py-0.5 font-mono text-[0.76em] text-brand">
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const href = safeLink(linkMatch[2]);
      if (href) {
        const isInternal = href.startsWith("/");
        return isInternal ? (
          <Link
            key={idx}
            href={href}
            target="_blank"
            className="font-medium text-brand underline decoration-brand/40 underline-offset-2 hover:text-accent"
          >
            {linkMatch[1]}
          </Link>
        ) : (
          <a
            key={idx}
            href={href}
            target="_blank"
            rel="noreferrer noopener"
            className="font-medium text-brand underline decoration-brand/40 underline-offset-2 hover:text-accent"
          >
            {linkMatch[1]}
          </a>
        );
      }
    }
    return <span key={idx}>{part}</span>;
  });
}

function AgentMarkdown({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}/).filter((b) => b.trim().length > 0);
  return (
    <div className="space-y-2.5 text-[0.84rem] leading-relaxed text-ink-soft">
      {blocks.map((block, idx) => {
        const trimmed = block.trim();
        const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
        if (imgMatch) {
          const src = safeLink(imgMatch[2]);
          if (src) {
            return (
              <figure key={idx} className="my-2 overflow-hidden border border-line bg-cloud p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={imgMatch[1]} className="max-h-64 w-auto object-contain" />
                {imgMatch[1] ? (
                  <figcaption className="mt-1 text-[0.72rem] text-muted">{imgMatch[1]}</figcaption>
                ) : null}
              </figure>
            );
          }
        }
        if (trimmed.startsWith("### ")) {
          return (
            <h4 key={idx} className="pt-1 text-[0.9rem] font-semibold text-ink">
              {renderInlineMarkdown(trimmed.slice(4))}
            </h4>
          );
        }
        if (trimmed.startsWith("## ")) {
          return (
            <h3 key={idx} className="pt-1 text-[0.98rem] font-semibold text-ink">
              {renderInlineMarkdown(trimmed.slice(3))}
            </h3>
          );
        }
        const lines = trimmed.split("\n");
        if (lines.every((l) => /^[-*]\s+/.test(l.trim()))) {
          return (
            <ul key={idx} className="list-disc space-y-1 pl-5">
              {lines.map((l, i) => (
                <li key={i}>{renderInlineMarkdown(l.trim().replace(/^[-*]\s+/, ""))}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={idx} className="whitespace-pre-wrap">
            {renderInlineMarkdown(trimmed)}
          </p>
        );
      })}
    </div>
  );
}

function ToolCallCard({ item }: { item: LiveToolState | AgentToolCallRecord }) {
  const [open, setOpen] = useState(false);
  const isLive = "status" in item;
  const running = isLive && item.status === "running";
  const ok = isLive ? item.status === "done" : item.ok;
  const isDbTool = item.name.startsWith("db_");

  return (
    <div className="border border-line bg-cloud/70">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-cloud"
      >
        {running ? (
          <Loader2 className="size-3.5 shrink-0 animate-spin text-accent" />
        ) : ok ? (
          <CheckCircle2 className="size-3.5 shrink-0 text-green" />
        ) : (
          <AlertCircle className="size-3.5 shrink-0 text-danger" />
        )}
        {isDbTool ? (
          <Database className="size-3 shrink-0 text-brand" />
        ) : (
          <Wrench className="size-3 shrink-0 text-brand" />
        )}
        <span className="font-mono text-[0.7rem] font-semibold text-ink">{item.name}</span>
        {item.summary ? (
          <span className="min-w-0 flex-1 truncate text-[0.72rem] text-muted">
            — {item.summary}
          </span>
        ) : (
          <span className="flex-1 text-[0.72rem] text-muted">
            {running ? "Đang thực thi…" : ""}
          </span>
        )}
        {typeof item.durationMs === "number" ? (
          <span className="shrink-0 font-mono text-[0.62rem] text-muted/70">
            {item.durationMs}ms
          </span>
        ) : null}
        {open ? (
          <ChevronDown className="size-3.5 shrink-0 text-muted" />
        ) : (
          <ChevronRight className="size-3.5 shrink-0 text-muted" />
        )}
      </button>

      {open ? (
        <div className="space-y-2 border-t border-line bg-white p-3 text-[0.72rem]">
          <div>
            <p className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-muted">
              Tham số (Arguments)
            </p>
            <pre className="mt-1 max-h-40 overflow-auto bg-cloud p-2 font-mono text-[0.68rem] text-ink">
              {JSON.stringify(item.args ?? {}, null, 2)}
            </pre>
          </div>
          {item.resultPreview !== undefined ? (
            <div>
              <p className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-muted">
                Kết quả trả về (Output)
              </p>
              <pre className="mt-1 max-h-60 overflow-auto bg-cloud p-2 font-mono text-[0.68rem] text-ink">
                {JSON.stringify(item.resultPreview, null, 2)}
              </pre>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function attachmentIcon(kind: AgentAttachmentRecord["kind"]) {
  if (kind === "image") return <ImageIcon className="size-3.5 text-accent" />;
  if (kind === "spreadsheet") return <FileSpreadsheet className="size-3.5 text-green" />;
  return <FileText className="size-3.5 text-brand" />;
}

export function AgentWorkspace({
  initialSessions,
  initialSession,
  defaultModel,
}: {
  initialSessions: SessionSummary[];
  initialSession: AgentSessionDoc | null;
  defaultModel: string;
}) {
  const [sessions, setSessions] = useState<SessionSummary[]>(initialSessions);
  const [activeId, setActiveId] = useState<string | null>(initialSession?.id ?? null);
  const [messages, setMessages] = useState<AgentMessageRecord[]>(initialSession?.messages ?? []);
  const [model, setModel] = useState<string>(initialSession?.model || defaultModel || "deepsi-s1");
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);
  const [liveTools, setLiveTools] = useState<LiveToolState[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, liveTools, liveStatus]);

  const refreshSessions = async () => {
    const res = await fetch("/api/admin/agent/sessions");
    if (res.ok) {
      const data = (await res.json()) as { sessions?: SessionSummary[] };
      if (data.sessions) setSessions(data.sessions);
    }
  };

  const selectSession = async (id: string) => {
    if (busy) return;
    setError(null);
    const res = await fetch(`/api/admin/agent/sessions/${encodeURIComponent(id)}`);
    if (!res.ok) return;
    const data = (await res.json()) as { session?: AgentSessionDoc };
    if (data.session) {
      setActiveId(data.session.id);
      setMessages(data.session.messages ?? []);
      setModel(data.session.model || defaultModel);
    }
  };

  const startNewSession = () => {
    if (busy) return;
    setActiveId(null);
    setMessages([]);
    setAttachments([]);
    setLiveTools([]);
    setError(null);
  };

  const removeSession = async (id: string) => {
    if (busy) return;
    await fetch(`/api/admin/agent/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeId === id) {
      setActiveId(null);
      setMessages([]);
    }
  };

  const uploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setUploading(true);
    setError(null);

    for (const file of list) {
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/admin/agent/upload", { method: "POST", body: fd });
        const data = (await res.json()) as {
          ok?: boolean;
          attachment?: AgentAttachmentRecord;
          imageDataUrl?: string;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.attachment) {
          setError(data.error || `Không thể tải lên ${file.name}`);
          continue;
        }
        setAttachments((prev) => [
          ...prev,
          {
            ...data.attachment!,
            localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            imageDataUrl: data.imageDataUrl,
          },
        ]);
      } catch {
        setError(`Lỗi kết nối khi tải lên ${file.name}`);
      }
    }
    setUploading(false);
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if ((!text && attachments.length === 0) || busy || uploading) return;

    setError(null);
    setBusy(true);
    setLiveTools([]);
    setLiveStatus("Đang kết nối AGENT DeepSI…");

    const outgoingAttachments = [...attachments];
    const optimisticUserMsg: AgentMessageRecord = {
      id: `local-${Date.now()}`,
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
      attachments: outgoingAttachments.map(({ localId: _, imageDataUrl: __, ...rest }) => rest),
    };

    setMessages((prev) => [...prev, optimisticUserMsg]);
    if (!overrideText) setInput("");
    setAttachments([]);

    try {
      const response = await fetch("/api/admin/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeId ?? undefined,
          message: text,
          model,
          attachments: outgoingAttachments.map(({ localId: _, ...rest }) => rest),
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`Lỗi máy chủ (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const lines = frame.split("\n");
          let eventName = "message";
          const dataLines: string[] = [];
          for (const line of lines) {
            if (line.startsWith("event:")) eventName = line.slice(6).trim();
            else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
          }
          if (dataLines.length === 0) continue;
          const payload = JSON.parse(dataLines.join("\n")) as Record<string, unknown>;

          if (eventName === "session" && typeof payload.sessionId === "string") {
            setActiveId(payload.sessionId);
          } else if (eventName === "status" && typeof payload.text === "string") {
            setLiveStatus(payload.text);
          } else if (eventName === "tool_start") {
            setLiveTools((prev) => [
              ...prev,
              {
                id: String(payload.id),
                name: String(payload.name),
                args: payload.args,
                status: "running",
              },
            ]);
          } else if (eventName === "tool_result") {
            const toolId = String(payload.id);
            const ok = Boolean(payload.ok);
            setLiveTools((prev) =>
              prev.map((t) =>
                t.id === toolId
                  ? {
                      ...t,
                      status: ok ? "done" : "error",
                      durationMs: Number(payload.durationMs ?? 0),
                      summary: String(payload.summary ?? ""),
                      resultPreview: payload.resultPreview,
                    }
                  : t,
              ),
            );
          } else if (eventName === "assistant_message") {
            const msg = payload as unknown as AgentMessageRecord;
            setMessages((prev) => [...prev, msg]);
            setLiveTools([]);
            setLiveStatus(null);
          } else if (eventName === "error") {
            setError(String(payload.message || "Lỗi xử lý Agent."));
          }
        }
      }

      await refreshSessions();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kết nối AGENT DeepSI.");
    } finally {
      setBusy(false);
      setLiveStatus(null);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = e.clipboardData?.files;
    if (files && files.length > 0) {
      e.preventDefault();
      void uploadFiles(files);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer?.files?.length) {
      void uploadFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="flex h-[calc(100vh-8.5rem)] min-h-[580px] flex-col gap-4 lg:flex-row">
      {/* Left: Sessions History */}
      <aside className="flex w-full shrink-0 flex-col border border-line bg-white lg:w-64">
        <div className="border-b border-line p-3">
          <button
            type="button"
            onClick={startNewSession}
            disabled={busy}
            className="btn btn-primary btn-sm w-full"
          >
            <MessageSquarePlus className="size-3.5" />
            Phiên chat mới
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          <p className="px-2 py-1.5 font-mono text-[0.56rem] uppercase tracking-[0.14em] text-muted/70">
            Lịch sử ({sessions.length})
          </p>
          {sessions.length ? (
            <ul className="space-y-1">
              {sessions.map((s) => (
                <li
                  key={s.id}
                  className={cn(
                    "group flex items-center gap-1 border px-2.5 py-2 transition-colors",
                    activeId === s.id
                      ? "border-brand/40 bg-brand-050 text-ink"
                      : "border-transparent text-ink-soft hover:bg-cloud",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => void selectSession(s.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-[0.76rem] font-medium">{s.title}</p>
                    <p className="mt-0.5 font-mono text-[0.56rem] text-muted/70">{s.model}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeSession(s.id)}
                    aria-label="Xoá phiên"
                    className="p-1 text-muted/50 opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-2 py-6 text-center text-[0.74rem] text-muted">
              Chưa có cuộc trò chuyện nào.
            </p>
          )}
        </div>
      </aside>

      {/* Main Chat Area */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={cn(
          "relative flex min-w-0 flex-1 flex-col border border-line bg-white",
          dragActive && "ring-2 ring-accent",
        )}
      >
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center bg-brand text-white">
              <Bot className="size-4" />
            </span>
            <div>
              <h1 className="text-[1rem] font-semibold text-ink">AGENT DeepSI</h1>
              <p className="text-[0.7rem] text-muted">
                Toàn quyền quản trị CMS, MongoDB, Media, OCR &amp; đọc file (Ảnh, DOCX, PDF, Excel)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="deepsi-model" className="font-mono text-[0.6rem] uppercase text-muted">
              Model
            </label>
            <select
              id="deepsi-model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              disabled={busy}
              className="select !w-auto !py-1.5 !text-[0.76rem]"
            >
              {MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </header>

        {/* Messages */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {messages.length === 0 && !busy ? (
            <div className="mx-auto max-w-2xl py-6">
              <div className="border border-line bg-cloud p-6">
                <p className="flex items-center gap-2 font-mono text-[0.62rem] uppercase tracking-[0.16em] text-accent">
                  <Sparkles className="size-3.5" /> Trợ lý AI toàn quyền quản trị
                </p>
                <h2 className="mt-2 text-[1.15rem] font-semibold text-ink">
                  Ra lệnh trực tiếp để thêm, sửa, xoá, thống kê hoặc đọc tài liệu
                </h2>
                <p className="mt-1.5 text-[0.8rem] leading-relaxed text-muted">
                  Bạn có thể tải lên ảnh, file Word (.docx), PDF, Excel (.xlsx) rồi yêu cầu Agent
                  đọc dữ liệu, viết bài tin tức/dự án và tự động chèn ảnh vào bài. Mọi bước gọi tool
                  và truy vấn MongoDB sẽ hiển thị trực tiếp bên dưới.
                </p>

                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="border border-line bg-white p-3 text-left text-[0.76rem] leading-relaxed text-ink-soft transition-colors hover:border-brand/40 hover:text-brand"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex flex-col gap-2",
                msg.role === "user" ? "items-end" : "items-start",
              )}
            >
              <div
                className={cn(
                  "max-w-3xl border px-4 py-3",
                  msg.role === "user"
                    ? "border-brand bg-brand text-white"
                    : "w-full border-line bg-white text-ink",
                )}
              >
                {msg.role === "user" ? (
                  <div className="space-y-2.5">
                    {msg.attachments && msg.attachments.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {msg.attachments.map((att, i) => (
                          <div
                            key={`${att.name}-${i}`}
                            className="flex items-center gap-2 border border-white/25 bg-white/10 px-2.5 py-1.5 text-[0.72rem]"
                          >
                            {att.kind === "image" && att.url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={att.url}
                                alt={att.name}
                                className="size-7 object-cover"
                              />
                            ) : (
                              attachmentIcon(att.kind)
                            )}
                            <span className="max-w-[180px] truncate">{att.name}</span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {msg.content ? (
                      <p className="whitespace-pre-wrap text-[0.84rem] leading-relaxed">
                        {msg.content}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {msg.toolCalls && msg.toolCalls.length > 0 ? (
                      <div className="space-y-1.5">
                        <p className="font-mono text-[0.58rem] uppercase tracking-[0.14em] text-muted">
                          Tool &amp; Database Execution ({msg.toolCalls.length})
                        </p>
                        {msg.toolCalls.map((tc) => (
                          <ToolCallCard key={tc.id} item={tc} />
                        ))}
                      </div>
                    ) : null}
                    <AgentMarkdown content={msg.content} />
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Live tool execution while streaming */}
          {busy ? (
            <div className="w-full max-w-3xl space-y-2 border border-brand/25 bg-brand-050/40 p-4">
              <div className="flex items-center gap-2 text-[0.78rem] font-medium text-brand">
                <Loader2 className="size-4 animate-spin text-accent" />
                <span>{liveStatus || "Đang xử lý…"}</span>
              </div>
              {liveTools.length > 0 ? (
                <div className="space-y-1.5 pt-1">
                  {liveTools.map((tc) => (
                    <ToolCallCard key={tc.id} item={tc} />
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {error ? (
            <div className="flex items-center gap-2 border border-danger/30 bg-danger/[0.04] px-4 py-3 text-[0.8rem] text-danger">
              <AlertCircle className="size-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <div className="border-t border-line bg-cloud/50 p-4">
          {attachments.length > 0 ? (
            <div className="mb-3 flex flex-wrap gap-2">
              {attachments.map((att) => (
                <div
                  key={att.localId}
                  className="flex items-center gap-2 border border-line bg-white px-2.5 py-1.5 text-[0.74rem]"
                >
                  {att.kind === "image" && att.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={att.url} alt={att.name} className="size-7 object-cover" />
                  ) : (
                    attachmentIcon(att.kind)
                  )}
                  <div className="min-w-0">
                    <p className="max-w-[160px] truncate font-medium text-ink">{att.name}</p>
                    {att.url ? (
                      <p className="max-w-[160px] truncate font-mono text-[0.58rem] text-muted">
                        {att.url}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((item) => item.localId !== att.localId))
                    }
                    className="text-muted hover:text-danger"
                    aria-label="Gỡ tệp"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy || uploading}
              className="btn btn-outline btn-sm h-11 shrink-0 bg-white px-3"
              title="Đính kèm Ảnh, Word (.docx), PDF, Excel (.xlsx/.csv), TXT/MD"
            >
              {uploading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Paperclip className="size-4" />
              )}
              <span className="hidden sm:inline">Tải file</span>
            </button>

            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              disabled={busy}
              rows={2}
              placeholder="Nhập yêu cầu cho AGENT DeepSI (VD: Đọc file đính kèm và đăng thành bài tin tức, chèn ảnh vào giữa bài)…"
              className="textarea min-h-[44px] flex-1 bg-white py-2.5 text-[0.84rem]"
            />

            <button
              type="button"
              onClick={() => void sendMessage()}
              disabled={busy || uploading || (!input.trim() && attachments.length === 0)}
              className="btn btn-primary h-11 shrink-0 px-4"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              <span className="hidden sm:inline">Gửi</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,.avif,.svg,.docx,.pdf,.xlsx,.csv,.txt,.md,.json"
            onChange={(e) => {
              if (e.target.files?.length) void uploadFiles(e.target.files);
              e.target.value = "";
            }}
            className="sr-only"
          />
        </div>
      </section>
    </div>
  );
}
