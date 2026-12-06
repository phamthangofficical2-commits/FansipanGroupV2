import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "@/components/ui/icons";
import { SectionHeading } from "@/components/ui/section-heading";
import { EditableImage } from "@/components/editor/editable-image";
import { paths, type Locale } from "@/lib/i18n";
import type { SiteData } from "@/lib/types";

const pending = {
  vi: "Nội dung đang được cập nhật.",
  en: "Content is being updated.",
};

function Caption({ label, note }: { label: string; note?: string }) {
  return (
    <figcaption className="mt-3 flex items-baseline justify-between gap-4 text-[0.8125rem]">
      <span className="text-ink-soft">{label}</span>
      {note ? <span className="shrink-0 text-muted">{note}</span> : null}
    </figcaption>
  );
}

export function StorySection({ locale }: { locale: Locale }) {
  const vi = locale === "vi";
  const frames = [
    {
      src: "/images/about/cooling.jpg",
      alt: vi ? "Hệ thống tháp giải nhiệt công nghiệp" : "Industrial cooling tower system",
      label: vi ? "Hệ thống lạnh công nghiệp" : "Industrial cooling",
    },
    {
      src: "/images/projects/nha-may-giay-an-hoa.jpg",
      alt: vi ? "Dây chuyền nhà máy Giấy An Hòa" : "An Hoa paper mill line",
      label: vi ? "Cơ điện nhà máy" : "Plant M&E",
    },
    {
      src: "/images/about/systems.jpg",
      alt: vi ? "Kỹ sư vận hành tại tủ điện" : "Engineer working on a switchboard",
      label: vi ? "Đội ngũ kỹ thuật" : "Engineering team",
    },
  ];

  return (
    <section className="bg-white py-20 lg:py-28">
      <div className="wrap">
        <SectionHeading
          label={vi ? "Câu chuyện hình thành" : "Our story"}
          title={vi ? "Một chặng đường được viết bằng công trình." : "A journey written in projects."}
          intro={
            vi
              ? "Từ Hà Nội, Hưng Yên, Hải Phòng đến Thanh Hóa — mỗi công trình là một mốc trên chặng đường."
              : "From Hanoi and Hung Yen to Hai Phong and Thanh Hoa — every project is a milestone."
          }
          action={
            <Link href={`/${locale}${paths.about}`} className="link-arrow">
              {vi ? "Xem câu chuyện" : "Read our story"}
              <ArrowRight className="size-4" />
            </Link>
          }
        />

        <div className="mt-12 grid gap-6 sm:grid-cols-3">
          {frames.map((frame, index) => (
            <figure key={frame.src} className="group">
              <div className="relative aspect-[4/5] overflow-hidden bg-sky">
                <EditableImage
                  k={`home.story.image.${index + 1}`}
                  src={frame.src}
                  alt={frame.alt}
                  fill
                  sizes="(min-width: 640px) 33vw, 100vw"
                  className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.03]"
                />
              </div>
              <Caption label={frame.label} note={`0${index + 1}`} />
            </figure>
          ))}
        </div>

        <p className="mt-8 max-w-xl text-[0.8125rem] leading-relaxed text-muted">
          {pending[locale]}
        </p>
      </div>
    </section>
  );
}

export function CertificationsSection({ locale }: { locale: Locale }) {
  const vi = locale === "vi";
  const works = [
    {
      src: "/images/projects/nha-may-giay-an-hoa.jpg",
      name: "Nhà máy Giấy An Hòa",
      alt: vi ? "Dây chuyền sản xuất tại Nhà máy Giấy An Hòa" : "Production line at An Hoa paper mill",
    },
    {
      src: "/images/projects/hoa-phat-phoi-thep.jpg",
      name: "Nhà máy Phôi thép Hòa Phát",
      alt: vi ? "Nhà máy Phôi thép Hòa Phát" : "Hoa Phat steel billet plant",
    },
    {
      src: "/images/projects/nha-may-panasonic.jpg",
      name: "Nhà máy Panasonic",
      alt: vi ? "Nhà máy Panasonic" : "Panasonic factory",
    },
    {
      src: "/images/projects/vaeco-noi-bai.jpg",
      name: "VAECO Nội Bài",
      alt: vi ? "Kỹ thuật viên VAECO tại Nội Bài" : "VAECO technician at Noi Bai",
    },
  ];

  return (
    <section className="bg-cloud py-20 lg:py-28">
      <div className="wrap">
        <SectionHeading
          label={vi ? "Chứng chỉ & giải thưởng" : "Certifications & awards"}
          title={
            vi
              ? "Minh chứng cho chất lượng và trách nhiệm."
              : "Evidence of quality and responsibility."
          }
          intro={
            vi
              ? "Hồ sơ chứng chỉ đang được cập nhật. Những công trình dưới đây là minh chứng cho năng lực đã triển khai."
              : "Certification records are being updated. The projects below evidence the capability we have delivered."
          }
          action={
            <Link href={`/${locale}${paths.profile}`} className="link-arrow">
              {vi ? "Xem hồ sơ năng lực" : "View company profile"}
              <ArrowRight className="size-4" />
            </Link>
          }
        />

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {works.map((work, index) => (
            <figure key={work.src} className="group">
              <div className="relative aspect-[4/5] overflow-hidden bg-sky">
                <EditableImage
                  k={`home.certifications.image.${index + 1}`}
                  src={work.src}
                  alt={work.alt}
                  fill
                  sizes="(min-width: 1024px) 24vw, (min-width: 640px) 50vw, 100vw"
                  className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.03]"
                />
                <span className="absolute left-0 top-0 bg-white/95 px-2.5 py-1.5 text-[0.62rem] uppercase tracking-[0.14em] text-muted">
                  {vi ? "Đang cập nhật" : "Updating"}
                </span>
              </div>
              <Caption label={work.name} />
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LeadershipSection({ locale }: { locale: Locale }) {
  const vi = locale === "vi";

  return (
    <section className="bg-white py-20 lg:py-28">
      <div className="wrap">
        <SectionHeading
          label={vi ? "Ban lãnh đạo" : "Leadership"}
          title={vi ? "Những người dẫn dắt đội ngũ." : "The people leading the team."}
          intro={
            vi
              ? "Đội ngũ kỹ sư và chuyên gia vận hành trực tiếp tại công trình, từ khảo sát đến bàn giao."
              : "Engineers and specialists work directly on site, from survey to handover."
          }
        />

        <div className="mt-12 grid gap-6 lg:grid-cols-12">
          <figure className="group lg:col-span-7">
            <div className="relative aspect-[16/10] overflow-hidden bg-sky">
              <EditableImage
                k="home.leadership.image.1"
                src="/images/about/systems.jpg"
                alt={
                  vi
                    ? "Kỹ sư vận hành kiểm tra tủ điện trung tâm"
                    : "Engineer inspecting a main switchboard"
                }
                fill
                sizes="(min-width: 1024px) 58vw, 100vw"
                className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.03]"
              />
            </div>
            <Caption
              label={vi ? "Vận hành và kiểm tra hệ thống điện" : "Operating and testing electrical systems"}
            />
          </figure>

          <figure className="group lg:col-span-5">
            <div className="relative aspect-[16/10] overflow-hidden bg-sky lg:aspect-[4/5]">
              <EditableImage
                k="home.leadership.image.2"
                src="/images/about/team.jpg"
                alt={
                  vi
                    ? "Kỹ thuật viên đo kiểm hệ thống lạnh"
                    : "Technician measuring a refrigeration system"
                }
                fill
                sizes="(min-width: 1024px) 40vw, 100vw"
                className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.03]"
              />
            </div>
            <Caption label={vi ? "Đo kiểm hệ thống lạnh" : "Refrigeration system testing"} />
          </figure>
        </div>

        <p className="mt-8 max-w-xl text-[0.8125rem] leading-relaxed text-muted">
          {vi
            ? "Hồ sơ ban lãnh đạo đang được cập nhật."
            : "Leadership profiles are being updated."}
        </p>
      </div>
    </section>
  );
}

export function FacilitiesSection({
  locale,
  site,
}: {
  locale: Locale;
  site: SiteData;
}) {
  const vi = locale === "vi";

  return (
    <section className="bg-cloud py-20 lg:py-28">
      <div className="wrap">
        <SectionHeading
          label={vi ? "Cơ sở vật chất" : "Facilities"}
          title={
            vi
              ? "Văn phòng và nhà xưởng trên hai địa điểm."
              : "Office and factory across two locations."
          }
          intro={
            vi
              ? "Văn phòng giao dịch tại Hà Nội và nhà xưởng tại Hưng Yên, phục vụ khảo sát, chế tạo và bảo trì."
              : "A Hanoi office and a Hung Yen factory for survey, fabrication and maintenance."
          }
        />

        <div className="mt-12 grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="relative aspect-[16/10] overflow-hidden bg-sky">
              <EditableImage
                k="home.facilities.image"
                src="/images/careers/panel.jpg"
                alt={
                  vi
                    ? "Thiết bị và xưởng kỹ thuật của Fansipan Group"
                    : "Fansipan Group workshop equipment"
                }
                fill
                sizes="(min-width: 1024px) 58vw, 100vw"
                className="object-cover"
              />
            </div>
            <p className="mt-3 text-[0.75rem] leading-relaxed text-muted">
              {vi
                ? "Hình ảnh minh họa thiết bị và xưởng kỹ thuật."
                : "Illustrative image of workshop equipment."}
            </p>
          </div>

          <div className="lg:col-span-5">
            {site.offices.map((office) => (
              <a
                key={office.id}
                href={office.mapUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="group block border-t border-line py-6 first:border-t-0 first:pt-0"
              >
                <p className="num text-[0.62rem] uppercase tracking-[0.16em] text-muted">
                  {office.kind[locale]}
                </p>
                <p className="mt-2 display-4 text-ink transition-colors group-hover:text-brand">
                  {office.name[locale]}
                </p>
                <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-soft">
                  {office.address[locale]}
                </p>
                <span className="mt-3 inline-flex items-center gap-2 text-[0.8125rem] text-brand">
                  {vi ? "Xem bản đồ" : "View map"}
                  <ArrowUpRight className="size-3.5" />
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function TestimonialsSection({ locale }: { locale: Locale }) {
  const vi = locale === "vi";

  return (
    <section className="bg-white py-20 lg:py-28">
      <div className="wrap grid gap-10 lg:grid-cols-12 lg:items-center">
        <figure className="group lg:col-span-5">
          <div className="relative aspect-[16/10] overflow-hidden bg-sky lg:aspect-[4/5]">
            <EditableImage
              k="home.testimonials.image"
              src="/images/projects/pullman-ha-noi.jpg"
              alt={vi ? "Công trình Khách sạn Pullman Hà Nội" : "Pullman Hanoi hotel project"}
              fill
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.03]"
            />
          </div>
          <Caption label={vi ? "Khách sạn Pullman Hà Nội" : "Pullman Hanoi hotel"} />
        </figure>

        <div className="lg:col-span-6 lg:col-start-7">
          <h2 className="font-display text-[0.95rem] font-medium text-muted">
            {vi ? "Cảm nhận khách hàng" : "Testimonials"}
          </h2>
          <blockquote className="mt-6 display-2 text-ink">
            {vi
              ? "“Một hệ thống tốt là hệ thống vận hành ổn định, tiết kiệm và không cần khách hàng phải nghĩ tới.”"
              : "“A good system runs quietly — stable, efficient, and out of the client’s way.”"}
          </blockquote>
          <p className="mt-6 text-[0.95rem] text-ink-soft">Fansipan Group</p>

          <p className="mt-8 border-t border-line pt-5 text-[0.8125rem] leading-relaxed text-muted">
            {vi
              ? "Cảm nhận từ khách hàng đang được cập nhật."
              : "Client testimonials are being updated."}
          </p>

          <Link href={`/${locale}${paths.projects}`} className="link-arrow mt-6">
            {vi ? "Xem công trình đã bàn giao" : "View delivered projects"}
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function FaqSection({ locale, site }: { locale: Locale; site: SiteData }) {
  const faqs =
    locale === "vi"
      ? [
          {
            q: "Fansipan Group cung cấp những dịch vụ nào?",
            a: "Cơ điện (M&E), điều hòa – làm lạnh (HVAC), tháp giải nhiệt & thiết bị công nghiệp, và bảo trì hệ thống.",
          },
          {
            q: "Làm thế nào để yêu cầu khảo sát hoặc báo giá?",
            a: "Bạn có thể gửi form trên website, gọi hotline hoặc email. Đội ngũ sẽ liên hệ để xác nhận nhu cầu và sắp xếp khảo sát khi cần.",
          },
          {
            q: "Fansipan Group đang hoạt động tại những khu vực nào?",
            a: "Thị trường hiện tại gồm Hà Nội, Hưng Yên, Hải Phòng và Thanh Hóa; mục tiêu mở rộng sang Bắc Ninh, Thái Nguyên và Phú Thọ.",
          },
          {
            q: "Có thể xem hồ sơ năng lực ở đâu?",
            a: "Hồ sơ năng lực được trình bày dạng sách lật tại trang Hồ sơ năng lực và có thể tải xuống dạng PDF.",
          },
        ]
      : [
          {
            q: "What services does Fansipan Group provide?",
            a: "M&E, HVAC, cooling towers and industrial equipment, and system maintenance.",
          },
          {
            q: "How can I request a survey or quotation?",
            a: "Send the form on this website, call the hotline or email us. Our team will confirm your requirements and arrange a survey if required.",
          },
          {
            q: "Where does Fansipan Group operate?",
            a: "Our current markets are Hanoi, Hung Yen, Hai Phong and Thanh Hoa, with plans to expand to Bac Ninh, Thai Nguyen and Phu Tho.",
          },
          {
            q: "Where can I find the company profile?",
            a: "The profile is available as a page-turning book on the Company profile page and can be downloaded as a PDF.",
          },
        ];

  return (
    <section className="bg-cloud py-20 lg:py-28">
      <div className="wrap">
        <SectionHeading
          label={locale === "vi" ? "Câu hỏi thường gặp" : "FAQ"}
          title={locale === "vi" ? "Câu hỏi trước khi bắt đầu." : "Questions before we start."}
          intro={
            locale === "vi"
              ? "Một số câu hỏi thường gặp. Nếu chưa có câu trả lời bạn cần, hãy liên hệ trực tiếp."
              : "A few common questions. If yours is not covered, contact us directly."
          }
          action={
            <Link href={`/${locale}${paths.contact}`} className="link-arrow">
              {site.contact.hotlineDisplay}
              <ArrowRight className="size-4" />
            </Link>
          }
        />
        <div className="mt-10 max-w-4xl border-t border-line">
          {faqs.map((faq, index) => (
            <details key={faq.q} className="group border-b border-line bg-white/60">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 px-1 py-5 text-[0.92rem] font-medium text-ink">
                <span className="flex gap-4">
                  <span className="num text-[0.68rem] font-semibold text-brand">0{index + 1}</span>
                  {faq.q}
                </span>
                <span className="text-brand transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="pb-5 pl-10 pr-8 text-[0.85rem] leading-relaxed text-muted">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
