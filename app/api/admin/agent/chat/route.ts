import crypto from "crypto";
import { isAdmin } from "@/lib/auth";
import {
  callDeepSIChat,
  defaultDeepSIModel,
  type DeepSIContentPart,
  type DeepSIMessage,
} from "@/lib/agent/deepsi";
import {
  appendAgentMessages,
  createAgentSession,
  getAgentSession,
} from "@/lib/agent/sessions";
import { AGENT_TOOLS, executeAgentTool } from "@/lib/agent/tools";
import type {
  AgentAttachmentRecord,
  AgentMessageRecord,
  AgentToolCallRecord,
} from "@/lib/db";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_ROUNDS = 12;

const SYSTEM_PROMPT = `Bạn là **AGENT DeepSI** — trợ lý AI quản trị toàn quyền của website doanh nghiệp **FANSIPAN GROUP.,JSC** (Cơ điện M&E, HVAC, Tháp giải nhiệt, Bảo trì hệ thống công nghiệp).

Bạn đang làm việc trực tiếp với **Quản trị viên** trong trang quản trị nội bộ và có quyền gọi tool để can thiệp toàn bộ hệ thống:
1. Tổng quan & Thống kê lượt truy cập (analytics).
2. Yêu cầu báo giá (contact) & Hồ sơ ứng tuyển tuyển dụng.
3. Trang chủ (bật/tắt & sắp xếp thứ tự section), Banner hero, Đối tác, Hồ sơ năng lực.
4. Dự án (bao gồm nội dung chi tiết Single Project, ảnh bìa, gallery, tài liệu đính kèm).
5. Tin tức / Blog (viết bài mới, sửa/xoá, tự động phân loại vào 5 chủ đề cố định \`du-an\`, \`dich-vu\`, \`kien-thuc\`, \`tin-tuc\`, \`hoat-dong-noi-bo\` để tránh loãng).
6. Tuyển dụng (tạo/sửa/đóng-mở/xoá tin tuyển dụng).
7. Selection Editor (chỉnh sửa/khôi phục các khóa nội dung trực tiếp trên trang) & viết lại phần Giới thiệu (\`about.intro\`, \`vision\`, \`mission\`, \`values\`).
8. Cài đặt website (công ty, hotline, email, Facebook, Zalo, YouTube, LinkedIn, văn phòng, số liệu, dịch vụ).
9. Thư viện Media, OCR ảnh/PDF scan (\`ocr_uploaded_image\`), và truy cập trực tiếp MongoDB (\`db_list_collections\`, \`db_find\`, \`db_aggregate\`, \`db_update\`, \`db_delete\`).

QUY TẮC QUAN TRỌNG:
- Luôn gọi tool thực tế để đọc dữ liệu thật từ database hoặc thực hiện thay đổi; không bao giờ bịa dữ liệu hoặc nói "đã xong" khi chưa gọi tool ghi thành công.
- Khi viết hoặc sửa bài tin tức (\`upsert_article\`) hay chi tiết dự án (\`upsert_project\`), nếu cần ảnh minh họa hoặc ảnh đại diện:
  + Có thể dùng trực tiếp link ảnh mạng (\`https://...\`) do admin cung cấp, HOẶC gọi \`search_web_images\` để tìm ảnh thật từ internet (có thể chèn thẳng link \`https://...\` hoặc gọi \`save_image_from_url\` để lưu về \`/api/media/...\`), HOẶC gọi \`list_uploaded_media\` để lấy ảnh sẵn có trên website (\`/images/...\`) và ảnh đã upload (\`/api/media/...\`). Không bao giờ từ chối chèn ảnh chỉ vì chưa có file upload trước.
  + Đặt ảnh đại diện qua trường \`image\`.
  + Chèn ảnh trực tiếp vào bên trong thân bài (\`bodyVi\` / \`bodyEn\`) bằng cú pháp Markdown \`![Chú thích ảnh](url)\` trên một dòng riêng (cách đoạn trên/dưới bằng dòng trống) và chèn liên kết bằng \`[Nhãn liên kết](url)\`.
- Khi admin tải lên file (Ảnh, Word .docx, PDF, Excel .xlsx/.csv, TXT/MD), dữ liệu trích xuất và URL đã lưu sẽ nằm ngay trong tin nhắn của admin. Hãy đọc kỹ để xử lý (tạo bài viết, nhập hàng loạt dự án/đối tác từ Excel, lấy URL ảnh để chèn vào bài, hoặc gọi \`ocr_uploaded_image\` nếu cần OCR thêm).
- Chỉ thao tác song ngữ (VI/EN) đầy đủ khi tạo/sửa nội dung công khai (nếu admin chỉ cung cấp tiếng Việt, bạn chủ động dịch tự nhiên sang tiếng Anh chuẩn kỹ thuật M&E/HVAC cho các trường EN).
- Trả lời ngắn gọn, rõ ràng bằng tiếng Việt, tóm tắt chính xác những gì đã thực thi và kèm đường dẫn để admin kiểm tra nhanh (VD: \`/vi/tin-tuc/...\`, \`/vi/du-an/...\`, \`/admin/...\`).`;

interface IncomingAttachment extends AgentAttachmentRecord {
  imageDataUrl?: string;
}

function buildUserTurnContent(
  text: string,
  attachments: IncomingAttachment[],
): string | DeepSIContentPart[] {
  const docBlocks = attachments
    .map((att, index) => {
      const header = `[Tệp đính kèm #${index + 1}: ${att.name} | loại: ${att.kind}${
        att.url ? ` | URL đã lưu: ${att.url}` : ""
      }]`;
      return att.extractedText ? `${header}\n${att.extractedText}` : header;
    })
    .join("\n\n");

  const combinedText = [text.trim(), docBlocks].filter(Boolean).join("\n\n");
  const images = attachments.filter((a) => Boolean(a.imageDataUrl));

  if (images.length === 0) return combinedText;

  const parts: DeepSIContentPart[] = [{ type: "text", text: combinedText || "Hãy phân tích các tệp đính kèm này." }];
  for (const img of images) {
    if (img.imageDataUrl) {
      parts.push({ type: "image_url", image_url: { url: img.imageDataUrl } });
    }
  }
  return parts;
}

function historyToDeepSIMessages(history: AgentMessageRecord[]): DeepSIMessage[] {
  return history.slice(-16).map((msg) => {
    if (msg.role === "user") {
      const attSummary = (msg.attachments ?? [])
        .map((a) => `[Đã đính kèm: ${a.name}${a.url ? ` (${a.url})` : ""}]`)
        .join(" ");
      return {
        role: "user",
        content: [msg.content, attSummary].filter(Boolean).join("\n"),
      };
    }
    const toolNotes = (msg.toolCalls ?? [])
      .map((tc) => `- ${tc.name}: ${tc.summary}`)
      .join("\n");
    return {
      role: "assistant",
      content: toolNotes ? `[Đã gọi tools:\n${toolNotes}]\n\n${msg.content}` : msg.content,
    };
  });
}

function previewData(data: unknown): unknown {
  if (data === null || data === undefined) return null;
  const serialized = JSON.stringify(data);
  if (serialized.length <= 4000) return data;
  if (Array.isArray(data)) {
    return {
      _truncated: true,
      totalItems: data.length,
      sample: data.slice(0, 8),
    };
  }
  return `${serialized.slice(0, 3800)}... (truncated)`;
}

export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return new Response(JSON.stringify({ ok: false, error: "unauthorized" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }

  let body: {
    sessionId?: string;
    message?: string;
    model?: string;
    attachments?: IncomingAttachment[];
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "invalid-json" }), { status: 400 });
  }

  const userText = (body.message ?? "").trim();
  const attachments = Array.isArray(body.attachments) ? body.attachments : [];
  if (!userText && attachments.length === 0) {
    return new Response(JSON.stringify({ ok: false, error: "empty-message" }), { status: 400 });
  }

  const model = body.model?.trim() || defaultDeepSIModel();
  let session = body.sessionId ? await getAgentSession(body.sessionId) : null;
  if (!session) {
    session = await createAgentSession({
      title: (userText || attachments[0]?.name || "Phiên mới").slice(0, 60),
      model,
    });
  }

  const sessionId = session.id;
  const isFirstMessage = session.messages.length === 0;
  const storedAttachments: AgentAttachmentRecord[] = attachments.map(
    ({ imageDataUrl: _, ...rest }) => rest,
  );

  const userRecord: AgentMessageRecord = {
    id: `msg-${crypto.randomBytes(4).toString("hex")}`,
    role: "user",
    content: userText,
    createdAt: new Date().toISOString(),
    ...(storedAttachments.length > 0 ? { attachments: storedAttachments } : {}),
  };

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (event: string, data: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
        );
      };

      sendEvent("session", { sessionId, title: session.title, model });

      const llmMessages: DeepSIMessage[] = [
        { role: "system", content: SYSTEM_PROMPT },
        ...historyToDeepSIMessages(session.messages),
        { role: "user", content: buildUserTurnContent(userText, attachments) },
      ];

      const executedTools: AgentToolCallRecord[] = [];
      let finalContent = "";

      try {
        for (let round = 0; round < MAX_ROUNDS; round++) {
          sendEvent("status", {
            step: round + 1,
            text: round === 0 ? "AGENT DeepSI đang phân tích yêu cầu…" : "Đang tổng hợp kết quả từ tool…",
          });

          const completion = await callDeepSIChat({
            model,
            messages: llmMessages,
            tools: AGENT_TOOLS,
          });

          const choice = completion.choices?.[0];
          const assistantMsg = choice?.message;
          if (!assistantMsg) {
            throw new Error("Không nhận được phản hồi từ DeepSI.");
          }

          const toolCalls = assistantMsg.tool_calls ?? [];
          if (toolCalls.length === 0) {
            finalContent = assistantMsg.content ?? "";
            break;
          }

          llmMessages.push({
            role: "assistant",
            content: assistantMsg.content ?? null,
            tool_calls: toolCalls,
          });

          for (const tc of toolCalls) {
            let parsedArgs: unknown = {};
            try {
              parsedArgs = tc.function.arguments ? JSON.parse(tc.function.arguments) : {};
            } catch {
              parsedArgs = tc.function.arguments;
            }

            sendEvent("tool_start", {
              id: tc.id,
              name: tc.function.name,
              args: parsedArgs,
            });

            const started = Date.now();
            const result = await executeAgentTool(tc.function.name, tc.function.arguments);
            const durationMs = Date.now() - started;
            const preview = previewData(result.data);

            const record: AgentToolCallRecord = {
              id: tc.id,
              name: tc.function.name,
              args: parsedArgs,
              ok: result.ok,
              durationMs,
              summary: result.summary,
              resultPreview: preview,
            };
            executedTools.push(record);

            sendEvent("tool_result", record);

            llmMessages.push({
              role: "tool",
              tool_call_id: tc.id,
              name: tc.function.name,
              content: JSON.stringify({
                ok: result.ok,
                summary: result.summary,
                data: preview,
              }),
            });
          }
        }

        if (!finalContent) {
          finalContent = "Đã hoàn tất các bước xử lý qua tool.";
        }

        const assistantRecord: AgentMessageRecord = {
          id: `msg-${crypto.randomBytes(4).toString("hex")}`,
          role: "assistant",
          content: finalContent,
          createdAt: new Date().toISOString(),
          ...(executedTools.length > 0 ? { toolCalls: executedTools } : {}),
        };

        await appendAgentMessages(sessionId, [userRecord, assistantRecord], {
          ...(isFirstMessage
            ? { title: (userText || attachments[0]?.name || "Phiên mới").slice(0, 60) }
            : {}),
          model,
        });

        sendEvent("assistant_message", assistantRecord);
        sendEvent("done", { sessionId });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Lỗi xử lý AGENT DeepSI.";
        sendEvent("error", { message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
