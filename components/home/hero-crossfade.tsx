"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

export type HeroFrame = { src: string; alt: string };

export type HeroShowcaseSlide = {
  id: string;
  code: string;
  title: string;
  tag: string;
  src: string;
  alt: string;
  insetSrc: string;
  insetAlt: string;
};

export function HeroCrossfade({ frames }: { frames: HeroFrame[] }) {
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setReady(true);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || frames.length < 2) return;

    const start = () => {
      if (timer.current) clearInterval(timer.current);
      timer.current = setInterval(() => {
        if (document.hidden) return;
        setActive((current) => (current + 1) % frames.length);
      }, 5600);
    };

    start();
    const onVisibility = () => {
      if (!document.hidden) start();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      if (timer.current) clearInterval(timer.current);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [frames.length]);

  return (
    <>
      {frames.map((frame, index) => (
        <div
          key={frame.src}
          className={cn(
            "absolute inset-0 transition-opacity duration-[1600ms] ease-out",
            ready && index === active ? "opacity-100" : "opacity-0",
            index === 0 && !ready && "opacity-100",
          )}
          aria-hidden={ready && index !== active}
        >
          <Image
            src={frame.src}
            alt={frame.alt}
            fill
            priority={index === 0}
            loading={index === 0 ? "eager" : "lazy"}
            sizes="100vw"
            className="object-cover"
          />
        </div>
      ))}
    </>
  );
}

export function HeroShowcase({
  slides,
  leftContent,
}: {
  slides: HeroShowcaseSlide[];
  leftContent: ReactNode;
}) {
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState(false);
  const [pausedUntil, setPausedUntil] = useState(0);

  useEffect(() => {
    setReady(true);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || slides.length < 2) return;

    const timer = setInterval(() => {
      if (document.hidden || Date.now() < pausedUntil) return;
      setActive((current) => (current + 1) % slides.length);
    }, 6500);

    return () => clearInterval(timer);
  }, [slides.length, pausedUntil]);

  const handleSelect = (index: number) => {
    setActive(index);
    setPausedUntil(Date.now() + 14000);
  };

  const current = slides[active] ?? slides[0];
  const totalPadded = String(slides.length).padStart(2, "0");
  const activePadded = current?.code ?? "01";

  return (
    <div className="relative flex flex-col lg:block lg:h-full">
      {/* Right-hand photo stage (stacked below content on mobile, right ~68% canvas on desktop) */}
      <div className="relative order-2 h-[300px] w-full overflow-hidden bg-navy sm:h-[360px] lg:absolute lg:inset-y-0 lg:left-[30%] lg:right-0 lg:order-none lg:h-auto">
        {slides.map((slide, index) => {
          const isVisible = ready ? index === active : index === 0;
          return (
            <div
              key={slide.id}
              className={cn(
                "absolute inset-0 transition-opacity duration-700 ease-out",
                isVisible ? "opacity-100" : "pointer-events-none opacity-0",
              )}
              aria-hidden={!isVisible}
            >
              <Image
                src={slide.src}
                alt={slide.alt}
                fill
                priority={index === 0}
                loading={index === 0 ? "eager" : "lazy"}
                sizes="(max-width: 1023px) 100vw, 72vw"
                className="object-cover object-center"
              />
            </div>
          );
        })}

        {/* Subtle daylight vignette for top-right badge contrast */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-navy/25 via-navy/5 to-transparent"
        />

        {/* Top-right split tag + counter pill */}
        <div className="absolute right-4 top-4 z-20 flex items-stretch shadow-[0_14px_34px_-12px_rgba(10,31,92,0.42)] sm:right-6 sm:top-6 lg:right-10 lg:top-8 xl:right-14">
          <div className="flex items-center bg-navy px-3.5 py-2 font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-white sm:px-4 sm:text-[10.5px]">
            {current?.tag}
          </div>
          <div className="num flex items-center bg-white px-3 py-2 font-mono text-[10px] font-semibold tracking-[0.16em] text-ink sm:px-4 sm:text-[10.5px]">
            {activePadded} — {totalPadded}
          </div>
        </div>
      </div>

      {/* Desktop diagonal editorial paper canvas backing the left column */}
      <div
        aria-hidden
        className="pointer-events-none hidden lg:block lg:absolute lg:inset-y-0 lg:left-0 lg:z-10 lg:w-[54%] xl:w-[52%]"
        style={{
          filter: "drop-shadow(12px 0 28px rgba(10, 31, 92, 0.12))",
        }}
      >
        <div
          className="h-full w-full bg-[#f8f9fb]"
          style={{
            clipPath: "polygon(0 0, 100% 0, 74% 100%, 0 100%)",
          }}
        />
      </div>

      {/* Editorial left content */}
      <div className="relative order-1 z-20 bg-[#f8f9fb] lg:h-full lg:bg-transparent">
        <div className="wrap lg:flex lg:h-full lg:items-center">
          <div className="py-10 sm:py-12 lg:w-[27rem] lg:py-0 lg:pb-10 xl:w-[32rem] 2xl:w-[34rem]">
            {leftContent}
          </div>
        </div>
      </div>

      {/* Floating framed inset photo straddling the diagonal cut on desktop */}
      <div
        className="hidden lg:block lg:absolute lg:bottom-[78px] lg:left-[32%] lg:z-30 xl:bottom-[86px] xl:left-[33%] lg:w-[215px] xl:w-[265px] aspect-[16/10] overflow-hidden border-[4px] border-white bg-white shadow-[0_24px_48px_-14px_rgba(10,31,92,0.45)]"
        aria-hidden
      >
        {slides.map((slide, index) => {
          const isVisible = ready ? index === active : index === 0;
          return (
            <div
              key={`${slide.id}-inset`}
              className={cn(
                "absolute inset-0 transition-opacity duration-500 ease-out",
                isVisible ? "opacity-100" : "opacity-0",
              )}
            >
              <Image
                src={slide.insetSrc}
                alt={slide.insetAlt}
                fill
                sizes="280px"
                className="object-cover"
              />
            </div>
          );
        })}
      </div>

      {/* Bottom architectural 4-pillar bar */}
      <div className="relative order-3 z-20 bg-white lg:absolute lg:bottom-0 lg:left-[26%] lg:right-0 lg:order-none lg:flex lg:items-stretch lg:bg-transparent lg:shadow-[0_-10px_34px_-14px_rgba(10,31,92,0.18)] xl:left-[28%]">
        {/* Mobile grid / Desktop angled white strip */}
        <div
          className="relative flex-1 bg-white lg:[clip-path:polygon(24px_0,100%_0,100%_100%,0_100%)]"
        >
          <div className="grid grid-cols-2 border-t border-line sm:grid-cols-4 lg:border-t-0 lg:pl-12 lg:pr-8 xl:pl-16 xl:pr-10">
            {slides.map((slide, index) => {
              const isActive = index === active;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => handleSelect(index)}
                  aria-pressed={isActive}
                  className={cn(
                    "group relative flex flex-col items-start border-b border-r border-line/70 px-4 py-3.5 text-left transition-colors sm:border-b-0 sm:last:border-r-0 lg:border-0 lg:px-3 lg:py-4 xl:px-4 xl:py-[18px]",
                    isActive
                      ? "bg-sky/70 lg:bg-transparent"
                      : "hover:bg-sky/40 lg:hover:bg-transparent",
                  )}
                >
                  <span
                    className={cn(
                      "num font-mono text-[11px] font-semibold tracking-[0.12em] transition-colors",
                      isActive
                        ? "text-accent"
                        : "text-accent/70 group-hover:text-accent",
                    )}
                  >
                    {slide.code}
                  </span>
                  <span
                    className={cn(
                      "mt-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.09em] transition-colors xl:text-[11px]",
                      isActive
                        ? "text-ink"
                        : "text-ink/70 group-hover:text-ink",
                    )}
                  >
                    {slide.title}
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "mt-2 block h-[2px] transition-all duration-300",
                      isActive
                        ? "w-8 bg-accent"
                        : "w-0 bg-ink/30 group-hover:w-5",
                    )}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop angled navy end cap with red hairline bevel */}
        <div
          aria-hidden
          className="relative hidden shrink-0 overflow-hidden lg:-ml-6 lg:block lg:w-[68px] xl:w-[100px]"
          style={{
            clipPath: "polygon(24px 0, 100% 0, 100% 100%, 0 100%)",
          }}
        >
          <div className="absolute inset-0 bg-accent" />
          <div
            className="absolute inset-0 left-[2px] bg-navy"
            style={{
              clipPath: "polygon(24px 0, 100% 0, 100% 100%, 0 100%)",
            }}
          />
        </div>
      </div>
    </div>
  );
}
