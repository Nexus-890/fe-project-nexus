"use client";

import { useState } from "react";
import { Button } from "@/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/card";
import { RefundAccountFields, emptyRefundAccount, refundAccountSummary } from "@/components/RefundAccountFields";
import { queryKeys } from "@/configs/queryKeys";
import { useApiMutation, useApiQuery } from "@/hooks/useApi";
import { useAuth } from "@/hooks/useAuth";
import { getRefundAccount, refundAccountProblem, saveRefundAccount } from "@/service/refundAccountService";
import type { RefundAccountInput } from "@/types/refundAccountType";

export function RefundAccountCard() {
  const { sessionId, requestContext, isSessionCurrent } = useAuth();
  const [form, setForm] = useState<RefundAccountInput>(emptyRefundAccount);
  const [editing, setEditing] = useState(false);
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState(false);
  const account = useApiQuery({
    queryKey: queryKeys.account.refundAccount(sessionId),
    meta: { requiresAuth: true },
    service: (signal) => getRefundAccount({ context: requestContext, signal }),
  });
  const save = useApiMutation({
    execute: (input: RefundAccountInput) => saveRefundAccount(input, { context: requestContext }),
    isCurrent: () => isSessionCurrent(sessionId),
    invalidateKey: [queryKeys.account.refundAccount(sessionId)],
  }, {
    onSuccess: () => { setForm(emptyRefundAccount); setEditing(false); setDone(true); },
    onError: (error) => { if (error.kind !== "aborted") setProblem(error.detail || "Unable to save your refund account. Please try again."); },
  });
  const saved = account.data;
  const showForm = editing || (!account.isPending && !account.isError && !saved);

  return (
    <Card id="refund-account" aria-labelledby="refund-account-title" className="scroll-mt-6 gap-5 rounded-md">
      <CardHeader className="px-4 sm:px-6">
        <CardTitle id="refund-account-title">Refund bank account</CardTitle>
        <CardDescription>If a paid order is cancelled, Nexus support transfers the refund to this account. Only the last four digits are shown after saving.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 px-4 sm:px-6">
        {account.isPending && <p role="status" className="text-sm text-muted-foreground">Loading your refund account…</p>}
        {account.isError && <div role="alert" className="space-y-3 text-sm"><p className="text-danger">Unable to load your refund account.</p>
          <Button variant="outline" className="min-h-11 px-4" onClick={() => void account.refetch()}>Retry</Button></div>}
        {saved && !editing && <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium" data-testid="refund-account-summary">{refundAccountSummary(saved)}</p>
          <Button variant="outline" className="min-h-11 px-4" onClick={() => { setEditing(true); setDone(false); setProblem(""); }}>Change account</Button>
        </div>}
        {showForm && <form className="space-y-4" noValidate onSubmit={(event) => {
          event.preventDefault();
          if (save.isPending) return;
          const found = refundAccountProblem(form);
          if (found) return setProblem(found);
          save.mutate(form);
        }}>
          <RefundAccountFields id="profile-refund" value={form} disabled={save.isPending} invalid={!!problem}
            onChange={(next) => { setForm(next); setProblem(""); setDone(false); }} />
          {problem && <p role="alert" className="text-sm text-danger">{problem}</p>}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={save.isPending} className="min-h-11 rounded-md px-4">{save.isPending ? "Saving…" : "Save refund account"}</Button>
            {saved && <Button type="button" variant="outline" className="min-h-11 px-4" disabled={save.isPending}
              onClick={() => { setEditing(false); setForm(emptyRefundAccount); setProblem(""); }}>Keep current account</Button>}
          </div>
        </form>}
        {done && <p role="status" className="text-sm text-success">Your refund account has been saved.</p>}
      </CardContent>
    </Card>
  );
}
