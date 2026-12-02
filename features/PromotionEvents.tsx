"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AdminEmptyState, AdminError, AdminPageHeader, AdminPagination } from "../components/AdminPrimitives";
import { PromotionField, PromotionPanel, PromotionSection, PromotionSelect, formDate, formText, localDateTime } from "../components/PromotionFields";
import { sellerButton, sellerPrimary } from "../components/SellerUi";
import { queryKeys } from "../configs/queryKeys";
import { useApiQuery } from "../hooks/useApi";
import { useAuth } from "../hooks/useAuth";
import { getAdminUser } from "../service/adminUserService";
import { changeEventStatus, getEventRegistrations, getPromotionEvents, registerForEvent, reviewEventRegistration, savePromotionEvent, withdrawFromEvent } from "../service/promotionService";
import type { EventWrite, PromotionEvent } from "../types/promotionType";
import { useAdminAction } from "./useAdminAction";
import { useConfirm } from "../components/ConfirmDialog";

function EventForm({ event, close }: { event?: PromotionEvent; close: () => void }) {
  const auth = useAuth();
  const [validation, setValidation] = useState("");
  const save = useAdminAction((input: EventWrite, options) => savePromotionEvent(event?.id, input, options), [queryKeys.promotions.root(auth.sessionId)], close);
  return <PromotionPanel title={event ? "Edit event" : "New event"}><form className="space-y-5" onSubmit={(e) => {
    e.preventDefault(); const data = new FormData(e.currentTarget);
    const input: EventWrite = { name: formText(data, "name"), description: formText(data, "description"), bannerUrl: formText(data, "bannerUrl"),
      registrationStartAt: formDate(data, "registrationStartAt"), registrationEndAt: formDate(data, "registrationEndAt"), startAt: formDate(data, "startAt"), endAt: formDate(data, "endAt") };
    if (!(input.registrationStartAt < input.registrationEndAt && input.registrationEndAt <= input.startAt && input.startAt < input.endAt)) { setValidation("Registration must end before the event starts, and the event must end after it starts."); return; }
    setValidation(""); save.run(input);
  }}><fieldset disabled={save.isPending} className="space-y-6">
    <PromotionSection title="Basic information">
      <PromotionField name="name" label="Event name" value={event?.name} required />
      <PromotionField name="bannerUrl" label="Banner URL" type="url" value={event?.bannerUrl} />
      <PromotionField name="description" label="Description" className="sm:col-span-2" value={event?.description} />
    </PromotionSection>
    <PromotionSection title="Schedule" hint="Times use your local timezone. Registration must close before the event starts. Events advance automatically after registration opens.">
      {["registrationStartAt", "registrationEndAt", "startAt", "endAt"].map((key, i) => <PromotionField key={key} name={key} label={["Registration opens", "Registration closes", "Event starts", "Event ends"][i]} type="datetime-local" required value={localDateTime(event?.[key as "startAt"])} />)}
    </PromotionSection>
  </fieldset>
  {validation && <p role="alert" className="text-sm text-danger">{validation}</p>}<AdminError error={save.error} />
  <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-5"><button type="button" className={sellerButton} onClick={close}>Close editor</button><button className={sellerPrimary} disabled={save.isPending}>Save event</button></div></form></PromotionPanel>;
}

function SellerSummary({ sellerId }: { sellerId: string }) {
  const auth = useAuth();
  const user = useApiQuery({ queryKey: queryKeys.admin.user(auth.sessionId, sellerId), meta: { requiresAuth: true }, service: (signal) => getAdminUser(sellerId, { context: auth.requestContext, signal }) }, { staleTime: 60_000, retry: false });
  const reputation = user.data ? `/backoffice/reputations?q=${encodeURIComponent(user.data.email)}` : null;
  return <div className="min-w-0">
    {user.isPending ? <p role="status" className="text-muted-foreground">Loading seller…</p> : user.data ? <><p className="break-words font-medium">{user.data.fullName}</p><p className="break-all text-xs text-muted-foreground">{user.data.email}</p></> : <p className="text-muted-foreground">Seller details unavailable</p>}
    <p className="mt-1 break-all font-mono text-xs text-muted-foreground" title={sellerId}>{sellerId}</p>
    {reputation && <Link href={reputation} className="mt-1 inline-flex min-h-8 items-center text-xs text-primary hover:underline">View reputation</Link>}
  </div>;
}

const when = (instant?: string | null) => instant ? <time dateTime={instant}>{new Date(instant).toLocaleString()}</time> : "—";

function Reviewer({ id }: { id: string }) {
  const auth = useAuth();
  const user = useApiQuery({ queryKey: queryKeys.admin.user(auth.sessionId, id), meta: { requiresAuth: true }, service: (signal) => getAdminUser(id, { context: auth.requestContext, signal }) }, { staleTime: 60_000, retry: false });
  return <span>{user.data?.fullName ?? <span className="font-mono">{id.slice(0, 8)}</span>}</span>;
}

function Registrations({ event, close }: { event: PromotionEvent; close: () => void }) {
  const auth = useAuth(); const [page, setPage] = useState(0); const [status, setStatus] = useState(""); const [note, setNote] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const filters = { page, ...(status ? { status } : {}) };
  const result = useApiQuery({ queryKey: queryKeys.promotions.list(auth.sessionId, "registrations", { eventId: event.id, ...filters }), meta: { requiresAuth: true }, service: (signal) => getEventRegistrations(event.id, filters, { context: auth.requestContext, signal }) });
  const review = useAdminAction((input: { id: string; status: "APPROVED" | "REJECTED" }, options) => reviewEventRegistration(input.id, input.status, note, options), [queryKeys.promotions.root(auth.sessionId)], () => setNote(""));
  return <dialog ref={ref} aria-labelledby="registrations-title" onClose={close} className="m-auto w-[calc(100%_-_2rem)] max-w-4xl rounded-md border border-border bg-card p-0 text-card-foreground shadow-modal backdrop:bg-foreground/40">
    <div className="flex items-start justify-between gap-4 border-b border-border p-5"><div className="min-w-0"><h2 id="registrations-title" className="text-heading-20">Seller registrations</h2><p className="mt-1 break-words text-sm text-muted-foreground">{event.name} · {event.status}</p></div><button type="button" className={sellerButton} onClick={() => ref.current?.close()}>Close</button></div>
    <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5">
      <div className="grid gap-3 sm:grid-cols-[200px_minmax(0,1fr)]"><PromotionSelect name="registration-status" label="Registration status" value={status} values={["", "PENDING", "APPROVED", "REJECTED", "WITHDRAWN"]} onChange={(v) => { setStatus(v); setPage(0); }} />
        <label className="grid gap-2 text-sm">Review note (sent with Approve or Reject)<input className="min-h-11 rounded-sm border border-border px-3" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} /></label></div>
      <AdminError error={result.error} onRetry={() => void result.refetch()} /><AdminError error={review.error} />
      {result.isPending && <p role="status">Loading registrations…</p>}
      {!!result.data?.content.length && <div className="overflow-x-auto rounded-sm border border-border"><table className="w-full min-w-[720px] text-left text-sm"><caption className="sr-only">Seller registrations for {event.name}</caption>
        <thead className="bg-muted text-xs text-muted-foreground"><tr>{["Seller", "Registered", "Status", "Review", "Action"].map((label) => <th key={label} scope="col" className="p-3 font-normal">{label}</th>)}</tr></thead>
        <tbody>{result.data.content.map((row) => <tr key={row.id} className="border-t border-border align-top">
          <td className="max-w-72 p-3"><SellerSummary sellerId={row.sellerId} /></td>
          <td className="p-3 text-xs">{when(row.registeredAt)}</td>
          <td className="p-3 text-xs">{row.status}</td>
          <td className="max-w-56 p-3 text-xs">{row.reviewedBy ? <><p>By <Reviewer id={row.reviewedBy} /></p><p className="mt-1 text-muted-foreground">{when(row.reviewedAt)}</p></> : <span className="text-muted-foreground">Not reviewed</span>}{row.reviewNote && <p className="mt-1 break-words">{row.reviewNote}</p>}</td>
          <td className="p-3">{row.status === "PENDING" ? <div className="flex flex-wrap gap-2"><button className={sellerButton} disabled={review.isPending} onClick={() => review.run({ id: row.id, status: "APPROVED" })}>Approve</button><button className={sellerButton} disabled={review.isPending} onClick={() => review.run({ id: row.id, status: "REJECTED" })}>Reject</button></div> : <span className="text-xs text-muted-foreground">—</span>}</td>
        </tr>)}</tbody></table></div>}
      {result.data?.content.length === 0 && <AdminEmptyState title="No registrations" />}<AdminPagination page={result.data?.page} onPageChange={setPage} />
    </div>
  </dialog>;
}

function PromotionEvents({ admin = false }: { admin?: boolean }) {
  const { confirm, dialog } = useConfirm();
  const auth = useAuth(); const [page, setPage] = useState(0); const [status, setStatus] = useState("");
  const [editor, setEditor] = useState<PromotionEvent | "new" | null>(null); const [selected, setSelected] = useState<PromotionEvent | null>(null); const [notice, setNotice] = useState("");
  const filters = { page, ...(status ? { status } : {}) };
  const result = useApiQuery({ queryKey: queryKeys.promotions.list(auth.sessionId, "events", filters), meta: { requiresAuth: true }, service: (signal) => getPromotionEvents(filters, { context: auth.requestContext, signal }) }, { refetchInterval: 30_000 });
  const action = useAdminAction(async (input: { id: string; action: "OPEN" | "CANCEL" | "REGISTER" | "WITHDRAW" }, options) => {
    if (input.action === "REGISTER") { const row = await registerForEvent(input.id, options); return `Registration ${row.status.toLowerCase()}.`; }
    if (input.action === "WITHDRAW") { await withdrawFromEvent(input.id, options); return "Registration withdrawn."; }
    await changeEventStatus(input.id, input.action, options); return "Event updated.";
  }, [queryKeys.promotions.root(auth.sessionId)], setNotice);
  return <div className="space-y-6">{dialog}<AdminPageHeader title={admin ? "Promotions" : "Sale events"} description="Plan campaigns, register shops and manage event participation.">{admin && <button className={sellerPrimary} onClick={() => setEditor("new")}>Create event</button>}</AdminPageHeader>
    <PromotionSelect name="event-status" label="Event status" value={status} values={["", "DRAFT", "REGISTRATION_OPEN", "REGISTRATION_CLOSED", "ACTIVE", "ENDED", "CANCELED"]} onChange={(v) => { setStatus(v); setPage(0); }} />
    <AdminError error={result.error} onRetry={() => void result.refetch()} /><AdminError error={action.error} />{notice && <p role="status" className="text-sm text-success">{notice}</p>}
    {result.isPending && <p role="status">Loading events…</p>}
    <div className="overflow-x-auto rounded-sm border border-border"><table className="w-full min-w-[700px] text-left text-sm"><caption className="sr-only">Sale events</caption><thead className="bg-muted text-xs text-muted-foreground"><tr>{["Event", "Registration", "Event dates", "Status", "Actions"].map((s) => <th key={s} className="p-4">{s}</th>)}</tr></thead><tbody>{result.data?.content.map((event) => <tr key={event.id} className="border-t border-border"><td className="max-w-64 p-4"><p className="font-medium">{event.name}</p><p className="mt-1 break-all font-mono text-xs text-muted-foreground">{event.id}</p><p className="mt-1 break-words text-xs text-muted-foreground">{event.description}</p></td><td className="p-4 text-xs">{new Date(event.registrationStartAt).toLocaleString()}<br />to {new Date(event.registrationEndAt).toLocaleString()}</td><td className="p-4 text-xs">{new Date(event.startAt).toLocaleString()}<br />to {new Date(event.endAt).toLocaleString()}</td><td className="p-4 text-xs">{event.status}{event.registrationOpenRequested && event.status === "DRAFT" && <p>Opening scheduled</p>}</td><td className="p-4"><div className="flex flex-wrap gap-2">{admin ? <>
      {event.status === "DRAFT" && <><button className={sellerButton} onClick={() => setEditor(event)}>Edit</button><button className={sellerButton} disabled={action.isPending || event.registrationOpenRequested} onClick={() => action.run({ id: event.id, action: "OPEN" })}>Open registration</button></>}
      {!["ENDED", "CANCELED"].includes(event.status) && <button className={sellerButton} disabled={action.isPending} onClick={() => void confirm({ title: `Cancel ${event.name}?`, message: "The event stops for every registered shop and its event vouchers can no longer be claimed. This cannot be undone.", confirmLabel: "Cancel event", destructive: true }).then((ok) => { if (ok) action.run({ id: event.id, action: "CANCEL" }); })}>Cancel event</button>}
      <button className={sellerButton} onClick={() => setSelected(event)}>Registrations</button>
    </> : <><button className={sellerPrimary} disabled={event.status !== "REGISTRATION_OPEN" || action.isPending} onClick={() => action.run({ id: event.id, action: "REGISTER" })}>Register</button><button className={sellerButton} disabled={action.isPending || ["ACTIVE", "ENDED"].includes(event.status) || event.status === "CANCELED"} onClick={() => void confirm({ title: `Withdraw from ${event.name}?`, message: "Your shop leaves this event. You can register again while registration is open.", confirmLabel: "Withdraw", destructive: true }).then((ok) => { if (ok) action.run({ id: event.id, action: "WITHDRAW" }); })}>Withdraw registration</button></>}</div></td></tr>)}</tbody></table></div>
    {result.data?.content.length === 0 && <AdminEmptyState title="No sale events" />}<AdminPagination page={result.data?.page} onPageChange={setPage} />
    {editor && <EventForm key={editor === "new" ? "new" : editor.id} event={editor === "new" ? undefined : editor} close={() => setEditor(null)} />}
    {admin && selected && <Registrations key={selected.id} event={selected} close={() => setSelected(null)} />}
  </div>;
}
export default PromotionEvents;
