"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import Logo from "../components/Logo";
import { Button } from "../components/button";
import UserAvatar from "../components/UserAvatar";
import { Card, CardContent } from "../components/card";
import { useAuth } from "../hooks/useAuth";
import { backofficeMenu, canAccessBackofficePath, groupBackofficeMenu, readBackofficeRoles } from "./backofficeAccess";

const linkClass = (active: boolean) => `flex min-h-9 items-center rounded-sm border-l-2 px-3 text-sm ${active ? "border-primary bg-muted font-medium text-primary" : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground"}`;

function BackofficeLayout({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const returnTo = `${pathname}${params.size ? `?${params.toString()}` : ""}`;
  const roles = readBackofficeRoles(auth.accessToken);
  const items = backofficeMenu(roles);
  const groups = groupBackofficeMenu(items);
  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const staffPortal = roles.includes("ADMIN") || roles.includes("SUPPORT_STAFF");
  const workspaceName = staffPortal ? roles.includes("ADMIN") ? "Admin" : "Support Staff" : "Seller Portal";
  const [signOutError, setSignOutError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (auth.status === "anonymous") router.replace(`/sign-in?returnTo=${encodeURIComponent(returnTo + window.location.hash)}`);
  }, [auth.status, returnTo, router]);

  if (auth.status === "restoring" || auth.status === "authenticating" || auth.status === "anonymous") return <main className="mx-auto max-w-4xl px-4 py-12"><p role="status">{auth.status === "anonymous" ? "Opening sign in…" : "Loading your account…"}</p></main>;
  if (auth.status === "error") return <main className="mx-auto max-w-4xl px-4 py-12"><p role="alert">{auth.error?.detail || "Unable to load your account."}</p><Button variant="outline" className="mt-4 min-h-11" onClick={() => void auth.retryProfile()}>Retry account</Button></main>;
  if (!canAccessBackofficePath(pathname, roles)) return <main className="mx-auto max-w-3xl px-4 py-12"><Logo /><Card className="mt-8"><CardContent className="space-y-4 pt-6"><p className="font-mono text-sm text-muted-foreground">403</p><h1 className="text-heading-32">Access denied</h1><p className="text-sm text-muted-foreground">Your account role does not have access to this back-office page.</p><Link href={items.length ? "/backoffice" : "/"} className="inline-flex min-h-11 items-center text-primary underline">{items.length ? "Back to back office" : "Return to shop"}</Link></CardContent></Card></main>;

  return <div key={auth.sessionId} className={`min-h-screen bg-background text-foreground ${staffPortal ? "[&_button]:rounded-sm" : ""}`}>
      <header className="border-b border-border"><div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6"><div className="flex flex-wrap items-center gap-4"><Logo /><span className="border-l border-border pl-4 text-sm font-medium">{workspaceName}</span></div><div className="flex flex-wrap items-center gap-4 text-sm">{auth.user && <span className="flex max-w-64 items-center gap-2 break-words"><UserAvatar fullName={auth.user.fullName} avatarUrl={auth.user.avatarUrl} className="size-8" fallbackClassName="text-xs" /><span className="min-w-0">{auth.user.fullName}</span></span>}<Link href="/" className="inline-flex min-h-11 items-center text-primary hover:underline">View shop</Link><Button variant="outline" className="min-h-11" onClick={() => { setSignOutError(false); void auth.signOut().then((result) => setSignOutError(!result.ok)); }}>Sign out</Button></div></div></header>
      {signOutError && <p role="alert" className="px-4 py-3 text-sm text-danger">Sign-out could not be completed. Please retry from your account.</p>}
      <div className="mx-auto grid max-w-[1440px] min-w-0 gap-6 px-4 pb-8 pt-6 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="min-w-0 lg:sticky lg:top-4 lg:self-start">
          <button type="button" aria-expanded={menuOpen} aria-controls="backoffice-menu" onClick={() => setMenuOpen((open) => !open)} className="flex min-h-11 w-full items-center justify-between rounded-sm border border-border px-3 text-sm lg:hidden">Menu<span className="text-xs text-muted-foreground">{items.find((item) => isCurrent(item.href))?.label ?? "Overview"}</span></button>
          <nav id="backoffice-menu" aria-label="Back-office navigation" onClick={() => setMenuOpen(false)} className={`${menuOpen ? "block" : "hidden"} mt-2 space-y-5 rounded-sm border border-border bg-card p-3 lg:mt-0 lg:block lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto`}>
            <Link href="/backoffice" aria-current={pathname === "/backoffice" ? "page" : undefined} className={linkClass(pathname === "/backoffice")}>Overview</Link>
            {groups.map((section) => <div key={section.group}><p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{section.group}</p><ul>{section.items.map((item) => <li key={item.href}><Link href={item.href} aria-current={isCurrent(item.href) ? "page" : undefined} className={linkClass(isCurrent(item.href))}>{item.label}</Link></li>)}</ul></div>)}
          </nav>
        </aside>
        <main className="min-w-0 space-y-6">{children}</main>
      </div>
    </div>;
}

export default BackofficeLayout;
