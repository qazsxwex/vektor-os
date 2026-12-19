"use client";

import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Building2,
  Layers,
  LayoutGrid,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  code: string;
  icon: typeof LayoutGrid;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Overview",
    shortLabel: "Overview",
    code: "01",
    icon: LayoutGrid,
  },
  {
    href: "/workspace",
    label: "Workspace",
    shortLabel: "Workspace",
    code: "02",
    icon: Layers,
  },
  {
    href: "/clients",
    label: "Clients",
    shortLabel: "Clients",
    code: "03",
    icon: Building2,
  },
];

function VektorLogoMark() {
  return (
    <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.14] bg-[#111114] shadow-inner">
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="text-[#F4F4F5]"
      >
        <path
          d="M4 5.5L12 19.5L20 5.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="square"
        />
        <path
          d="M9.5 5.5L12 10L14.5 5.5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeOpacity="0.55"
          strokeLinecap="square"
        />
      </svg>
    </div>
  );
}

function DesktopNavList({ activePathname }: { activePathname: string | null }) {
  const isRouteActive = (href: string) => {
    if (!activePathname) return false;
    if (href === "/") return activePathname === "/";
    return activePathname === href || activePathname.startsWith(`${href}/`);
  };

  return (
    <>
      {NAV_ITEMS.map((item) => {
        const active = isRouteActive(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`relative flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition-colors ${
              active
                ? "text-[#F4F4F5]"
                : "text-[#8E8E93] hover:bg-white/[0.03] hover:text-zinc-200"
            }`}
          >
            {active && (
              <motion.span
                layoutId="desktop-nav-active"
                transition={{
                  type: "spring",
                  stiffness: 420,
                  damping: 34,
                }}
                className="absolute inset-0 rounded-xl border border-white/[0.12] bg-[#111114]"
              />
            )}
            <span className="relative z-10 flex items-center gap-2.5">
              <Icon
                className={`h-4 w-4 ${
                  active ? "text-[#F4F4F5]" : "text-[#8E8E93]"
                }`}
              />
              <span>{item.label}</span>
            </span>
            <span
              className={`relative z-10 font-mono text-[10px] ${
                active ? "text-zinc-300" : "text-zinc-600"
              }`}
            >
              {item.code}
            </span>
          </Link>
        );
      })}
    </>
  );
}

function DesktopNavActive() {
  const pathname = usePathname();
  return <DesktopNavList activePathname={pathname} />;
}

function MobileNavList({ activePathname }: { activePathname: string | null }) {
  const isRouteActive = (href: string) => {
    if (!activePathname) return false;
    if (href === "/") return activePathname === "/";
    return activePathname === href || activePathname.startsWith(`${href}/`);
  };

  return (
    <div className="mx-auto grid h-16 max-w-md grid-cols-3 items-center gap-1">
      {NAV_ITEMS.map((item) => {
        const active = isRouteActive(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`relative flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium transition-colors ${
              active ? "text-[#F4F4F5]" : "text-[#8E8E93]"
            }`}
          >
            {active && (
              <motion.span
                layoutId="mobile-nav-active"
                transition={{
                  type: "spring",
                  stiffness: 420,
                  damping: 34,
                }}
                className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-[#F4F4F5]"
              />
            )}
            <Icon className="h-4 w-4" />
            <span className="truncate">{item.shortLabel}</span>
          </Link>
        );
      })}
    </div>
  );
}

function MobileNavActive() {
  const pathname = usePathname();
  return <MobileNavList activePathname={pathname} />;
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen bg-[#050505] text-[#F4F4F5]">
      {/* Subtle atmospheric dot-matrix grid masked at top */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-72 bg-obsidian-grid [mask-image:linear-gradient(to_bottom,rgba(0,0,0,0.85),transparent)]"
      />

      {/* Desktop Fixed Slim Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[236px] flex-col border-r border-white/[0.08] bg-[#070709]/95 backdrop-blur-xl md:flex">
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-5">
          <Link href="/" className="flex items-center gap-3 group">
            <VektorLogoMark />
            <div className="flex flex-col">
              <span className="text-sm font-semibold tracking-[-0.03em] text-[#F4F4F5]">
                VEKTOR OS
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8E8E93]">
                OPS · WORKSPACE
              </span>
            </div>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-zinc-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.8)]" />
            v1.0
          </span>
        </div>

        {/* Quick Action CTA */}
        <div className="px-4 pt-4 pb-2">
          <Link
            href="/workspace?new=1"
            className="flex w-full items-center justify-between rounded-xl bg-[#F4F4F5] px-3.5 py-2.5 text-xs font-semibold text-[#050505] transition-all hover:bg-white active:scale-[0.99]"
          >
            <span className="inline-flex items-center gap-2">
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              New Work Item
            </span>
            <span className="rounded bg-black/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-black/75">
              VK+
            </span>
          </Link>
        </div>

        {/* Primary Navigation */}
        <nav
          aria-label="Primary navigation"
          className="flex-1 space-y-1 px-3 py-3"
        >
          <p className="px-2.5 pb-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
            Control Plane
          </p>
          <Suspense fallback={<DesktopNavList activePathname={null} />}>
            <DesktopNavActive />
          </Suspense>
        </nav>

        {/* Bottom Nothing-OS Inspired Telemetry Widget */}
        <div className="border-t border-white/[0.08] p-4">
          <div className="rounded-xl border border-white/[0.08] bg-[#0C0C0E] p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]">
                SYNC ENGINE
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                POSTGRES
              </span>
            </div>
            {/* Dot-matrix signal strip */}
            <div
              aria-hidden="true"
              className="mt-2.5 grid grid-cols-12 gap-1"
            >
              {Array.from({ length: 12 }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full ${
                    idx < 9 ? "bg-white/75" : "bg-white/15"
                  }`}
                />
              ))}
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#8E8E93]">
              <span>Public RLS Demo</span>
              <Link
                href="/clients"
                className="inline-flex items-center gap-0.5 font-mono text-[10px] text-zinc-300 hover:text-white"
              >
                Directory
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Sticky Top Header (<768px, verified down to 375px) */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-white/[0.08] bg-[#050505]/90 px-4 backdrop-blur-xl md:hidden">
        <Link href="/" className="flex items-center gap-2.5">
          <VektorLogoMark />
          <div className="flex flex-col">
            <span className="text-xs font-semibold tracking-[-0.03em] text-[#F4F4F5]">
              VEKTOR OS
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8E8E93]">
              OPS CONTROL
            </span>
          </div>
        </Link>
        <Link
          href="/workspace?new=1"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4F4F5] px-2.5 py-1.5 text-xs font-semibold text-[#050505] active:scale-95"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
          <span>New</span>
        </Link>
      </header>

      {/* Main Content Area */}
      <div className="relative z-10 md:pl-[236px]">
        <main className="mx-auto w-full max-w-[1380px] px-4 pt-5 pb-24 sm:px-6 md:py-8 lg:px-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (<768px, verified at 375px width) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#08080A]/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        <Suspense fallback={<MobileNavList activePathname={null} />}>
          <MobileNavActive />
        </Suspense>
      </nav>
    </div>
  );
}
