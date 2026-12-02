"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "../components/card";
import { useAuth } from "../hooks/useAuth";
import BackofficeDashboard from "./BackofficeDashboard";
import { backofficeMenu, groupBackofficeMenu, readBackofficeRoles } from "./backofficeAccess";

const workspaceDescriptions: Record<string, string> = {
  Products: "Create and publish your products, SKUs and images.",
  Auctions: "Review auctions and their bid history; administrators can edit or cancel them.",
  Sales: "Review your customer orders and mark paid orders packed for the carrier.",
  Warehouse: "See the warehouse where stock for your SKUs is received and reserved for orders.",
  "Bank accounts": "Update your shop details and masked receiving bank accounts.",
  "Payout history": "Track automatic payouts, amount breakdowns and transfer history.",
  Orders: "Search every marketplace order and follow its payment, refund and delivery.",
  Shipments: "Dispatch paid orders and update shipment status with an audit reason.",
  Refunds: "Record refund requests, attach the transfer receipt and confirm completed refunds.",
  Payouts: "Track automatic payouts, amount breakdowns and transfer history.",
  Payments: "Review incoming transfers and payments that need reconciliation.",
  "Manual payouts": "Pay sellers by bank transfer QR and reconcile each transfer.",
  Categories: "Create and edit the categories that organize the catalogue.",
  Warehouses: "Manage seller warehouses and their availability.",
  Stock: "Add stock to a product SKU as an administrator.",
  Promotions: "Plan campaigns, review shop registrations and manage event participation.",
  Users: "Search accounts, update profiles and manage account access.",
  "Seller Applications": "Review applications and record approval or rejection feedback.",
  Reputation: "Review user transactions and action restrictions.",
  "Rating disputes": "Review disputed ratings and the decisions made on them.",
  "Event Logs": "Filter captured events and inspect their complete payloads.",
  "Audit Logs": "Review the immutable record of critical actions.",
  "Notification deliveries": "Inspect notification delivery status, retry schedules and each attempt.",
  "System Health": "Monitor each service and message broker every 10 seconds.",
  Configuration: "Manage platform settings and feature flags.",
};

const workspaceDescription = (label: string, admin: boolean) =>
  label === "Vouchers" ? (admin ? "Manage platform and event vouchers, their funding and usage." : "Create shop vouchers and join approved event vouchers.") : workspaceDescriptions[label] ?? "";

function BackofficeHomePage() {
  const auth = useAuth();
  const roles = readBackofficeRoles(auth.accessToken);
  const groups = groupBackofficeMenu(backofficeMenu(roles));
  return <section aria-labelledby="backoffice-title"><h1 id="backoffice-title" className="text-heading-32">Back office</h1><p className="mt-3 text-sm text-muted-foreground">Recent figures for your account, then every workspace you can open.</p><div className="mt-8"><BackofficeDashboard roles={roles} /></div><h2 className="mt-12 text-lg font-semibold">Workspaces</h2><p className="mt-1 text-sm text-muted-foreground">Choose a workspace available to your account.</p>{groups.map((section, index) => <section key={section.group} className="mt-8" aria-labelledby={`workspace-group-${index}`}><h3 id={`workspace-group-${index}`} className="text-sm font-medium text-muted-foreground">{section.group}</h3><div className="mt-3 grid auto-rows-fr gap-4 sm:grid-cols-2 xl:grid-cols-3">{section.items.map((item) => <Card key={item.href} className="h-full"><CardHeader><CardTitle>{item.label}</CardTitle></CardHeader><CardContent className="mt-auto"><p className="mb-4 text-sm leading-6 text-muted-foreground">{item.placeholder ? "This workspace is reserved for a future feature." : workspaceDescription(item.label, roles.includes("ADMIN"))}</p><Link href={item.href} className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">Open {item.label}</Link></CardContent></Card>)}</div></section>)}</section>;
}

export default BackofficeHomePage;
