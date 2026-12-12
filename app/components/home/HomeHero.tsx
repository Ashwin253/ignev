"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BadgeCheck, ChevronLeft, ChevronRight, Search, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { btn, Container, cx } from "../ui/kit";
import { isInternalHref, toInternalHref } from "../../lib/links";

export type HeroBannerLite = {
  id: string;
  href?: string;
  cta?: string;
  details?: string;
  label?: string;
  imageHorizontal?: string;
  imageVertical?: string;
  videoUrl?: string;
};

const FALLBACK_BANNERS: HeroBannerLite[] = [
  { id: "f1", imageHorizontal: "/herobanner/banner-1-horizontal.webp", imageVertical: "/herobanner/banner-1-vertical.webp", href: "/catalog", cta: "Explore EVs", details: "Compare every electric car, bike, scooter & commercial EV in one place." },
  { id: "f2", imageHorizontal: "/herobanner/banner-2-horizontal.jpg", imageVertical: "/herobanner/banner-2-vertical.jpg", href: "/new-launches", cta: "See new launches", details: "Fresh launches, verified specs and on-road prices." },
  { id: "f3", imageHorizontal: "/herobanner/banner-3-horizontal.jpg", imageVertical: "/herobanner/banner-3-vertical.jpg", href: "/offers", cta: "View offers", details: "Bank, city and festival offers on electric vehicles." },
];

function renderHeroMedia(banner: HeroBannerLite, isPriority: boolean) {
  const vUrl = banner.videoUrl?.trim();
  if (vUrl) {
    const ytMatch = vUrl.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/);
    const ytId = ytMatch ? ytMatch[1] : null;
    if (ytId) {
      return (
        <div className="absolute inset-0 h-full w-full overflow-hidden pointer-events-none">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&mute=1&loop=1&playlist=${ytId}&controls=0&showinfo=0&rel=0&iv_load_policy=3&modestbranding=1&disablekb=1&playsinline=1`}
            title={banner.details || banner.label || "Hero Video"}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[150%] h-[150%] object-cover border-0"
          />
        </div>
      );
    }

    const vimeoMatch = vUrl.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/(?:[^\/]*)\/videos\/|album\/(?:\d+)\/video\/|video\/|)(\d+)/);
    const vimeoId = vimeoMatch ? vimeoMatch[1] : null;
    if (vimeoId) {
      return (
        <div className="absolute inset-0 h-full w-full overflow-hidden pointer-events-none">
          <iframe
            src={`https://player.vimeo.com/video/${vimeoId}?autoplay=1&muted=1&loop=1&background=1&autopause=0`}
            title={banner.details || banner.label || "Hero Video"}
            allow="autoplay; fullscreen; picture-in-picture"
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[150%] h-[150%] object-cover border-0"
          />
        </div>
      );
    }

    return (
      <video
        src={vUrl}
        autoPlay
        muted
        loop
        playsInline
        className="h-full w-full object-cover"
      />
    );
  }

  return (
    <picture>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={banner.imageHorizontal || banner.imageVertical}
        alt={banner.details || banner.label || "EVPLSE featured banner"}
        className="h-full w-full object-cover"
        loading={isPriority ? "eager" : "lazy"}
        fetchPriority={isPriority ? "high" : "auto"}
        decoding="async"
      />
    </picture>
  );
}

function BannerLink({ href, className, label, children }: { href: string; className?: string; label?: string; children?: React.ReactNode }) {
  return isInternalHref(href) ? (
    <Link href={toInternalHref(href)} className={className} aria-label={label}>
      {children}
    </Link>
  ) : (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className} aria-label={label}>
      {children}
    </a>
  );
}

export default function HomeHero({ banners, modelCount, loading = false }: { banners: HeroBannerLite[]; modelCount: number; loading?: boolean }) {
  const isLoadingBanners = loading && (!banners || banners.length === 0);
  const slides = (banners && banners.length ? banners : FALLBACK_BANNERS).filter(
    (b) => b.imageHorizontal || b.imageVertical || b.videoUrl
  );
  const list = isLoadingBanners
    ? [{ id: "loading-banner", imageHorizontal: "/loadingbanner.png", imageVertical: "/loadingbanner.png", details: "Discover the right EV for you." }]
    : (slides.length ? slides : FALLBACK_BANNERS);
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (paused || list.length < 2) return;
    timer.current = setInterval(() => setIdx((i) => (i + 1) % list.length), 6000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [paused, list.length]);

  // Preload the 2nd banner after the 1st has painted so slide changes feel instant
  // without competing with the first banner's priority fetch.
  useEffect(() => {
    if (list.length < 2) return;
    const second = list[1];
    const href = second?.imageHorizontal || second?.imageVertical;
    if (!href || typeof window === "undefined") return;
    const img = new window.Image();
    img.decoding = "async";
    img.loading = "lazy";
    img.src = href;
  }, [list]);

  const go = (d: number) => setIdx((i) => (i + d + list.length) % list.length);
  const cur = list.length ? list[idx % list.length] : FALLBACK_BANNERS[0];

  const router = useRouter();
  const [finderCondition, setFinderCondition] = useState<"new" | "used">("new");
  const [finderUsage, setFinderUsage] = useState<"personal" | "commercial">("personal");
  const [finderWheeler, setFinderWheeler] = useState<"2w" | "4w">("2w");
  const [finderBudget, setFinderBudget] = useState("all");
  const [finderVehicleType, setFinderVehicleType] = useState("all");

  const vehicleTypeOptions = useMemo(() => {
    if (finderWheeler === "2w") {
      return [
        { value: "all", label: "All 2-wheelers" },
        { value: "scooter", label: "Scooter" },
        { value: "bike", label: "Bike" },
      ];
    }
    return [
      { value: "all", label: "All types" },
      { value: "sedan", label: "Sedan" },
      { value: "hatchback", label: "Hatchback" },
      { value: "suv", label: "SUV" },
      { value: "luxury", label: "Luxury" },
      { value: "coupe", label: "Coupe" },
      { value: "hybrid", label: "Hybrid" },
    ];
  }, [finderWheeler]);

  const safeVehicleType = vehicleTypeOptions.some((o) => o.value === finderVehicleType) ? finderVehicleType : "all";

  const onFindRightFit = () => {
    const params = new URLSearchParams();
    if (finderUsage) params.set("usage", finderUsage);
    if (finderBudget !== "all") params.set("price", finderBudget);

    const selectedType = safeVehicleType;
    const isBodyType = ["sedan", "hatchback", "suv", "luxury", "coupe", "hybrid"].includes(selectedType);

    if (finderCondition === "used") {
      if (finderWheeler === "2w") {
        if (selectedType !== "all") params.set("type", selectedType);
      } else {
        params.set("type", "cars");
        if (isBodyType) params.set("body", selectedType);
      }
      const qs = params.toString();
      router.push(qs ? `/used?${qs}` : "/used");
      return;
    }

    if (finderWheeler === "2w") {
      params.set("type", selectedType !== "all" ? selectedType : "scooter");
    } else {
      params.set("type", "cars");
      if (isBodyType) params.set("body", selectedType);
    }

    const qs = params.toString();
    router.push(qs ? `/catalog?${qs}` : "/catalog");
  };

  const budgetOptions = [
    { value: "all", label: "Any budget" },
    { value: "max-1", label: "Under ₹1 lakh" },
    { value: "max-2", label: "Under ₹2 lakh" },
    { value: "0-5", label: "Under ₹5 lakh" },
    { value: "5-15", label: "₹5 - 15 lakh" },
    { value: "15-30", label: "₹15 - 30 lakh" },
    { value: "30+", label: "₹30 lakh +" },
  ];

  return (
    <section
      style={{ paddingTop: "calc(var(--header-h, 72px) + 1rem)" }}
      className="hero-aurora relative overflow-hidden pb-10 sm:pb-12 lg:pb-16"
    >
      <Container className="relative">
        <div className="grid gap-5 lg:grid-cols-2 lg:items-stretch">
          <div className="flex flex-col gap-4">
            <div
              className="group relative aspect-[4/3] w-full overflow-hidden rounded-[1.5rem] border border-line bg-gradient-to-br from-brand-soft to-white shadow-lift sm:aspect-[16/9] sm:rounded-[2rem] lg:aspect-auto lg:h-[42svh] lg:min-h-[350px] lg:max-h-[530px]"
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
            >
            <AnimatePresence mode="wait">
              <motion.div
                key={cur.id + idx}
                initial={{ opacity: 0, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.55 }}
                className="absolute inset-0"
              >
                {renderHeroMedia(cur, idx === 0)}
              </motion.div>
            </AnimatePresence>

            {/* whole banner is clickable */}
            {cur.href && (
              <BannerLink
                href={cur.href}
                label={cur.cta || cur.details || "Open banner"}
                className="absolute inset-0 z-[1]"
              />
            )}

            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-2/5 bg-gradient-to-t from-ink/75 via-ink/30 to-transparent" />

            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-8">
              <p className="max-w-xl text-[15px] font-semibold leading-snug text-white drop-shadow sm:text-lg">
                {cur.details || cur.label || "Discover the right EV for you."}
              </p>
              {cur.href && (
                <BannerLink href={cur.href} className={cx(btn("volt", "md", "self-start"), "pointer-events-auto")}>
                  {cur.cta || "Explore"} <ArrowRight size={16} />
                </BannerLink>
              )}
            </div>

            {list.length > 1 && (
              <>
                <button
                  onClick={() => go(-1)}
                  aria-label="Previous banner"
                  className="absolute left-3 top-1/2 z-[4] grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink opacity-0 shadow-card transition group-hover:opacity-100 focus-visible:opacity-100 max-sm:opacity-100"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  onClick={() => go(1)}
                  aria-label="Next banner"
                  className="absolute right-3 top-1/2 z-[4] grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink opacity-0 shadow-card transition group-hover:opacity-100 focus-visible:opacity-100 max-sm:opacity-100"
                >
                  <ChevronRight size={20} />
                </button>
                <div className="absolute right-5 top-5 z-[4] flex gap-1.5">
                  {list.map((b, i) => (
                    <button
                      key={b.id + i}
                      onClick={() => setIdx(i)}
                      aria-label={`Show banner ${i + 1}`}
                      className={cx("h-1.5 rounded-full transition-all", i === idx % list.length ? "w-7 bg-white" : "w-3 bg-white/55 hover:bg-white/80")}
                    />
                  ))}
                </div>
              </>
            )}
            </div>

            <div className="flex flex-1 flex-col justify-center">
              <motion.h1
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05, duration: 0.5 }}
                className="hidden text-3xl font-extrabold leading-[1.1] text-ink sm:block sm:text-4xl lg:text-[2.25rem] xl:text-[2.75rem]"
              >
                India&apos;s <span className="text-gradient">largest</span> electric mobility platform.
              </motion.h1>
              <div className="mt-4 hidden flex-wrap items-center gap-x-6 gap-y-2 text-sm font-semibold text-ink-soft sm:flex">
                <span className="inline-flex items-center gap-2"><BadgeCheck size={18} className="text-brand" /> {modelCount > 0 ? `${modelCount}+ verified models` : "Verified information"}</span>
                <span className="inline-flex items-center gap-2"><ShieldCheck size={18} className="text-brand" /> No paid rankings</span>
              </div>
            </div>
          </div>

          <div className="min-w-0">
            <div className="flex h-full flex-col rounded-[1.5rem] border border-line bg-white/95 p-5 shadow-lift backdrop-blur sm:rounded-[2rem] sm:p-6">
            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-brand">
                  <SlidersHorizontal size={14} />
                  Quick finder
                </p>
                <Link href="/catalog" className={cx(btn("soft", "sm", "shrink-0"))}>
                  View all <ArrowRight size={14} />
                </Link>
              </div>
              <h2 className="mt-2 text-xl font-extrabold leading-tight text-ink sm:text-2xl">Find your right fit</h2>
              <p className="mt-1.5 text-sm text-ink-soft">Pick your need and jump to matching EVs.</p>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:flex-1 lg:content-center">
              <div className="min-w-0">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-ink-mute">Condition</p>
                <div role="group" aria-label="Condition" className="grid grid-cols-2 gap-1.5">
                  {(["new", "used"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={finderCondition === v}
                      onClick={() => setFinderCondition(v)}
                      className={cx(
                        "h-10 rounded-lg border px-2 text-sm font-bold transition",
                        finderCondition === v ? "border-brand bg-brand text-white shadow-sm" : "border-line-strong bg-white text-ink-soft hover:border-brand hover:text-brand"
                      )}
                    >
                      {v === "new" ? "New" : "Used"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="min-w-0">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-ink-mute">Usage</p>
                <div role="group" aria-label="Usage" className="grid grid-cols-2 gap-1.5">
                  {(["personal", "commercial"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={finderUsage === v}
                      onClick={() => setFinderUsage(v)}
                      className={cx(
                        "h-10 rounded-lg border px-2 text-sm font-bold transition",
                        finderUsage === v ? "border-ink bg-ink text-white shadow-sm" : "border-line-strong bg-white text-ink-soft hover:border-ink hover:text-ink"
                      )}
                    >
                      {v === "personal" ? "Personal" : "Commercial"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="min-w-0">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-ink-mute">Wheeler</p>
                <div role="group" aria-label="Wheeler" className="grid grid-cols-2 gap-1.5">
                  {(["2w", "4w"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={finderWheeler === v}
                      onClick={() => {
                        setFinderWheeler(v);
                        setFinderVehicleType("all");
                      }}
                      className={cx(
                        "h-10 rounded-lg border px-2 text-sm font-bold transition",
                        finderWheeler === v ? "border-brand/40 bg-brand-soft text-brand-deep" : "border-line-strong bg-white text-ink-soft hover:border-brand hover:text-brand"
                      )}
                    >
                      {v === "2w" ? "2 Wheeler" : "4 Wheeler"}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block min-w-0">
                <span className="mb-2 block text-xs font-bold uppercase tracking-[0.14em] text-ink-mute">Budget</span>
                <select
                  value={finderBudget}
                  onChange={(e) => setFinderBudget(e.target.value)}
                  className='h-11 w-full cursor-pointer appearance-none rounded-xl border border-line-strong bg-white bg-[length:16px] bg-[right_0.9rem_center] bg-no-repeat pl-4 pr-10 text-sm font-semibold text-ink outline-none transition hover:border-brand focus:border-brand bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%2346574d%27 stroke-width=%272.5%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E")]'
                >
                  {budgetOptions.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </label>

              <label className="block min-w-0 sm:col-span-2">
                <span className="mb-2 block text-xs font-bold uppercase tracking-[0.14em] text-ink-mute">Vehicle type</span>
                <select
                  value={safeVehicleType}
                  onChange={(e) => setFinderVehicleType(e.target.value)}
                  className='h-11 w-full cursor-pointer appearance-none rounded-xl border border-line-strong bg-white bg-[length:16px] bg-[right_0.9rem_center] bg-no-repeat pl-4 pr-10 text-sm font-semibold text-ink outline-none transition hover:border-brand focus:border-brand bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%2346574d%27 stroke-width=%272.5%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E")]'
                >
                  {vehicleTypeOptions.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </label>

              <div className="flex items-end sm:col-span-2">
                <button
                  type="button"
                  onClick={onFindRightFit}
                  className={cx(btn("primary", "md", "w-full justify-center sm:mt-6"))}
                >
                  <Search size={16} />
                  Find my EV
                </button>
              </div>
            </div>
            </div>
          </div>
        </div>

      </Container>
    </section>
  );
}
