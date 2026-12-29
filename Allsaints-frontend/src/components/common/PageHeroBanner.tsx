import Link from "next/link";
import Image from "next/image";
import React from "react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface PageHeroBannerProps {
  title: string;
  breadcrumbs: BreadcrumbItem[];
  breadcrumbExtra?: React.ReactNode;
}

export default function PageHeroBanner({
  title,
  breadcrumbs,
  breadcrumbExtra,
}: PageHeroBannerProps) {
  return (
    <section className="relative w-full overflow-hidden bg-white border-b border-[#D8EAF8] shadow-xs">
      {/* 1. Subtle School Building Image on the Right */}
      <div className="absolute right-0 top-0 bottom-0 w-[55%] md:w-[48%] lg:w-[42%] pointer-events-none select-none z-0">
        <div className="relative w-full h-full">
          <Image
            src="/images/infrastructure/infra-main.jpg"
            alt="All Saints Public School Campus Building"
            fill
            priority
            className="object-cover object-right-top opacity-35"
            sizes="(max-width: 768px) 55vw, 42vw"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-white via-white/50 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-white/40" />
        </div>
      </div>

      {/* 2. Soft Blue Wave Flowing Horizontally Across Background */}
      <div className="absolute inset-0 pointer-events-none select-none z-0 overflow-hidden">
        <svg
          className="absolute left-0 bottom-0 h-full w-[70%] sm:w-[60%] md:w-[50%] min-w-[320px] opacity-40"
          viewBox="0 0 600 240"
          fill="none"
          preserveAspectRatio="none"
        >
          <path
            d="M-20,240 C80,220 140,160 220,140 C310,118 390,165 480,130 C530,110 570,70 600,30 L600,240 Z"
            fill="url(#pageHeroWave1)"
          />
          <path
            d="M-20,240 C60,240 120,195 190,175 C270,152 350,190 430,160 C500,135 550,95 600,60 L600,240 Z"
            fill="url(#pageHeroWave2)"
            opacity="0.6"
          />
          <defs>
            <linearGradient id="pageHeroWave1" x1="0%" y1="40%" x2="100%" y2="60%">
              <stop offset="0%" stopColor="#0879C9" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#EAF5FF" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="pageHeroWave2" x1="0%" y1="30%" x2="100%" y2="70%">
              <stop offset="0%" stopColor="#0756A5" stopOpacity="0.35" />
              <stop offset="60%" stopColor="#0879C9" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* 3. Header Foreground Content */}
      <div className="container-custom relative z-10 pt-6 sm:pt-8 pb-10 sm:pb-12 md:pb-14">
        <nav className="mb-6 sm:mb-8 text-xs sm:text-[13px] font-sans font-medium text-slate-500 flex flex-wrap items-center gap-2">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={`${crumb.label}-${idx}`}>
                {idx > 0 && <span className="text-slate-400">&rsaquo;</span>}
                {isLast ? (
                  <span className="text-[#0879C9] font-bold">{crumb.label}</span>
                ) : crumb.href ? (
                  <Link href={crumb.href} className="hover:text-[#0879C9] transition-colors">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-slate-500">{crumb.label}</span>
                )}
              </React.Fragment>
            );
          })}
          {breadcrumbExtra}
        </nav>

        {/* Centered Rounded Blue Gradient Banner with Horizontal Decorative Lines */}
        <div className="flex items-center justify-center gap-3 sm:gap-4 md:gap-6 my-2 sm:my-4">
          <div
            className="hidden sm:block flex-1 h-[2.5px] max-w-[80px] sm:max-w-[120px] md:max-w-[180px] lg:max-w-[240px] bg-gradient-to-r from-transparent via-[#0879C9]/60 to-[#0879C9] rounded-l-full"
            aria-hidden="true"
          />

          <div className="rounded-full bg-gradient-to-r from-[#0879C9] via-[#0756A5] to-[#0756A5] px-8 sm:px-12 md:px-16 lg:px-20 py-3 sm:py-3.5 md:py-4 shadow-lg shadow-[#0756A5]/25 border border-white/20 flex-shrink-0 transition-transform hover:scale-[1.01]">
            <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-[32px] font-sans font-black uppercase tracking-wider text-white drop-shadow-sm select-none text-center">
              {title}
            </h1>
          </div>

          <div
            className="hidden sm:block flex-1 h-[2.5px] max-w-[80px] sm:max-w-[120px] md:max-w-[180px] lg:max-w-[240px] bg-gradient-to-r from-[#0879C9] via-[#0879C9]/60 to-transparent rounded-r-full"
            aria-hidden="true"
          />
        </div>
      </div>
    </section>
  );
}
