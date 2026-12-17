"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { BriefcaseBusiness, Clock3, LayoutDashboard, LockKeyhole, Settings2 } from "lucide-react";

const navigation = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/history", label: "Application history", icon: Clock3 },
  { href: "/settings", label: "Settings", icon: Settings2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/">
          <span className="brand-mark"><BriefcaseBusiness size={19} /></span>
          <span><span className="brand-name">Job Assistant</span><span className="brand-caption">LOCAL WORKSPACE</span></span>
        </Link>
        <div className="nav-label">Workspace</div>
        <nav className="nav-list" aria-label="Main navigation">
          {navigation.map(({ href, label, icon: Icon }) => <Suspense key={href} fallback={<span className="nav-link" aria-hidden="true" />}><NavItem href={href} label={label} icon={<Icon />} /></Suspense>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-note"><LockKeyhole size={15} /><span>Posts, templates and Gmail tokens stay on this PC.</span></div>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar"><span className="local-chip"><span className="local-dot" />Local only</span></header>
        <main className="main-content"><Suspense fallback={<div className="loading">Loading workspace…</div>}>{children}</Suspense></main>
      </div>
    </div>
  );
}

function NavItem({ href, label, icon }: { href: string; label: string; icon: React.ReactNode }) {
  const pathname = usePathname();
  const isActive = href === "/" ? pathname === href : pathname.startsWith(href);
  return <Link className={`nav-link${isActive ? " active" : ""}`} href={href}>{icon}<span>{label}</span></Link>;
}