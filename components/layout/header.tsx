"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Close, LayoutGrid, Menu } from "@/components/ui/icons";
import { Logo } from "@/components/brand/logo";
import { EditableText } from "@/components/editor/editable-text";
import { cn } from "@/lib/utils";
import { paths, switchLocalePath, ui, type Locale } from "@/lib/i18n";
import type { SiteData } from "@/lib/types";

export function Header({
  locale,
  site,
}: {
  locale: Locale;
  site: SiteData;
}) {
  const pathname = usePathname();
  const t = ui[locale];
  const [menu, setMenu] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  const home = `/${locale}`;
  const onPhoto = pathname === home || pathname === `${home}/`;
  const vi = locale === "vi";

  useEffect(() => {
    setMenu(false);
    setExpanded(false);
  }, [pathname]);

  useEffect(() => {
    if (!menu) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  useEffect(() => {
    if (!expanded) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setExpanded(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [expanded]);

  const isActive = (path: string) => {
    const full = `/${locale}${path}`;
    if (!path) return pathname === home || pathname === `${home}/`;
    return pathname === full || pathname.startsWith(`${full}/`);
  };

  // The bar stays short: four main pages, then one icon opens the rest.
  const links = [
    { label: t.nav.services, path: paths.services, key: "nav.services" },
    { label: t.nav.projects, path: paths.projects, key: "nav.projects" },
    { label: t.nav.about, path: paths.about, key: "nav.about" },
    { label: t.nav.news, path: paths.news, key: "nav.news" },
  ];

  const allLinks = [
    { label: t.nav.home, path: paths.home, key: "nav.home" },
    { label: t.nav.about, path: paths.about, key: "nav.about" },
    { label: t.nav.services, path: paths.services, key: "nav.services" },
    { label: t.nav.projects, path: paths.projects, key: "nav.projects" },
    { label: t.nav.profile, path: paths.profile, key: "nav.profile" },
    { label: t.nav.news, path: paths.news, key: "nav.news" },
    { label: t.nav.careers, path: paths.careers, key: "nav.careers" },
    { label: t.nav.contact, path: paths.contact, key: "nav.contact" },
  ];

  return (
    <header
      ref={headerRef}
      className={cn(
        "absolute inset-x-0 top-0 z-50",
        // The home banner starts behind the header, so the header has no bar:
        // a soft wash keeps the logo and links readable on the photograph.
        // Other pages keep the light bar above their hero. The blur is dropped
        // while the drawer is open because backdrop-filter would become the
        // containing block for the fixed drawer.
        !onPhoto && !menu && "border-b border-line bg-white/92 backdrop-blur",
      )}
    >
      {onPhoto ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[linear-gradient(to_bottom,rgba(248,250,255,0.96),rgba(248,250,255,0.74)_46%,transparent)]"
        />
      ) : null}

      <div className="wrap relative flex h-24 items-center justify-between gap-5">
        <Link
          href={home}
          aria-label={site.company.displayName}
          className="shrink-0 transition-opacity hover:opacity-80"
        >
          <Logo size="md" />
        </Link>

        <nav
          aria-label={t.labels.menu}
          className="hidden items-center gap-6 text-[0.95rem] text-ink lg:flex"
        >
          {links.map((item) => (
            <Link
              key={item.path}
              href={`/${locale}${item.path}`}
              className={cn(
                "whitespace-nowrap transition-opacity hover:opacity-60",
                isActive(item.path) && "underline decoration-1 underline-offset-[6px]",
              )}
            >
              <EditableText k={item.key} defaultText={item.label} as="span" />
            </Link>
          ))}

          <span aria-hidden className="h-4 w-px bg-line" />

          <div className="flex items-center gap-2 text-[0.8125rem]">
            {(["vi", "en"] as const).map((code) => (
              <Link
                key={code}
                href={switchLocalePath(pathname, code)}
                hrefLang={code}
                className={cn(
                  "uppercase transition-opacity hover:opacity-60",
                  locale === code
                    ? "underline decoration-1 underline-offset-[5px]"
                    : "opacity-55",
                )}
                aria-current={locale === code ? "true" : undefined}
              >
                {code}
              </Link>
            ))}
          </div>

          <Link
            href={`/${locale}${paths.contact}#quote`}
            className="btn btn-primary btn-sm"
          >
            <EditableText k="nav.quote" defaultText={t.actions.quote} as="span" />
          </Link>

          <button
            type="button"
            onClick={() => setExpanded((open) => !open)}
            aria-label={expanded ? t.actions.close : t.labels.menu}
            aria-expanded={expanded}
            aria-controls="site-menu-panel"
            className={cn(
              "inline-flex size-11 items-center justify-center border transition-colors",
              expanded
                ? "border-ink bg-ink text-white hover:bg-navy"
                : "border-line bg-white/70 text-ink hover:border-ink hover:bg-white",
            )}
          >
            {expanded ? (
              <Close className="size-5" strokeWidth={1.6} />
            ) : (
              <LayoutGrid className="size-5" strokeWidth={1.6} />
            )}
          </button>
        </nav>

        <button
          type="button"
          onClick={() => setMenu(true)}
          aria-label={t.labels.menu}
          aria-expanded={menu}
          className="inline-flex size-11 items-center justify-center text-ink lg:hidden"
        >
          <Menu className="size-6" strokeWidth={1.6} />
        </button>
      </div>

      {expanded ? (
        <>
          {/* Inside the banner: dim the photo, then float the full list over it
              instead of stacking another full-width section under the bar. */}
          <div
            aria-hidden
            onClick={() => setExpanded(false)}
            className="fixed inset-0 -z-10 hidden bg-navy/35 lg:block"
          />
          <div
            id="site-menu-panel"
            className="absolute inset-x-0 top-full hidden lg:block"
          >
            <div className="wrap pt-2">
              <div className="max-h-[calc(100svh-8.5rem)] overflow-y-auto border border-line bg-white shadow-[0_44px_90px_-54px_rgba(6,15,40,0.75)]">
                <div className="grid gap-10 px-8 py-8 lg:grid-cols-12">
                  <nav aria-label={t.labels.menu} className="lg:col-span-7">
                    <p className="num text-[0.62rem] uppercase tracking-[0.18em] text-muted">
                      {vi ? "Tất cả mục" : "All sections"}
                    </p>
                    <ul className="mt-4 grid gap-x-10 sm:grid-cols-2">
                      {allLinks.map((item, index) => (
                        <li key={item.key}>
                          <Link
                            href={`/${locale}${item.path}`}
                            onClick={() => setExpanded(false)}
                            className="group flex items-baseline gap-3 border-t border-line py-3"
                          >
                            <span className="num text-[0.6rem] text-muted">
                              0{index + 1}
                            </span>
                            <span
                              className={cn(
                                "display-4 transition-colors group-hover:text-brand",
                                isActive(item.path) ? "text-brand" : "text-ink",
                              )}
                            >
                              <EditableText
                                k={item.key}
                                defaultText={item.label}
                                as="span"
                              />
                            </span>
                            <ArrowUpRight className="ml-auto size-4 shrink-0 self-center text-brand opacity-0 transition-opacity group-hover:opacity-100" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </nav>

                  <div className="lg:col-span-4 lg:col-start-9">
                    <p className="num text-[0.62rem] uppercase tracking-[0.18em] text-muted">
                      {vi ? "Liên hệ trực tiếp" : "Direct contact"}
                    </p>
                    <div className="mt-4 space-y-2.5">
                      <a href={`tel:${site.contact.hotline}`} className="block">
                        <span className="block text-[0.72rem] text-muted">
                          Hotline
                        </span>
                        <span className="num display-4 text-ink transition-colors hover:text-brand">
                          {site.contact.hotlineDisplay}
                        </span>
                      </a>
                      <a
                        href={`mailto:${site.contact.email}`}
                        className="block break-all text-[0.9rem] text-ink-soft transition-colors hover:text-ink"
                      >
                        {site.contact.email}
                      </a>
                    </div>

                    <div className="mt-6 flex flex-wrap gap-2.5">
                      <Link
                        href={`/${locale}${paths.contact}#quote`}
                        onClick={() => setExpanded(false)}
                        className="btn btn-primary btn-sm"
                      >
                        <EditableText
                          k="nav.quote"
                          defaultText={t.actions.quote}
                          as="span"
                        />
                      </Link>
                      <Link
                        href={`/${locale}${paths.profile}`}
                        onClick={() => setExpanded(false)}
                        className="btn btn-outline btn-sm"
                      >
                        {t.nav.profile}
                      </Link>
                    </div>

                    <div className="mt-6 space-y-2.5 border-t border-line pt-4">
                      {site.offices.map((office) => (
                        <p
                          key={office.id}
                          className="text-[0.78rem] leading-relaxed text-muted"
                        >
                          <span className="block text-[0.78rem] text-ink">
                            {office.name[locale]}
                          </span>
                          {office.address[locale]}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}

      {menu ? (
        <div className="fixed inset-0 z-[70] flex flex-col bg-cloud text-ink">
          <div className="wrap flex h-24 shrink-0 items-center justify-between border-b border-line">
            <Link href={home} aria-label={site.company.displayName}>
              <Logo size="md" />
            </Link>
            <button
              type="button"
              onClick={() => setMenu(false)}
              aria-label={t.actions.close}
              className="inline-flex size-11 items-center justify-center text-ink"
            >
              <Close className="size-6" strokeWidth={1.6} />
            </button>
          </div>

          <nav
            aria-label={t.labels.menu}
            className="wrap flex min-h-0 flex-1 flex-col justify-center gap-2 overflow-y-auto py-8"
          >
            {allLinks.map((item) => (
              <Link
                key={item.path}
                href={`/${locale}${item.path}`}
                className="display-2 w-fit text-ink transition-colors hover:text-brand"
              >
                <EditableText k={item.key} defaultText={item.label} as="span" />
              </Link>
            ))}
          </nav>

          <div className="wrap flex shrink-0 flex-wrap items-center justify-between gap-4 border-t border-line py-6">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[1rem] text-ink-soft">
              <a href={`tel:${site.contact.hotline}`} className="num hover:text-brand">
                {site.contact.hotlineDisplay}
              </a>
              <a href={`mailto:${site.contact.email}`} className="hover:text-brand">
                {site.contact.email}
              </a>
            </div>
            <div className="flex items-center gap-2 text-[0.8125rem]">
              {(["vi", "en"] as const).map((code) => (
                <Link
                  key={code}
                  href={switchLocalePath(pathname, code)}
                  hrefLang={code}
                  className={cn(
                    "uppercase",
                    locale === code
                      ? "text-ink underline decoration-1 underline-offset-[5px]"
                      : "text-muted hover:text-ink",
                  )}
                >
                  {code}
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
