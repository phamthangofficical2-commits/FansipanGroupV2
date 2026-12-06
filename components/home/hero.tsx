import Link from "next/link";
import { ArrowRight } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/reveal";
import { Editable } from "@/components/editor/editable";
import { paths, ui, type Locale } from "@/lib/i18n";
import type { Banner, SiteData } from "@/lib/types";
import { HeroCrossfade, type HeroFrame } from "./hero-crossfade";

const copy = {
  vi: {
    support:
      "Nhà thầu cơ điện, HVAC và bảo trì hệ thống cho nhà máy và khu công nghiệp.",
    disciplines: "Cơ điện · HVAC · Tháp giải nhiệt · Bảo trì",
    action: "Yêu cầu báo giá / Khảo sát",
    frames: [
      {
        src: "/images/hero-fansipan.jpg",
        alt: "Đỉnh Fansipan nhìn từ trên cao, lá cờ đỏ giữa biển mây",
      },
    ],
  },
  en: {
    support:
      "An M&E, HVAC and system maintenance contractor for factories and industrial parks.",
    disciplines: "M&E · HVAC · Cooling towers · Maintenance",
    action: "Request a quote / survey",
    frames: [
      {
        src: "/images/hero-fansipan.jpg",
        alt: "The Fansipan summit above the clouds, with the red flag in the centre",
      },
    ],
  },
} as const satisfies Record<
  Locale,
  { support: string; disciplines: string; action: string; frames: HeroFrame[] }
>;

export function Hero({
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
  const frames: HeroFrame[] = banners.length
    ? banners.map((banner) => ({ src: banner.image, alt: banner.alt[locale] }))
    : [...c.frames];

  return (
    <section className="relative isolate min-h-[640px] overflow-hidden bg-navy text-white lg:h-[100svh]">
      <div className="absolute inset-0" aria-hidden>
        <HeroCrossfade frames={frames} />
        <div className="absolute inset-x-0 bottom-0 h-[78%] bg-[linear-gradient(to_top,rgba(0,0,0,0.9),rgba(0,0,0,0.42)_55%,transparent_82%)]" />
        <div className="absolute inset-x-0 bottom-0 h-[70%] bg-[radial-gradient(90%_100%_at_0%_100%,rgba(4,12,30,0.72),transparent_66%)]" />
      </div>

      <div className="wrap relative flex h-full min-h-[640px] flex-col justify-end pb-16 pt-40 lg:min-h-0 lg:pb-20">
        <div className="max-w-[40rem]">
          <h1 className="sr-only">{site.company.displayName}</h1>

          <Reveal>
            <Editable
              k="home.hero.support"
              locale={locale}
              fallback={c.support}
              as="p"
              className="max-w-[26ch] font-display text-[clamp(1.35rem,2.1vw,1.95rem)] font-medium leading-[1.22] tracking-[-0.01em] text-white lg:max-w-[30ch]"
            />
          </Reveal>
          <Reveal delay={120}>
            <Editable
              k="home.hero.disciplines"
              locale={locale}
              fallback={c.disciplines}
              as="p"
              className="mt-4 text-[0.75rem] uppercase tracking-[0.14em] text-white/80"
            />
          </Reveal>
          <Reveal delay={180}>
            <div className="mt-7">
              <Link
                href={`/${locale}${paths.contact}#quote`}
                className="btn btn-primary w-full sm:w-auto"
              >
                <Editable
                  k="home.hero.action"
                  locale={locale}
                  fallback={c.action}
                  as="span"
                />
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </Reveal>
        </div>
      </div>

      <div className="sr-only">
        <p>
          {site.company.displayName} — {site.company.slogan[locale]}.
        </p>
        <p>{t.nav.profile}</p>
      </div>
    </section>
  );
}
