import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { revalidatePath } from "next/cache";
import { getAnalyticsSummary } from "@/lib/analytics";
import {
  deleteApplicationById,
  deleteArticleBySlug,
  deleteBannerById,
  deleteCapabilityDocById,
  deleteContentOverride,
  deleteJobBySlug,
  deletePartnerById,
  deleteProjectById,
  deleteSubmissionById,
  getAllArticles,
  getAllBanners,
  getAllCapabilityDocs,
  getAllPartners,
  getApplications,
  getContentStoreUncached,
  getJob,
  getJobs,
  getProject,
  getProjectsUncached,
  getService,
  getServices,
  getSiteUncached,
  getSubmissions,
  markAllApplicationsAsRead,
  markAllSubmissionsAsRead,
  resetAllContentOverrides,
  saveSiteData,
  setContentOverrideBoth,
  toggleApplicationReadById,
  toggleSubmissionReadById,
  upsertArticle,
  upsertBanner,
  upsertCapabilityDoc,
  upsertJob,
  upsertPartner,
  upsertProject,
} from "@/lib/content";
import { collections, getDb } from "@/lib/db";
import { categorizeText, keywordTags } from "@/lib/import";
import { deleteCv, savePublicUpload } from "@/lib/storage";
import type {
  Article,
  ArticleCategory,
  Banner,
  CapabilityDoc,
  CapabilityKind,
  Job,
  Partner,
  Project,
  ProjectStatus,
  Service,
  ServiceId,
  SiteData,
} from "@/lib/types";
import { callDeepSIOcr, type DeepSIToolDef } from "./deepsi";

function revalidateAll() {
  revalidatePath("/", "layout");
  revalidatePath("/admin", "layout");
}

function slugify(input: string) {
  const base = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return base || `item-${Date.now().toString(36)}`;
}

const VALID_CATEGORIES: ArticleCategory[] = [
  "du-an",
  "dich-vu",
  "kien-thuc",
  "tin-tuc",
  "hoat-dong-noi-bo",
];
const VALID_SERVICES: ServiceId[] = ["hvac", "me", "cooling", "maintenance"];
const VALID_STATUSES: ProjectStatus[] = ["completed", "in_progress", "planned"];
const VALID_CAPABILITY_KINDS: CapabilityKind[] = ["profile", "brochure", "certificate", "other"];

function tool(
  name: string,
  description: string,
  properties: Record<string, unknown> = {},
  required: string[] = [],
): DeepSIToolDef {
  return {
    type: "function",
    function: {
      name,
      description,
      parameters: {
        type: "object",
        properties,
        required,
      },
    },
  };
}

const LOC_SCHEMA = {
  type: "object",
  properties: {
    vi: { type: "string" },
    en: { type: "string" },
  },
};

export const AGENT_TOOLS: DeepSIToolDef[] = [
  /* ── Overview & Analytics ── */
  tool("get_dashboard_overview", "Lấy số liệu tổng quan bảng điều khiển quản trị (yêu cầu, ứng tuyển, dự án, tin tức, tuyển dụng, banner, đối tác, hồ sơ năng lực)."),
  tool("get_analytics_summary", "Lấy báo cáo thống kê lượt truy cập website (hôm nay, 7 ngày, 30 ngày, tổng khách, top trang, nguồn truy cập, thiết bị, ngôn ngữ)."),

  /* ── Submissions & Applications ── */
  tool("list_submissions", "Xem danh sách yêu cầu báo giá / liên hệ từ khách hàng.", {
    unreadOnly: { type: "boolean", description: "Chỉ lọc các yêu cầu chưa đọc." },
    limit: { type: "number", description: "Số lượng tối đa (mặc định 30)." },
  }),
  tool("update_submission_status", "Đánh dấu đã đọc / chưa đọc cho yêu cầu báo giá hoặc đánh dấu tất cả đã đọc.", {
    id: { type: "string", description: "Mã yêu cầu (VD: YC-...)." },
    markAllRead: { type: "boolean", description: "Đặt true để đánh dấu toàn bộ yêu cầu là đã đọc." },
  }),
  tool("delete_submission", "Xoá một yêu cầu báo giá theo id.", {
    id: { type: "string" },
  }, ["id"]),

  tool("list_applications", "Xem danh sách hồ sơ ứng tuyển tuyển dụng.", {
    unreadOnly: { type: "boolean" },
    limit: { type: "number" },
  }),
  tool("update_application_status", "Đánh dấu đã đọc / chưa đọc cho hồ sơ ứng tuyển hoặc đánh dấu tất cả đã đọc.", {
    id: { type: "string" },
    markAllRead: { type: "boolean" },
  }),
  tool("delete_application", "Xoá một hồ sơ ứng tuyển (kèm CV đính kèm) theo id.", {
    id: { type: "string" },
  }, ["id"]),

  /* ── Home Sections ── */
  tool("get_home_sections", "Xem danh sách và thứ tự bật/tắt của các section trên trang chủ."),
  tool("update_home_sections", "Sắp xếp lại thứ tự hoặc bật/tắt các section trên trang chủ.", {
    order: {
      type: "array",
      items: { type: "string" },
      description: "Danh sách id section theo thứ tự mới.",
    },
    enabledMap: {
      type: "object",
      additionalProperties: { type: "boolean" },
      description: "Map id section -> true/false để bật hoặc tắt.",
    },
  }),

  /* ── Banners ── */
  tool("list_banners", "Liệt kê toàn bộ banner hero trang chủ."),
  tool("upsert_banner", "Thêm mới hoặc cập nhật banner hero.", {
    id: { type: "string", description: "ID banner (để trống khi tạo mới sẽ tự sinh)." },
    titleVi: { type: "string" },
    titleEn: { type: "string" },
    subtitleVi: { type: "string" },
    subtitleEn: { type: "string" },
    image: { type: "string", description: "URL ảnh banner (VD: /api/media/... hoặc /images/...)." },
    altVi: { type: "string" },
    altEn: { type: "string" },
    href: { type: "string" },
    ctaLabelVi: { type: "string" },
    ctaLabelEn: { type: "string" },
    order: { type: "number" },
    visible: { type: "boolean" },
  }, ["titleVi", "image"]),
  tool("delete_banner", "Xoá banner theo id.", { id: { type: "string" } }, ["id"]),

  /* ── Partners ── */
  tool("list_partners", "Liệt kê toàn bộ đối tác / khách hàng."),
  tool("upsert_partner", "Thêm mới hoặc cập nhật đối tác / khách hàng.", {
    id: { type: "string" },
    name: { type: "string" },
    logo: { type: "string", description: "URL logo hoặc rỗng." },
    url: { type: "string" },
    order: { type: "number" },
    visible: { type: "boolean" },
  }, ["name"]),
  tool("delete_partner", "Xoá đối tác theo id.", { id: { type: "string" } }, ["id"]),

  /* ── Projects ── */
  tool("list_projects", "Liệt kê danh sách dự án."),
  tool("get_project", "Xem chi tiết một dự án theo id.", { id: { type: "string" } }, ["id"]),
  tool(
    "upsert_project",
    "Tạo mới hoặc cập nhật dự án (bao gồm nội dung chi tiết Single Project, ảnh bìa, gallery, tài liệu, chèn ảnh ![alt](url) trong bodyVi/bodyEn).",
    {
      id: { type: "string", description: "ID dự án (bỏ trống khi tạo mới sẽ tự sinh slug)." },
      name: { type: "string", description: "Tên dự án (VI)." },
      nameEn: { type: "string", description: "Tên dự án (EN)." },
      scopeVi: { type: "string", description: "Phạm vi công việc ngắn (VI)." },
      scopeEn: { type: "string", description: "Phạm vi công việc ngắn (EN)." },
      locationVi: { type: "string" },
      locationEn: { type: "string" },
      year: { type: "number" },
      status: { type: "string", enum: ["completed", "in_progress", "planned"] },
      categories: { type: "array", items: { type: "string", enum: ["hvac", "me", "cooling", "maintenance"] } },
      featured: { type: "boolean" },
      allowPublic: { type: "boolean" },
      image: { type: "string", description: "URL ảnh bìa dự án." },
      clientLogo: { type: "string" },
      bodyVi: { type: "string", description: "Nội dung chi tiết Markdown (hỗ trợ ##, ###, -, **, ![alt](url), [link](url))." },
      bodyEn: { type: "string" },
      gallery: { type: "array", items: { type: "string" } },
      documents: {
        type: "array",
        items: {
          type: "object",
          properties: { title: { type: "string" }, file: { type: "string" } },
        },
      },
      sectorVi: { type: "string" },
      sectorEn: { type: "string" },
      clientVi: { type: "string" },
      clientEn: { type: "string" },
      durationVi: { type: "string" },
      durationEn: { type: "string" },
    },
    ["name"],
  ),
  tool("delete_project", "Xoá dự án theo id.", { id: { type: "string" } }, ["id"]),

  /* ── News / Articles ── */
  tool("list_articles", "Liệt kê bài viết tin tức.", {
    publishedOnly: { type: "boolean" },
    category: { type: "string", enum: ["du-an", "dich-vu", "kien-thuc", "tin-tuc", "hoat-dong-noi-bo"] },
  }),
  tool("get_article", "Xem chi tiết một bài viết (kể cả nháp) theo slug.", { slug: { type: "string" } }, ["slug"]),
  tool(
    "upsert_article",
    "Tạo mới hoặc cập nhật bài viết tin tức. Hỗ trợ tự động phân loại theo 5 chủ đề cố định và chèn ảnh ![alt](url) hoặc link [text](url) ngay trong nội dung bodyVi/bodyEn.",
    {
      slug: { type: "string", description: "Slug bài viết (để trống khi tạo mới sẽ tự sinh)." },
      titleVi: { type: "string" },
      titleEn: { type: "string" },
      excerptVi: { type: "string" },
      excerptEn: { type: "string" },
      bodyVi: { type: "string", description: "Nội dung Markdown: ## tiêu đề, ### phụ, - danh sách, **đậm**, ![chú thích ảnh](url), [nhãn](url)." },
      bodyEn: { type: "string" },
      category: { type: "string", enum: ["du-an", "dich-vu", "kien-thuc", "tin-tuc", "hoat-dong-noi-bo"] },
      autoCategory: { type: "boolean", description: "Bật true để tự phân loại theo keyword vào 1 trong 5 chủ đề cố định." },
      tags: { type: "array", items: { type: "string" }, description: "Tối đa 5 tag." },
      date: { type: "string", description: "YYYY-MM-DD" },
      readingMinutes: { type: "number" },
      published: { type: "boolean" },
      image: { type: "string", description: "URL ảnh đại diện bài viết (/api/media/... hoặc /images/...)." },
    },
    ["titleVi"],
  ),
  tool("delete_article", "Xoá bài viết theo slug.", { slug: { type: "string" } }, ["slug"]),

  /* ── Jobs ── */
  tool("list_jobs", "Liệt kê các vị trí tuyển dụng."),
  tool("get_job", "Xem chi tiết một vị trí tuyển dụng theo slug.", { slug: { type: "string" } }, ["slug"]),
  tool("upsert_job", "Tạo mới hoặc cập nhật tin tuyển dụng.", {
    slug: { type: "string" },
    titleVi: { type: "string" },
    titleEn: { type: "string" },
    departmentVi: { type: "string" },
    departmentEn: { type: "string" },
    locationVi: { type: "string" },
    locationEn: { type: "string" },
    typeVi: { type: "string" },
    typeEn: { type: "string" },
    salaryVi: { type: "string" },
    salaryEn: { type: "string" },
    deadline: { type: "string", description: "YYYY-MM-DD hoặc null" },
    open: { type: "boolean" },
    summaryVi: { type: "string" },
    summaryEn: { type: "string" },
    bodyVi: { type: "string" },
    bodyEn: { type: "string" },
  }, ["titleVi"]),
  tool("delete_job", "Xoá vị trí tuyển dụng theo slug.", { slug: { type: "string" } }, ["slug"]),

  /* ── Capability Docs ── */
  tool("list_capabilities", "Liệt kê các tài liệu Hồ sơ năng lực / Brochure / Chứng chỉ."),
  tool("upsert_capability", "Thêm hoặc sửa tài liệu Hồ sơ năng lực.", {
    id: { type: "string" },
    titleVi: { type: "string" },
    titleEn: { type: "string" },
    descriptionVi: { type: "string" },
    descriptionEn: { type: "string" },
    file: { type: "string", description: "URL file PDF/DOCX." },
    cover: { type: "string" },
    kind: { type: "string", enum: ["profile", "brochure", "certificate", "other"] },
    order: { type: "number" },
    visible: { type: "boolean" },
  }, ["titleVi", "file"]),
  tool("delete_capability", "Xoá tài liệu hồ sơ năng lực theo id.", { id: { type: "string" } }, ["id"]),

  /* ── Selection Editor Content Overrides ── */
  tool("list_content_overrides", "Xem toàn bộ các khóa nội dung đang được chỉnh sửa qua Selection Editor."),
  tool("set_content_override", "Tạo hoặc cập nhật một khóa nội dung Selection Editor (hỗ trợ cả văn bản và URL ảnh).", {
    key: { type: "string" },
    vi: { type: "string" },
    en: { type: "string" },
  }, ["key"]),
  tool("delete_content_override", "Xoá một khóa override (hoặc resetAll=true để khôi phục tất cả).", {
    key: { type: "string" },
    resetAll: { type: "boolean" },
  }),

  /* ── Site Settings & About & Services ── */
  tool("get_site_settings", "Đọc toàn bộ cấu hình website (thông tin công ty, liên hệ, Facebook, Zalo, văn phòng, số liệu, phần Giới thiệu, tầm nhìn, sứ mệnh, giá trị cốt lõi)."),
  tool(
    "update_site_settings",
    "Cập nhật cấu hình website: thông tin liên hệ (hotline, phone, email, zalo, workingHours), mạng xã hội (facebook, zalo, youtube, linkedin), công ty, số liệu, catalogue, clients, hoặc viết lại phần Giới thiệu (about.intro, vision, mission, values).",
    {
      company: {
        type: "object",
        properties: {
          displayName: { type: "string" },
          shortName: { type: "string" },
          taxCode: { type: "string" },
          domain: { type: "string" },
          foundedYear: { type: "number" },
          legalName: LOC_SCHEMA,
          slogan: LOC_SCHEMA,
        },
      },
      contact: {
        type: "object",
        properties: {
          hotline: { type: "string" },
          hotlineDisplay: { type: "string" },
          phone: { type: "string" },
          phoneDisplay: { type: "string" },
          email: { type: "string" },
          careersEmail: { type: "string" },
          zalo: { type: "string" },
          workingHours: { type: "string" },
        },
      },
      social: {
        type: "object",
        properties: {
          facebook: { type: "string" },
          youtube: { type: "string" },
          linkedin: { type: "string" },
          zalo: { type: "string" },
        },
      },
      about: {
        type: "object",
        properties: {
          intro: LOC_SCHEMA,
          vision: { type: "array", items: LOC_SCHEMA },
          mission: { type: "array", items: LOC_SCHEMA },
          values: {
            type: "array",
            items: {
              type: "object",
              properties: { title: LOC_SCHEMA, body: LOC_SCHEMA },
            },
          },
          capabilityNote: LOC_SCHEMA,
        },
      },
      stats: {
        type: "array",
        items: {
          type: "object",
          properties: { value: { type: "number" }, label: LOC_SCHEMA },
        },
      },
      clients: {
        type: "object",
        properties: {
          showLogos: { type: "boolean" },
          note: LOC_SCHEMA,
        },
      },
      catalogue: {
        type: "object",
        properties: {
          pdf: { type: "string" },
          title: LOC_SCHEMA,
          subtitle: LOC_SCHEMA,
          note: LOC_SCHEMA,
        },
      },
    },
  ),

  tool("list_services", "Liệt kê 4 nhóm dịch vụ của công ty."),
  tool("update_service", "Cập nhật thông tin một dịch vụ theo id (hvac, me, cooling, maintenance).", {
    id: { type: "string", enum: ["hvac", "me", "cooling", "maintenance"] },
    title: LOC_SCHEMA,
    shortTitle: LOC_SCHEMA,
    tagline: LOC_SCHEMA,
    short: LOC_SCHEMA,
    intro: LOC_SCHEMA,
    image: { type: "string" },
    note: LOC_SCHEMA,
  }, ["id"]),

  /* ── Media, Web Images & OCR ── */
  tool(
    "list_uploaded_media",
    "Liệt kê cả ảnh/tài liệu đã upload trong MongoDB (/api/media/...) VÀ các ảnh sẵn có trong thư mục static của website (/images/news/..., /images/projects/..., /images/about/..., /images/services/...).",
    {
      folder: { type: "string", description: "Tuỳ chọn lọc theo folder: editor, news, projects, banners, partners, capabilities, documents, about, services, careers." },
      limit: { type: "number" },
    },
  ),
  tool(
    "search_web_images",
    "Tìm kiếm hình ảnh thực tế từ internet (Openverse & Wikimedia Commons) theo từ khóa tiếng Anh hoặc tiếng Việt để chèn trực tiếp URL https://... vào bài blog/tin tức/dự án/banner.",
    {
      query: { type: "string", description: "Từ khóa tìm kiếm (nên ưu tiên tiếng Anh chuyên ngành để kết quả đẹp và chính xác, VD: 'industrial hvac cooling tower', 'factory electrical panel')." },
      limit: { type: "number", description: "Số lượng ảnh trả về (mặc định 6, tối đa 12)." },
    },
    ["query"],
  ),
  tool(
    "save_image_from_url",
    "Tải một ảnh từ URL mạng (https://...) về lưu vào thư viện MongoDB của website (/api/media/...) để không bị lỗi link ngoài.",
    {
      url: { type: "string", description: "URL ảnh công khai (http/https)." },
      folder: { type: "string", enum: ["news", "projects", "banners", "partners", "editor"], description: "Thư mục lưu (mặc định news)." },
      filename: { type: "string", description: "Tên file gợi ý (tuỳ chọn)." },
    },
    ["url"],
  ),
  tool("ocr_uploaded_image", "Dùng model thị giác DeepSI-V1 (/v1/ocr) đọc chữ/bảng biểu từ ảnh đã upload theo URL.", {
    url: { type: "string", description: "URL ảnh dạng /api/media/..." },
  }, ["url"]),

  /* ── Direct MongoDB Access ── */
  tool("db_list_collections", "Liệt kê tất cả collection trong MongoDB và số lượng bản ghi."),
  tool("db_find", "Truy vấn đọc trực tiếp từ MongoDB collection (tự động ẩn trường nhạy cảm như passwordHash và binary data).", {
    collection: { type: "string" },
    filter: { type: "object" },
    projection: { type: "object" },
    sort: { type: "object" },
    limit: { type: "number" },
  }, ["collection"]),
  tool("db_aggregate", "Chạy MongoDB aggregation pipeline để thống kê/phân tích dữ liệu.", {
    collection: { type: "string" },
    pipeline: { type: "array", items: { type: "object" } },
  }, ["collection", "pipeline"]),
  tool("db_update", "Cập nhật trực tiếp document trong MongoDB (trừ collection admins).", {
    collection: { type: "string" },
    filter: { type: "object" },
    update: { type: "object", description: "Toán tử update MongoDB (VD: {$set: {...}})." },
    many: { type: "boolean" },
  }, ["collection", "filter", "update"]),
  tool("db_delete", "Xoá document trực tiếp trong MongoDB theo filter (trừ collection admins).", {
    collection: { type: "string" },
    filter: { type: "object" },
    many: { type: "boolean" },
  }, ["collection", "filter"]),
];

/* ----------------------------------------------------------- Tool executor */

type Args = Record<string, unknown>;

function str(args: Args, key: string, fallback = ""): string {
  const val = args[key];
  return typeof val === "string" ? val.trim() : fallback;
}

function bool(args: Args, key: string, fallback = false): boolean {
  return typeof args[key] === "boolean" ? (args[key] as boolean) : fallback;
}

function num(args: Args, key: string): number | null {
  return typeof args[key] === "number" && Number.isFinite(args[key])
    ? (args[key] as number)
    : null;
}

const PROTECTED_WRITE_COLLECTIONS = new Set(["admins"]);

export async function executeAgentTool(
  name: string,
  rawArgs: string,
): Promise<{ ok: boolean; summary: string; data: unknown }> {
  let args: Args = {};
  try {
    args = rawArgs ? (JSON.parse(rawArgs) as Args) : {};
  } catch {
    return { ok: false, summary: "Tham số JSON không hợp lệ.", data: { rawArgs } };
  }

  try {
    switch (name) {
      case "get_dashboard_overview": {
        const [submissions, applications, projects, articles, jobs, banners, partners, capabilities] =
          await Promise.all([
            getSubmissions(),
            getApplications(),
            getProjectsUncached(),
            getAllArticles(),
            getJobs(),
            getAllBanners(),
            getAllPartners(),
            getAllCapabilityDocs(),
          ]);
        const data = {
          submissions: { total: submissions.length, unread: submissions.filter((s) => !s.read).length },
          applications: { total: applications.length, unread: applications.filter((a) => !a.read).length },
          projects: { total: projects.length, public: projects.filter((p) => p.allowPublic !== false).length },
          articles: { total: articles.length, published: articles.filter((a) => a.published).length },
          jobs: { total: jobs.length, open: jobs.filter((j) => j.open).length },
          banners: { total: banners.length, visible: banners.filter((b) => b.visible).length },
          partners: { total: partners.length, visible: partners.filter((p) => p.visible).length },
          capabilities: { total: capabilities.length, visible: capabilities.filter((c) => c.visible).length },
        };
        return { ok: true, summary: "Đã lấy tổng quan hệ thống.", data };
      }

      case "get_analytics_summary": {
        const data = await getAnalyticsSummary();
        return {
          ok: true,
          summary: `Hôm nay: ${data.todayViews} lượt xem (${data.todayVisitors} khách) · Tổng: ${data.totalViews} lượt.`,
          data,
        };
      }

      /* ── Submissions ── */
      case "list_submissions": {
        let items = await getSubmissions();
        if (bool(args, "unreadOnly")) items = items.filter((i) => !i.read);
        const limit = num(args, "limit") ?? 30;
        items = items.slice(0, limit);
        return { ok: true, summary: `Tìm thấy ${items.length} yêu cầu báo giá.`, data: items };
      }
      case "update_submission_status": {
        if (bool(args, "markAllRead")) {
          await markAllSubmissionsAsRead();
          revalidateAll();
          return { ok: true, summary: "Đã đánh dấu tất cả yêu cầu là đã đọc.", data: { markAllRead: true } };
        }
        const id = str(args, "id");
        if (!id) return { ok: false, summary: "Thiếu id yêu cầu.", data: null };
        await toggleSubmissionReadById(id);
        revalidateAll();
        return { ok: true, summary: `Đã đổi trạng thái đọc yêu cầu ${id}.`, data: { id } };
      }
      case "delete_submission": {
        const id = str(args, "id");
        await deleteSubmissionById(id);
        revalidateAll();
        return { ok: true, summary: `Đã xoá yêu cầu ${id}.`, data: { id } };
      }

      /* ── Applications ── */
      case "list_applications": {
        let items = await getApplications();
        if (bool(args, "unreadOnly")) items = items.filter((i) => !i.read);
        const limit = num(args, "limit") ?? 30;
        items = items.slice(0, limit);
        return { ok: true, summary: `Tìm thấy ${items.length} hồ sơ ứng tuyển.`, data: items };
      }
      case "update_application_status": {
        if (bool(args, "markAllRead")) {
          await markAllApplicationsAsRead();
          revalidateAll();
          return { ok: true, summary: "Đã đánh dấu tất cả hồ sơ là đã đọc.", data: { markAllRead: true } };
        }
        const id = str(args, "id");
        if (!id) return { ok: false, summary: "Thiếu id hồ sơ.", data: null };
        await toggleApplicationReadById(id);
        revalidateAll();
        return { ok: true, summary: `Đã đổi trạng thái đọc hồ sơ ${id}.`, data: { id } };
      }
      case "delete_application": {
        const id = str(args, "id");
        const deleted = await deleteApplicationById(id);
        if (deleted?.cvFile) await deleteCv(deleted.cvFile);
        revalidateAll();
        return { ok: true, summary: `Đã xoá hồ sơ ${id}.`, data: { id } };
      }

      /* ── Home Sections ── */
      case "get_home_sections": {
        const site = await getSiteUncached();
        return { ok: true, summary: `Có ${site.homeSections.length} section trang chủ.`, data: site.homeSections };
      }
      case "update_home_sections": {
        const site = await getSiteUncached();
        let sections = [...site.homeSections];
        if (Array.isArray(args.order)) {
          const order = args.order.filter((x): x is string => typeof x === "string");
          const byId = new Map<string, SiteData["homeSections"][number]>(
            sections.map((s) => [s.id, s]),
          );
          const ordered = order.map((id) => byId.get(id)).filter((s): s is SiteData["homeSections"][number] => Boolean(s));
          const rest = sections.filter((s) => !order.includes(s.id));
          sections = [...ordered, ...rest];
        }
        if (args.enabledMap && typeof args.enabledMap === "object") {
          const map = args.enabledMap as Record<string, unknown>;
          sections = sections.map((s) =>
            typeof map[s.id] === "boolean" ? { ...s, enabled: map[s.id] as boolean } : s,
          );
        }
        await saveSiteData({ ...site, homeSections: sections });
        revalidateAll();
        return { ok: true, summary: "Đã cập nhật bố cục section trang chủ.", data: sections };
      }

      /* ── Banners ── */
      case "list_banners": {
        const items = await getAllBanners();
        return { ok: true, summary: `Có ${items.length} banner.`, data: items };
      }
      case "upsert_banner": {
        const banners = await getAllBanners();
        const titleVi = str(args, "titleVi");
        const givenId = str(args, "id");
        const existing = givenId ? banners.find((b) => b.id === givenId) : undefined;
        let id = givenId || slugify(titleVi);
        if (!existing && banners.some((b) => b.id === id)) {
          id = `${id}-${Date.now().toString(36).slice(-4)}`;
        }
        const banner: Banner = {
          id,
          title: { vi: titleVi, en: str(args, "titleEn") || existing?.title.en || titleVi },
          subtitle: {
            vi: str(args, "subtitleVi") || existing?.subtitle.vi || "",
            en: str(args, "subtitleEn") || existing?.subtitle.en || str(args, "subtitleVi") || "",
          },
          image: str(args, "image") || existing?.image || "",
          alt: {
            vi: str(args, "altVi") || existing?.alt.vi || titleVi,
            en: str(args, "altEn") || existing?.alt.en || str(args, "titleEn") || titleVi,
          },
          href: str(args, "href") || existing?.href || "/vi/lien-he#quote",
          ctaLabel: {
            vi: str(args, "ctaLabelVi") || existing?.ctaLabel.vi || "Xem thêm",
            en: str(args, "ctaLabelEn") || existing?.ctaLabel.en || "Learn more",
          },
          order: num(args, "order") ?? existing?.order ?? banners.length + 1,
          visible: typeof args.visible === "boolean" ? args.visible : (existing?.visible ?? true),
        };
        await upsertBanner(banner, existing?.id);
        revalidateAll();
        return { ok: true, summary: `${existing ? "Đã cập nhật" : "Đã tạo"} banner "${banner.title.vi}".`, data: banner };
      }
      case "delete_banner": {
        const id = str(args, "id");
        await deleteBannerById(id);
        revalidateAll();
        return { ok: true, summary: `Đã xoá banner ${id}.`, data: { id } };
      }

      /* ── Partners ── */
      case "list_partners": {
        const items = await getAllPartners();
        return { ok: true, summary: `Có ${items.length} đối tác.`, data: items };
      }
      case "upsert_partner": {
        const partners = await getAllPartners();
        const nameVal = str(args, "name");
        const givenId = str(args, "id");
        const existing = givenId ? partners.find((p) => p.id === givenId) : undefined;
        let id = givenId || slugify(nameVal);
        if (!existing && partners.some((p) => p.id === id)) {
          id = `${id}-${Date.now().toString(36).slice(-4)}`;
        }
        const partner: Partner = {
          id,
          name: nameVal,
          logo: args.logo === null ? null : str(args, "logo") || existing?.logo || null,
          url: str(args, "url") || existing?.url || "",
          order: num(args, "order") ?? existing?.order ?? partners.length + 1,
          visible: typeof args.visible === "boolean" ? args.visible : (existing?.visible ?? true),
        };
        await upsertPartner(partner, existing?.id);
        revalidateAll();
        return { ok: true, summary: `${existing ? "Đã cập nhật" : "Đã thêm"} đối tác "${partner.name}".`, data: partner };
      }
      case "delete_partner": {
        const id = str(args, "id");
        await deletePartnerById(id);
        revalidateAll();
        return { ok: true, summary: `Đã xoá đối tác ${id}.`, data: { id } };
      }

      /* ── Projects ── */
      case "list_projects": {
        const items = await getProjectsUncached();
        const compact = items.map((p) => ({
          id: p.id,
          name: p.name,
          status: p.status,
          categories: p.categories,
          year: p.year,
          featured: p.featured,
          allowPublic: p.allowPublic,
          image: p.image,
        }));
        return { ok: true, summary: `Có ${items.length} dự án.`, data: compact };
      }
      case "get_project": {
        const project = await getProject(str(args, "id"));
        if (!project) return { ok: false, summary: "Không tìm thấy dự án.", data: null };
        return { ok: true, summary: `Đã đọc dự án "${project.name}".`, data: project };
      }
      case "upsert_project": {
        const projects = await getProjectsUncached();
        const nameVal = str(args, "name");
        const givenId = str(args, "id");
        const existing = givenId ? projects.find((p) => p.id === givenId) : undefined;
        let id = givenId || slugify(str(args, "nameEn") || nameVal);
        if (!existing && projects.some((p) => p.id === id)) {
          id = `${id}-${Date.now().toString(36).slice(-4)}`;
        }
        const statusRaw = str(args, "status") as ProjectStatus;
        const status = VALID_STATUSES.includes(statusRaw) ? statusRaw : (existing?.status ?? "completed");
        const categories = Array.isArray(args.categories)
          ? args.categories.filter((c): c is ServiceId => VALID_SERVICES.includes(c as ServiceId))
          : (existing?.categories ?? []);

        const project: Project = {
          id,
          name: nameVal || existing?.name || "",
          nameEn: str(args, "nameEn") || existing?.nameEn || nameVal,
          scope: {
            vi: str(args, "scopeVi") || existing?.scope.vi || "",
            en: str(args, "scopeEn") || existing?.scope.en || str(args, "scopeVi") || "",
          },
          location: {
            vi: str(args, "locationVi") || existing?.location.vi || "",
            en: str(args, "locationEn") || existing?.location.en || str(args, "locationVi") || "",
          },
          year: num(args, "year") ?? existing?.year ?? null,
          status,
          categories,
          featured: typeof args.featured === "boolean" ? args.featured : (existing?.featured ?? false),
          allowPublic: typeof args.allowPublic === "boolean" ? args.allowPublic : (existing?.allowPublic ?? true),
          image: args.image === null ? null : str(args, "image") || existing?.image || null,
          clientLogo: args.clientLogo === null ? null : str(args, "clientLogo") || existing?.clientLogo || null,
          body: {
            vi: str(args, "bodyVi") || existing?.body?.vi || "",
            en: str(args, "bodyEn") || existing?.body?.en || str(args, "bodyVi") || "",
          },
          gallery: Array.isArray(args.gallery)
            ? args.gallery.filter((x): x is string => typeof x === "string")
            : (existing?.gallery ?? []),
          documents: Array.isArray(args.documents)
            ? (args.documents as { title: string; file: string }[]).filter((d) => d?.title && d?.file)
            : (existing?.documents ?? []),
          sector: {
            vi: str(args, "sectorVi") || existing?.sector?.vi || "",
            en: str(args, "sectorEn") || existing?.sector?.en || str(args, "sectorVi") || "",
          },
          client: {
            vi: str(args, "clientVi") || existing?.client?.vi || "",
            en: str(args, "clientEn") || existing?.client?.en || str(args, "clientVi") || "",
          },
          duration: {
            vi: str(args, "durationVi") || existing?.duration?.vi || "",
            en: str(args, "durationEn") || existing?.duration?.en || str(args, "durationVi") || "",
          },
        };
        await upsertProject(project, existing?.id);
        revalidateAll();
        return {
          ok: true,
          summary: `${existing ? "Đã cập nhật" : "Đã tạo"} dự án "${project.name}" (/vi/du-an/${project.id}).`,
          data: { id: project.id, name: project.name, allowPublic: project.allowPublic, url: `/vi/du-an/${project.id}`, adminUrl: `/admin/du-an/${project.id}` },
        };
      }
      case "delete_project": {
        const id = str(args, "id");
        await deleteProjectById(id);
        revalidateAll();
        return { ok: true, summary: `Đã xoá dự án ${id}.`, data: { id } };
      }

      /* ── News / Articles ── */
      case "list_articles": {
        let items = await getAllArticles();
        if (bool(args, "publishedOnly")) items = items.filter((a) => a.published);
        const cat = str(args, "category") as ArticleCategory;
        if (VALID_CATEGORIES.includes(cat)) items = items.filter((a) => a.category === cat);
        const compact = items.map((a) => ({
          slug: a.slug,
          category: a.category,
          title: a.title,
          date: a.date,
          published: a.published,
          image: a.image,
          tags: a.tags,
        }));
        return { ok: true, summary: `Có ${items.length} bài viết.`, data: compact };
      }
      case "get_article": {
        const slug = str(args, "slug");
        const articles = await getAllArticles();
        const found = articles.find((a) => a.slug === slug);
        if (!found) return { ok: false, summary: "Không tìm thấy bài viết.", data: null };
        return { ok: true, summary: `Đã đọc bài viết "${found.title.vi}".`, data: found };
      }
      case "upsert_article": {
        const articles = await getAllArticles();
        const givenSlug = str(args, "slug");
        const existing = givenSlug ? articles.find((a) => a.slug === givenSlug) : undefined;
        const titleVi = str(args, "titleVi") || existing?.title.vi || "";
        if (!titleVi) return { ok: false, summary: "Thiếu tiêu đề tiếng Việt (titleVi).", data: null };

        let slug = givenSlug || slugify(titleVi);
        if (!existing && articles.some((a) => a.slug === slug)) {
          slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
        }

        const bodyVi = str(args, "bodyVi") || existing?.body.vi || "";
        const excerptVi =
          str(args, "excerptVi") ||
          existing?.excerpt.vi ||
          bodyVi.replace(/!\[[^\]]*\]\([^)]+\)/g, "").replace(/[#*>-]/g, "").trim().slice(0, 220);
        const autoCat = typeof args.autoCategory === "boolean" ? args.autoCategory : !args.category;
        const catArg = str(args, "category") as ArticleCategory;
        const category = autoCat
          ? categorizeText(titleVi, `${excerptVi} ${bodyVi}`)
          : VALID_CATEGORIES.includes(catArg)
            ? catArg
            : (existing?.category ?? "tin-tuc");

        const tags = Array.isArray(args.tags)
          ? args.tags.filter((t): t is string => typeof t === "string" && t.trim().length > 0).slice(0, 5)
          : existing?.tags?.length
            ? existing.tags.slice(0, 5)
            : keywordTags(`${titleVi} ${bodyVi}`, 5);

        const words = bodyVi.split(/\s+/).filter(Boolean).length;
        const article: Article = {
          slug,
          category,
          title: { vi: titleVi, en: str(args, "titleEn") || existing?.title.en || titleVi },
          excerpt: { vi: excerptVi, en: str(args, "excerptEn") || existing?.excerpt.en || excerptVi },
          body: { vi: bodyVi, en: str(args, "bodyEn") || existing?.body.en || bodyVi },
          date: str(args, "date") || existing?.date || new Date().toISOString().slice(0, 10),
          readingMinutes: num(args, "readingMinutes") ?? existing?.readingMinutes ?? Math.max(1, Math.ceil(words / 220)),
          published: typeof args.published === "boolean" ? args.published : (existing?.published ?? true),
          image: args.image === null ? null : str(args, "image") || existing?.image || null,
          autoCategory: autoCat,
          sourceFile: existing?.sourceFile ?? null,
          tags,
        };
        await upsertArticle(article, existing?.slug);
        revalidateAll();
        return {
          ok: true,
          summary: `${existing ? "Đã cập nhật" : "Đã tạo"} bài viết "${article.title.vi}" [chuyên mục: ${article.category}].`,
          data: {
            slug: article.slug,
            category: article.category,
            published: article.published,
            image: article.image,
            url: `/vi/tin-tuc/${article.slug}`,
            adminUrl: `/admin/tin-tuc/${article.slug}`,
          },
        };
      }
      case "delete_article": {
        const slug = str(args, "slug");
        await deleteArticleBySlug(slug);
        revalidateAll();
        return { ok: true, summary: `Đã xoá bài viết ${slug}.`, data: { slug } };
      }

      /* ── Jobs ── */
      case "list_jobs": {
        const items = await getJobs();
        return { ok: true, summary: `Có ${items.length} vị trí tuyển dụng.`, data: items };
      }
      case "get_job": {
        const job = await getJob(str(args, "slug"));
        if (!job) return { ok: false, summary: "Không tìm thấy vị trí tuyển dụng.", data: null };
        return { ok: true, summary: `Đã đọc tin tuyển dụng "${job.title.vi}".`, data: job };
      }
      case "upsert_job": {
        const jobs = await getJobs();
        const givenSlug = str(args, "slug");
        const existing = givenSlug ? jobs.find((j) => j.slug === givenSlug) : undefined;
        const titleVi = str(args, "titleVi") || existing?.title.vi || "";
        let slug = givenSlug || slugify(titleVi);
        if (!existing && jobs.some((j) => j.slug === slug)) {
          slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
        }
        const job: Job = {
          slug,
          title: { vi: titleVi, en: str(args, "titleEn") || existing?.title.en || titleVi },
          department: { vi: str(args, "departmentVi") || existing?.department.vi || "", en: str(args, "departmentEn") || existing?.department.en || "" },
          location: { vi: str(args, "locationVi") || existing?.location.vi || "", en: str(args, "locationEn") || existing?.location.en || "" },
          type: { vi: str(args, "typeVi") || existing?.type.vi || "Toàn thời gian", en: str(args, "typeEn") || existing?.type.en || "Full-time" },
          salary: { vi: str(args, "salaryVi") || existing?.salary.vi || "Thỏa thuận", en: str(args, "salaryEn") || existing?.salary.en || "Negotiable" },
          deadline: args.deadline === null ? null : str(args, "deadline") || existing?.deadline || null,
          open: typeof args.open === "boolean" ? args.open : (existing?.open ?? true),
          summary: { vi: str(args, "summaryVi") || existing?.summary.vi || "", en: str(args, "summaryEn") || existing?.summary.en || "" },
          body: { vi: str(args, "bodyVi") || existing?.body.vi || "", en: str(args, "bodyEn") || existing?.body.en || "" },
        };
        await upsertJob(job, existing?.slug);
        revalidateAll();
        return { ok: true, summary: `${existing ? "Đã cập nhật" : "Đã tạo"} tuyển dụng "${job.title.vi}".`, data: { slug: job.slug, url: `/vi/tuyen-dung/${job.slug}`, adminUrl: `/admin/tuyen-dung/${job.slug}` } };
      }
      case "delete_job": {
        const slug = str(args, "slug");
        await deleteJobBySlug(slug);
        revalidateAll();
        return { ok: true, summary: `Đã xoá vị trí ${slug}.`, data: { slug } };
      }

      /* ── Capabilities ── */
      case "list_capabilities": {
        const items = await getAllCapabilityDocs();
        return { ok: true, summary: `Có ${items.length} hồ sơ năng lực.`, data: items };
      }
      case "upsert_capability": {
        const docs = await getAllCapabilityDocs();
        const givenId = str(args, "id");
        const existing = givenId ? docs.find((d) => d.id === givenId) : undefined;
        const titleVi = str(args, "titleVi") || existing?.title.vi || "";
        let id = givenId || slugify(titleVi);
        if (!existing && docs.some((d) => d.id === id)) {
          id = `${id}-${Date.now().toString(36).slice(-4)}`;
        }
        const kindRaw = str(args, "kind") as CapabilityKind;
        const doc: CapabilityDoc = {
          id,
          title: { vi: titleVi, en: str(args, "titleEn") || existing?.title.en || titleVi },
          description: { vi: str(args, "descriptionVi") || existing?.description.vi || "", en: str(args, "descriptionEn") || existing?.description.en || "" },
          file: str(args, "file") || existing?.file || "",
          cover: args.cover === null ? null : str(args, "cover") || existing?.cover || null,
          kind: VALID_CAPABILITY_KINDS.includes(kindRaw) ? kindRaw : (existing?.kind ?? "other"),
          order: num(args, "order") ?? existing?.order ?? docs.length + 1,
          visible: typeof args.visible === "boolean" ? args.visible : (existing?.visible ?? true),
        };
        await upsertCapabilityDoc(doc, existing?.id);
        revalidateAll();
        return { ok: true, summary: `${existing ? "Đã cập nhật" : "Đã thêm"} hồ sơ "${doc.title.vi}".`, data: doc };
      }
      case "delete_capability": {
        const id = str(args, "id");
        await deleteCapabilityDocById(id);
        revalidateAll();
        return { ok: true, summary: `Đã xoá hồ sơ ${id}.`, data: { id } };
      }

      /* ── Selection Editor Overrides ── */
      case "list_content_overrides": {
        const store = await getContentStoreUncached();
        return { ok: true, summary: `Có ${Object.keys(store.entries).length} override Selection Editor.`, data: store.entries };
      }
      case "set_content_override": {
        const key = str(args, "key");
        await setContentOverrideBoth(key, {
          vi: typeof args.vi === "string" ? args.vi : undefined,
          en: typeof args.en === "string" ? args.en : undefined,
        });
        revalidateAll();
        return { ok: true, summary: `Đã cập nhật khóa "${key}".`, data: { key } };
      }
      case "delete_content_override": {
        if (bool(args, "resetAll")) {
          await resetAllContentOverrides();
          revalidateAll();
          return { ok: true, summary: "Đã khôi phục toàn bộ Selection Editor.", data: { resetAll: true } };
        }
        const key = str(args, "key");
        await deleteContentOverride(key);
        revalidateAll();
        return { ok: true, summary: `Đã xoá override "${key}".`, data: { key } };
      }

      /* ── Site Settings & Services ── */
      case "get_site_settings": {
        const site = await getSiteUncached();
        return { ok: true, summary: "Đã đọc cấu hình site_settings.", data: site };
      }
      case "update_site_settings": {
        const site = await getSiteUncached();
        const next: SiteData = {
          ...site,
          ...(args.company && typeof args.company === "object"
            ? { company: { ...site.company, ...(args.company as Partial<SiteData["company"]>) } }
            : {}),
          ...(args.contact && typeof args.contact === "object"
            ? { contact: { ...site.contact, ...(args.contact as Partial<SiteData["contact"]>) } }
            : {}),
          ...(args.social && typeof args.social === "object"
            ? { social: { ...site.social, ...(args.social as Partial<SiteData["social"]>) } }
            : {}),
          ...(args.about && typeof args.about === "object"
            ? { about: { ...site.about, ...(args.about as Partial<SiteData["about"]>) } }
            : {}),
          ...(Array.isArray(args.stats) ? { stats: args.stats as SiteData["stats"] } : {}),
          ...(args.clients && typeof args.clients === "object"
            ? { clients: { ...site.clients, ...(args.clients as Partial<SiteData["clients"]>) } }
            : {}),
          ...(args.catalogue && typeof args.catalogue === "object"
            ? { catalogue: { ...site.catalogue, ...(args.catalogue as Partial<SiteData["catalogue"]>) } }
            : {}),
        };
        await saveSiteData(next);
        revalidateAll();
        return { ok: true, summary: "Đã cập nhật cài đặt website trong MongoDB.", data: next };
      }
      case "list_services": {
        const items = await getServices();
        return { ok: true, summary: `Có ${items.length} dịch vụ.`, data: items };
      }
      case "update_service": {
        const id = str(args, "id");
        const services = await getServices();
        const existing = services.find((s) => s.id === id) ?? (await getService(id));
        if (!existing) return { ok: false, summary: "Không tìm thấy dịch vụ.", data: null };
        const updated: Service = {
          ...existing,
          ...(args.title ? { title: args.title as Service["title"] } : {}),
          ...(args.shortTitle ? { shortTitle: args.shortTitle as Service["shortTitle"] } : {}),
          ...(args.tagline ? { tagline: args.tagline as Service["tagline"] } : {}),
          ...(args.short ? { short: args.short as Service["short"] } : {}),
          ...(args.intro ? { intro: args.intro as Service["intro"] } : {}),
          ...(args.note ? { note: args.note as Service["note"] } : {}),
          ...(typeof args.image === "string" ? { image: args.image || null } : {}),
        };
        const { services: col } = await collections();
        await col.replaceOne({ id: existing.id }, updated, { upsert: true });
        revalidateAll();
        return { ok: true, summary: `Đã cập nhật dịch vụ "${updated.title.vi}".`, data: updated };
      }

      /* ── Media, Web Images & OCR ── */
      case "list_uploaded_media": {
        const { uploads } = await collections();
        const folder = str(args, "folder");
        const limit = num(args, "limit") ?? 40;
        const filter = folder ? { folder } : {};
        const uploadedDocs = await uploads
          .find(filter, { projection: { _id: 0, data: 0 } })
          .sort({ createdAt: -1 })
          .limit(limit)
          .toArray();

        const staticImages: { url: string; folder: string; filename: string }[] = [];
        const publicImagesRoot = path.join(process.cwd(), "public", "images");
        try {
          const walk = async (dir: string, relDir: string) => {
            const entries = await fs.readdir(dir, { withFileTypes: true });
            for (const entry of entries) {
              const full = path.join(dir, entry.name);
              const nextRel = relDir ? `${relDir}/${entry.name}` : entry.name;
              if (entry.isDirectory()) {
                await walk(full, nextRel);
              } else if (/\.(jpg|jpeg|png|webp|avif|svg)$/i.test(entry.name)) {
                const subFolder = relDir.split("/")[0] || "images";
                if (!folder || subFolder === folder) {
                  staticImages.push({
                    url: `/images/${nextRel}`,
                    folder: subFolder,
                    filename: entry.name,
                  });
                }
              }
            }
          };
          await walk(publicImagesRoot, "");
        } catch {
          // Ignore if public/images unavailable.
        }

        return {
          ok: true,
          summary: `Có ${uploadedDocs.length} file đã upload và ${staticImages.length} ảnh sẵn trên website.`,
          data: {
            uploaded: uploadedDocs,
            staticImages: staticImages.slice(0, limit),
          },
        };
      }
      case "search_web_images": {
        const query = str(args, "query");
        if (!query) return { ok: false, summary: "Thiếu từ khóa tìm ảnh.", data: null };
        const limit = Math.min(12, Math.max(1, num(args, "limit") ?? 6));
        const results: { title: string; url: string; thumbnail?: string; source: string; license?: string }[] = [];

        const [ovRes, wmRes] = await Promise.allSettled([
          fetch(
            `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=${limit}`,
            { headers: { "User-Agent": "FansipanGroupBot/1.0" }, signal: AbortSignal.timeout(7000) },
          ).then((r) => (r.ok ? r.json() : null)),
          fetch(
            `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
              `${query} filetype:bitmap`,
            )}&gsrnamespace=6&gsrlimit=${limit}&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=1200&format=json`,
            { headers: { "User-Agent": "FansipanGroupBot/1.0" }, signal: AbortSignal.timeout(7000) },
          ).then((r) => (r.ok ? r.json() : null)),
        ]);

        if (ovRes.status === "fulfilled" && Array.isArray(ovRes.value?.results)) {
          for (const item of ovRes.value.results as {
            title?: string;
            url?: string;
            thumbnail?: string;
            license?: string;
          }[]) {
            if (item.url && /^https?:\/\//i.test(item.url)) {
              results.push({
                title: item.title || query,
                url: item.url,
                thumbnail: item.thumbnail,
                source: "Openverse",
                license: item.license,
              });
            }
          }
        }

        if (wmRes.status === "fulfilled" && wmRes.value?.query?.pages) {
          const pages = Object.values(wmRes.value.query.pages) as {
            title?: string;
            imageinfo?: { url?: string; thumburl?: string; mime?: string }[];
          }[];
          for (const p of pages) {
            const info = p.imageinfo?.[0];
            if (
              info?.mime &&
              /^image\/(jpeg|png|webp)$/i.test(info.mime) &&
              (info.thumburl || info.url)
            ) {
              results.push({
                title: (p.title || query).replace(/^File:/i, ""),
                url: (info.thumburl || info.url)!,
                source: "Wikimedia Commons",
              });
            }
          }
        }

        const deduped = results.filter(
          (item, index, arr) => arr.findIndex((x) => x.url === item.url) === index,
        ).slice(0, limit);

        return {
          ok: deduped.length > 0,
          summary: deduped.length
            ? `Tìm thấy ${deduped.length} ảnh từ internet cho "${query}".`
            : `Không tìm thấy ảnh phù hợp cho "${query}". Hãy thử từ khóa tiếng Anh ngắn gọn hơn.`,
          data: deduped,
        };
      }
      case "save_image_from_url": {
        const rawUrl = str(args, "url");
        let parsed: URL;
        try {
          parsed = new URL(rawUrl);
        } catch {
          return { ok: false, summary: "URL ảnh không hợp lệ.", data: null };
        }
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
          return { ok: false, summary: "Chỉ hỗ trợ URL http/https.", data: null };
        }
        const host = parsed.hostname.toLowerCase();
        if (
          host === "localhost" ||
          host === "127.0.0.1" ||
          host === "::1" ||
          host.startsWith("10.") ||
          host.startsWith("192.168.") ||
          /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
          host.endsWith(".local")
        ) {
          return { ok: false, summary: "Không cho phép tải từ địa chỉ nội bộ.", data: null };
        }

        const res = await fetch(parsed.toString(), {
          headers: { "User-Agent": "FansipanGroupBot/1.0" },
          signal: AbortSignal.timeout(12_000),
        });
        if (!res.ok) {
          return { ok: false, summary: `Tải ảnh thất bại (HTTP ${res.status}).`, data: null };
        }
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.startsWith("image/")) {
          return { ok: false, summary: `URL không phải tệp ảnh (${contentType}).`, data: null };
        }
        const arrayBuf = await res.arrayBuffer();
        const ext =
          contentType.includes("png")
            ? ".png"
            : contentType.includes("webp")
              ? ".webp"
              : contentType.includes("avif")
                ? ".avif"
                : contentType.includes("svg")
                  ? ".svg"
                  : ".jpg";
        const baseName = str(args, "filename") || path.basename(parsed.pathname, path.extname(parsed.pathname)) || "web-image";
        const file = new File([arrayBuf], `${baseName}${ext}`, { type: contentType.split(";")[0] });
        const folderRaw = str(args, "folder");
        const folder = (["news", "projects", "banners", "partners", "editor"].includes(folderRaw)
          ? folderRaw
          : "news") as "news" | "projects" | "banners" | "partners" | "editor";
        const stored = await savePublicUpload(file, folder, "image");
        if (!stored.ok) {
          return { ok: false, summary: `Không lưu được ảnh (${stored.error}).`, data: null };
        }
        return { ok: true, summary: `Đã tải và lưu ảnh về thư viện: ${stored.url}`, data: { url: stored.url, sourceUrl: rawUrl } };
      }
      case "ocr_uploaded_image": {
        const url = str(args, "url");
        const { uploads } = await collections();
        const doc = await uploads.findOne({ id: url });
        if (!doc?.data) return { ok: false, summary: `Không tìm thấy file ${url} trong MongoDB.`, data: null };
        const base64 = Buffer.from(doc.data.buffer).toString("base64");
        const dataUrl = `data:${doc.contentType || "image/png"};base64,${base64}`;
        const text = await callDeepSIOcr(dataUrl);
        return { ok: true, summary: `Đã OCR xong ${doc.filename}.`, data: { url, text } };
      }

      /* ── Direct MongoDB Access ── */
      case "db_list_collections": {
        const db = await getDb();
        const list = await db.listCollections().toArray();
        const counts = await Promise.all(
          list.map(async (c) => ({
            name: c.name,
            count: await db.collection(c.name).estimatedDocumentCount(),
          })),
        );
        return { ok: true, summary: `Database ${db.databaseName} có ${counts.length} collection.`, data: counts };
      }
      case "db_find": {
        const colName = str(args, "collection");
        const db = await getDb();
        const filter = (args.filter as Record<string, unknown>) || {};
        const proj: Record<string, unknown> = {
          ...((args.projection as Record<string, unknown>) || {}),
          _id: 0,
        };
        if (colName === "admins") {
          delete proj.passwordHash;
          proj.passwordHash = 0;
        }
        if (colName === "uploads") {
          proj.data = 0;
        }
        const limit = Math.min(100, num(args, "limit") ?? 25);
        const sort = (args.sort as Record<string, 1 | -1>) || undefined;
        let cursor = db.collection(colName).find(filter, { projection: proj });
        if (sort) cursor = cursor.sort(sort);
        const docs = await cursor.limit(limit).toArray();
        return { ok: true, summary: `Truy vấn ${colName}: ${docs.length} kết quả.`, data: docs };
      }
      case "db_aggregate": {
        const colName = str(args, "collection");
        if (colName === "admins") {
          return { ok: false, summary: "Không cho phép aggregate trên collection admins.", data: null };
        }
        const db = await getDb();
        const pipeline = Array.isArray(args.pipeline) ? (args.pipeline as Record<string, unknown>[]) : [];
        const docs = await db.collection(colName).aggregate(pipeline).limit(100).toArray();
        return { ok: true, summary: `Aggregate ${colName}: ${docs.length} dòng.`, data: docs };
      }
      case "db_update": {
        const colName = str(args, "collection");
        if (PROTECTED_WRITE_COLLECTIONS.has(colName)) {
          return { ok: false, summary: `Collection ${colName} được bảo vệ, không thể ghi trực tiếp.`, data: null };
        }
        const db = await getDb();
        const filter = (args.filter as Record<string, unknown>) || {};
        const update = (args.update as Record<string, unknown>) || {};
        const res = bool(args, "many")
          ? await db.collection(colName).updateMany(filter, update)
          : await db.collection(colName).updateOne(filter, update);
        revalidateAll();
        return { ok: true, summary: `Đã cập nhật ${res.modifiedCount} bản ghi trong ${colName}.`, data: res };
      }
      case "db_delete": {
        const colName = str(args, "collection");
        if (PROTECTED_WRITE_COLLECTIONS.has(colName)) {
          return { ok: false, summary: `Collection ${colName} được bảo vệ, không thể xoá trực tiếp.`, data: null };
        }
        const db = await getDb();
        const filter = (args.filter as Record<string, unknown>) || {};
        const res = bool(args, "many")
          ? await db.collection(colName).deleteMany(filter)
          : await db.collection(colName).deleteOne(filter);
        revalidateAll();
        return { ok: true, summary: `Đã xoá ${res.deletedCount} bản ghi trong ${colName}.`, data: res };
      }

      default:
        return { ok: false, summary: `Tool "${name}" không tồn tại.`, data: null };
    }
  } catch (error) {
    return {
      ok: false,
      summary: error instanceof Error ? error.message : "Lỗi thực thi tool.",
      data: null,
    };
  }
}
