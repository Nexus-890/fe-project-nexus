import { safeReturnTo } from "./oidc";

const roleNames = ["BUYER", "SELLER", "ADMIN", "SUPPORT_STAFF"] as const;
export type BackofficeRole = typeof roleNames[number];
export const backofficeMenuGroups = ["Selling", "Orders & delivery", "Payments & payouts", "Catalog & stock", "Marketing", "Users & trust", "System"] as const;
export type BackofficeMenuGroup = typeof backofficeMenuGroups[number];
export type BackofficeMenuItem = { label: string; href: string; group: BackofficeMenuGroup; placeholder?: boolean };

/** UI access uses the flat roles claim. The API remains responsible for JWT validation and authorization. */
export function readBackofficeRoles(accessToken: string | null): BackofficeRole[] {
  if (!accessToken) return [];
  try {
    const parts = accessToken.split(".");
    if (parts.length !== 3) return [];
    const claims: unknown = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (typeof claims !== "object" || claims === null || !("roles" in claims) || !Array.isArray(claims.roles)) return [];
    const roles: unknown[] = claims.roles;
    return roleNames.filter((role) => roles.includes(role));
  } catch { return []; }
}

export function readBackofficeSubject(accessToken: string | null): string | null {
  if (!accessToken) return null;
  try {
    const parts = accessToken.split(".");
    const claims: unknown = parts.length === 3 ? JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"))) : null;
    return typeof claims === "object" && claims !== null && "sub" in claims && typeof claims.sub === "string" ? claims.sub : null;
  } catch { return null; }
}

export const hasBackofficeAccess = (roles: readonly BackofficeRole[]) =>
  roles.some((role) => role === "SELLER" || role === "ADMIN" || role === "SUPPORT_STAFF");

/** The shared auction URLs show management reads to staff, including mixed-role accounts. */
export function resolveAuctionWorkspace(roles: readonly BackofficeRole[], view?: string | null): "manage" | "seller" | null {
  if (view === "seller" && roles.includes("SELLER")) return "seller";
  if (roles.includes("ADMIN") || roles.includes("SUPPORT_STAFF")) return "manage";
  return roles.includes("SELLER") ? "seller" : null;
}

export function resolvePromotionWorkspace(roles: readonly BackofficeRole[], view?: string | null): "admin" | "seller" | null {
  if (view === "seller" && roles.includes("SELLER")) return "seller";
  if (roles.includes("ADMIN")) return "admin";
  return roles.includes("SELLER") ? "seller" : null;
}

/** Mixed-role sellers retain their own workflow after navigating through the shared URLs. */
export function sellerAuctionHref(roles: readonly BackofficeRole[], reference?: string): string {
  const path = `/backoffice/auctions${reference ? `/${encodeURIComponent(reference)}` : ""}`;
  return roles.includes("SELLER") && (roles.includes("ADMIN") || roles.includes("SUPPORT_STAFF")) ? `${path}?view=seller` : path;
}

export function backofficeMenu(roles: readonly BackofficeRole[]): BackofficeMenuItem[] {
  const admin = roles.includes("ADMIN");
  const staff = admin || roles.includes("SUPPORT_STAFF");
  const seller = roles.includes("SELLER");
  const items: BackofficeMenuItem[] = [];
  const add = (group: BackofficeMenuGroup, ...entries: [string, string][]) =>
    entries.forEach(([label, href]) => items.push({ label, href, group }));
  if (seller) {
    add("Selling", ["Products", "/backoffice/products"]);
    if (resolveAuctionWorkspace(roles) === "seller") add("Selling", ["Auctions", "/backoffice/auctions"]);
    add("Selling", ["Sales", "/backoffice/sales"], ["Warehouse", "/backoffice/warehouse"], ["Bank accounts", "/backoffice/bank-accounts"]);
    if (!admin) add("Selling", ["Payout history", "/backoffice/payouts"]);
  }
  if (staff) add("Orders & delivery", ["Orders", "/backoffice/orders"], ["Shipments", "/backoffice/shipments"], ["Refunds", "/backoffice/refunds"], ["Auctions", "/backoffice/auctions"]);
  if (admin) add("Payments & payouts", ["Payouts", "/backoffice/payouts"]);
  if (staff) add("Payments & payouts", ["Payments", "/backoffice/payments"], ["Manual payouts", "/backoffice/manual-payouts"]);
  if (admin) add("Catalog & stock", ["Categories", "/backoffice/categories"], ["Warehouses", "/backoffice/warehouses"], ["Stock", "/backoffice/stock"]);
  if (admin) add("Marketing", ["Promotions", "/backoffice/promotions"]);
  if (admin || seller) add(admin ? "Marketing" : "Selling", ["Vouchers", "/backoffice/vouchers"]);
  if (staff) add("Users & trust", ["Users", "/backoffice/users"]);
  if (admin) add("Users & trust", ["Seller Applications", "/backoffice/seller-applications"]);
  if (staff) add("Users & trust", ["Reputation", "/backoffice/reputations"], ["Rating disputes", "/backoffice/rating-disputes"]);
  if (staff) add("System", ["Event Logs", "/backoffice/event-logs"]);
  if (admin) add("System", ["Audit Logs", "/backoffice/audit-logs"]);
  if (staff) add("System", ["Notification deliveries", "/backoffice/notification-deliveries"], ["System Health", "/backoffice/health"]);
  if (admin) add("System", ["Configuration", "/backoffice/configuration"]);
  return backofficeMenuGroups.flatMap((group) => items.filter((item) => item.group === group));
}

export function groupBackofficeMenu(items: readonly BackofficeMenuItem[]): { group: BackofficeMenuGroup; items: BackofficeMenuItem[] }[] {
  return backofficeMenuGroups.map((group) => ({ group, items: items.filter((item) => item.group === group) })).filter((section) => section.items.length > 0);
}

const nestedSections = ["/backoffice/products", "/backoffice/auctions", "/backoffice/users"];

export function canAccessBackofficePath(path: string, roles: readonly BackofficeRole[]): boolean {
  let pathname: string;
  try { pathname = decodeURIComponent(new URL(path, "https://nexus.invalid").pathname).replace(/\/+$/, "") || "/"; }
  catch { return false; }
  if (pathname === "/backoffice" || pathname === "/backoffice/forbidden") return hasBackofficeAccess(roles);
  if (pathname === "/backoffice/admin-payouts") return roles.includes("ADMIN");
  if (pathname === "/backoffice/event-log") return roles.includes("ADMIN") || roles.includes("SUPPORT_STAFF");
  // Management reads do not grant seller creation. The static new route mounts the seller form.
  if (pathname === "/backoffice/auctions/new") return roles.includes("SELLER");
  return backofficeMenu(roles).some((item) => pathname === item.href || nestedSections.includes(item.href) && pathname.startsWith(`${item.href}/`));
}

export function resolveRoleLanding(returnTo: string | null | undefined, roles: readonly BackofficeRole[]): string {
  const home = hasBackofficeAccess(roles) ? "/backoffice" : "/";
  if (!returnTo) return home;
  const destination = safeReturnTo(returnTo);
  const pathname = new URL(destination, "https://nexus.invalid").pathname;
  if (/^\/backoffice(?:\/|$)/i.test(decodeURIComponent(pathname))) return canAccessBackofficePath(destination, roles) ? destination : home;
  if (/^\/seller(?:\/|$)/i.test(pathname)) return home;
  if (/^\/(?:cart|checkout|orders|order)(?:\/|$)/i.test(pathname) && !roles.includes("BUYER")) return home;
  return destination;
}
