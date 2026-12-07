import Link from "next/link";
import { ArrowRight } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/reveal";
import { Editable } from "@/components/editor/editable";
import { paths, ui, type Locale } from "@/lib/i18n";
import type { Banner, SiteData } from "@/lib/types";
import { HeroShowcase, type HeroShowcaseSlide } from "./hero-crossfade";

const copy = {
  vi: {
    eyebrow: "FANSIPAN GROUP / ENGINEERING",
    headline1: "Một đầu mối,",
    headline2: "trọn vòng đời",
    headline3: "hệ thống.",
    support:
      "Từ tư vấn, thiết kế đến thi công, vận hành và bảo trì các hệ thống cơ điện, HVAC và thiết bị công nghiệp.",
    ctaPrimary: "Khám phá năng lực",
    ctaSecondary: "Xem dự án",
    disciplines: "M&E  •  HVAC  •  LÀM LẠNH  •  BẢO TRÌ",
    slides: [
      {
        id: "me",
        code: "01",
        title: "Cơ điện M&E",
        tag: "M&E / HVAC ENGINEERING",
        src: "/images/hero-engineering.jpg",
        alt: "Hệ thống chiller, đường ống công nghiệp và kỹ sư Fansipan Group kiểm tra trên mái nhà máy",
        insetSrc: "/images/careers/technicians.jpg",
        insetAlt: "Kỹ thuật viên đo kiểm áp suất môi chất lạnh bằng đồng hồ chuyên dụng",
      },
      {
        id: "hvac",
        code: "02",
        title: "HVAC & Làm lạnh",
        tag: "HVAC & REFRIGERATION",
        src: "/images/services/hvac.jpg",
        alt: "Hệ thống điều hòa công nghiệp rooftop HVAC do Fansipan Group triển khai",
        insetSrc: "/images/projects/ge-hai-phong-chiller.jpg",
        insetAlt: "Cụm máy làm lạnh nước Chiller công suất lớn tại nhà máy",
      },
      {
        id: "cooling",
        code: "03",
        title: "Tháp giải nhiệt",
        tag: "COOLING TOWER SYSTEMS",
        src: "/images/about/cooling.jpg",
        alt: "Hệ thống tháp giải nhiệt và tuyến ống tuần hoàn nước làm mát",
        insetSrc: "/images/about/plant.jpg",
        insetAlt: "Hệ thống tháp giải nhiệt quy mô lớn tại nhà máy nhiệt điện",
      },
      {
        id: "maintenance",
        code: "04",
        title: "Bảo trì hệ thống",
        tag: "PREVENTIVE MAINTENANCE",
        src: "/images/careers/panel.jpg",
        alt: "Kỹ sư vận hành tủ điều khiển trung tâm và giám sát thông số hệ thống",
        insetSrc: "/images/services/maintenance.jpg",
        insetAlt: "Kiểm tra, hiệu chỉnh áp suất và bảo trì định kỳ hệ thống lạnh",
      },
    ],
  },
  en: {
    eyebrow: "FANSIPAN GROUP / ENGINEERING",
    headline1: "One point of contact,",
    headline2: "full system",
    headline3: "lifecycle.",
    support:
      "From consultancy and design to installation, operation and maintenance of M&E, HVAC and industrial equipment.",
    ctaPrimary: "Explore capabilities",
    ctaSecondary: "View projects",
    disciplines: "M&E  •  HVAC  •  COOLING  •  MAINTENANCE",
    slides: [
      {
        id: "me",
        code: "01",
        title: "M&E Engineering",
        tag: "M&E / HVAC ENGINEERING",
        src: "/images/hero-engineering.jpg",
        alt: "Industrial chiller plant, stainless piping and Fansipan site engineer inspecting on factory rooftop",
        insetSrc: "/images/careers/technicians.jpg",
        insetAlt: "Technicians calibrating refrigerant pressure with a manifold gauge set",
      },
      {
        id: "hvac",
        code: "02",
        title: "HVAC & Cooling",
        tag: "HVAC & REFRIGERATION",
        src: "/images/services/hvac.jpg",
        alt: "Rooftop industrial HVAC units installed by Fansipan Group",
        insetSrc: "/images/projects/ge-hai-phong-chiller.jpg",
        insetAlt: "Industrial chiller package serving plant cooling load",
      },
      {
        id: "cooling",
        code: "03",
        title: "Cooling Towers",
        tag: "COOLING TOWER SYSTEMS",
        src: "/images/about/cooling.jpg",
        alt: "Cooling tower banks and condenser water header pipework",
        insetSrc: "/images/about/plant.jpg",
        insetAlt: "Thermal power plant cooling towers illuminated at night",
      },
      {
        id: "maintenance",
        code: "04",
        title: "System Maintenance",
        tag: "PREVENTIVE MAINTENANCE",
        src: "/images/careers/panel.jpg",
        alt: "Engineer inspecting digital control panel during scheduled system check",
        insetSrc: "/images/services/maintenance.jpg",
        insetAlt: "Preventive maintenance and pressure calibration on cooling system",
      },
    ],
  },
} as const satisfies Record<
  Locale,
  {
    eyebrow: string;
    headline1: string;
    headline2: string;
    headline3: string;
    support: string;
    ctaPrimary: string;
    ctaSecondary: string;
    disciplines: string;
    slides: HeroShowcaseSlide[];
  }
>;

export async function Hero({
  locale,
  site,
  banners = [],
}: {
  locale: Locale;
  site: SiteData;
  banners?: Banner[];
}) {
  const t = ui[locale];
  const c = copy[locale];

  // Respect custom admin banners if configured beyond the legacy mountain placeholder
  const customBanners = banners.filter(
    (banner) =>
      banner.id !== "hero-fansipan" &&
      Boolean(banner.image) &&
      banner.image !== "/images/hero-fansipan.jpg",
  );

  const slides: HeroShowcaseSlide[] = c.slides.map((base, index) => {
    const custom = customBanners[index];
    if (!custom) return { ...base };
    return {
      ...base,
      src: custom.image,
      alt: custom.alt[locale] || base.alt,
      tag: custom.title[locale]
        ? custom.title[locale].toUpperCase()
        : base.tag,
    };
  });

  const leftContent = (
    <>
      <Reveal>
        <Editable
          k="home.hero.eyebrow"
          locale={locale}
          fallback={c.eyebrow}
          as="p"
          className="font-mono text-[10.5px] font-medium uppercase tracking-[0.22em] text-muted sm:text-[11px]"
        />
      </Reveal>

      <Reveal delay={60}>
        <h1 className="mt-4 font-display text-[clamp(2.3rem,4.1vw,4.05rem)] font-semibold leading-[1.04] tracking-[-0.022em] text-ink">
          <Editable
            k="home.hero.headline1"
            locale={locale}
            fallback={c.headline1}
            as="span"
            className="block"
          />
          <span className="relative inline-block pb-1">
            <Editable
              k="home.hero.headline2"
              locale={locale}
              fallback={c.headline2}
              as="span"
            />
            <span
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-[3px] bg-accent"
            />
          </span>
          <Editable
            k="home.hero.headline3"
            locale={locale}
            fallback={c.headline3}
            as="span"
            className="block"
          />
        </h1>
      </Reveal>

      <Reveal delay={120}>
        <Editable
          k="home.hero.support"
          locale={locale}
          fallback={c.support}
          as="p"
          className="mt-5 max-w-[38ch] text-[0.98rem] leading-[1.6] text-ink-soft sm:text-[1.04rem]"
        />
      </Reveal>

      <Reveal delay={180}>
        <div className="mt-7 flex flex-wrap items-center gap-5 sm:gap-6">
          <Link
            href={`/${locale}${paths.profile}`}
            className="btn btn-primary min-h-[2.75rem] px-6 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.15em]"
          >
            <Editable
              k="home.hero.action"
              locale={locale}
              fallback={c.ctaPrimary}
              as="span"
            />
            <ArrowRight className="size-3.5" />
          </Link>

          <Link
            href={`/${locale}${paths.projects}`}
            className="inline-flex items-center gap-2 border-b border-ink pb-1 font-mono text-[11px] font-semibold uppercase tracking-[0.15em] text-ink transition-colors hover:border-accent hover:text-accent"
          >
            <Editable
              k="home.hero.secondaryAction"
              locale={locale}
              fallback={c.ctaSecondary}
              as="span"
            />
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </Reveal>

      <Reveal delay={230}>
        <Editable
          k="home.hero.disciplines"
          locale={locale}
          fallback={c.disciplines}
          as="p"
          className="mt-8 font-mono text-[10px] uppercase tracking-[0.22em] text-muted sm:mt-10 sm:text-[10.5px]"
        />
      </Reveal>
    </>
  );

  return (
    <section className="relative isolate overflow-hidden bg-[#f8f9fb] pt-20 text-ink lg:h-[min(100svh,860px)] lg:min-h-[680px] lg:pt-[84px]">
      <HeroShowcase slides={slides} leftContent={leftContent} />

      <div className="sr-only">
        <p>
          {site.company.displayName} — {site.company.slogan[locale]}.
        </p>
        <p>{t.nav.profile}</p>
      </div>
    </section>
  );
}
