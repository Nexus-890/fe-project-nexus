import assert from "node:assert/strict";
import { test } from "node:test";
import { isApiError } from "../configs/api";
import { getRefundAccount, refundAccountProblem, saveRefundAccount } from "../service/refundAccountService";
import { getRefundTransferQr, parseRefund } from "../service/supportOperationsService";
import type { ServiceRequestOptions } from "../types/commonRequestType";

const id = "a2300000-0000-4000-8000-000000000001";
const instant = "2026-12-03T08:00:00Z";
const account = { bankCode: "970436", accountLast4: "6789", accountHolderName: "NGUYEN VAN A", updatedAt: instant };
const invalid = (error: unknown) => isApiError(error) && error.kind === "invalid-response";
const fixture = (data: unknown, type = "application/json") => {
  const calls: { path: string; method?: string; body: unknown; accept: string | null }[] = [];
  const options: ServiceRequestOptions = { context: { getAccessToken: () => "buyer", fetch: async (input, init) => {
    const headers = new Headers(init?.headers);
    calls.push({ path: String(input), method: init?.method, body: init?.body ? JSON.parse(String(init.body)) : undefined, accept: headers.get("Accept") });
    return type === "application/json" ? Response.json({ code: 0, message: "response success", data })
      : new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), { headers: { "Content-Type": type } });
  } } };
  return { calls, options };
};

test("a missing refund account reads as null and a saved one keeps only the mask", async () => {
  assert.equal(await getRefundAccount(fixture(null).options), null);
  assert.deepEqual(await getRefundAccount(fixture(account).options), account);
  await assert.rejects(getRefundAccount(fixture({ ...account, accountNumber: "0123456789" }).options), invalid);
  await assert.rejects(getRefundAccount(fixture({ ...account, accountLast4: "12345" }).options), invalid);
});

test("saving sends the full number once, trims the holder and checks the masked echo", async () => {
  const saved = fixture(account);
  await saveRefundAccount({ bankCode: "970436", accountNumber: "0123456789", accountHolderName: " NGUYEN VAN A " }, saved.options);
  assert.deepEqual(saved.calls.map(({ method, path, body }) => ({ method, path, body })), [{ method: "PUT", path: "/api/v1/payments/refund-account/me",
    body: { bankCode: "970436", accountNumber: "0123456789", accountHolderName: "NGUYEN VAN A" } }]);
  await assert.rejects(saveRefundAccount({ bankCode: "970436", accountNumber: "0000001111", accountHolderName: "NGUYEN VAN A" }, fixture(account).options), invalid);
});

test("the form rejects unsupported banks, malformed numbers and empty holders before any request", async () => {
  assert.equal(refundAccountProblem({ bankCode: "970436", accountNumber: "0123456789", accountHolderName: "A" }), null);
  assert.match(String(refundAccountProblem({ bankCode: "123456", accountNumber: "0123456789", accountHolderName: "A" })), /bank/);
  assert.match(String(refundAccountProblem({ bankCode: "970436", accountNumber: "12AB", accountHolderName: "A" })), /account number/);
  assert.match(String(refundAccountProblem({ bankCode: "970436", accountNumber: "0123456789", accountHolderName: "  " })), /holder/);
  const untouched = fixture(account);
  await assert.rejects(saveRefundAccount({ bankCode: "970436", accountNumber: "1", accountHolderName: "A" }, untouched.options), invalid);
  assert.equal(untouched.calls.length, 0);
});

test("support refunds carry an optional masked recipient and the transfer QR is a PNG", async () => {
  const refund = { refundId: id, orderId: id, amount: 25900, currency: "VND", status: "REQUESTED", reason: "kh mua", requestedAt: instant, completedAt: null, evidence: [] };
  assert.equal(parseRefund(refund).recipient, null);
  const recipient = { bankCode: "970436", accountLast4: "6789", accountHolderName: "NGUYEN VAN A", locked: false };
  assert.deepEqual(parseRefund({ ...refund, recipient }).recipient, recipient);
  assert.throws(() => parseRefund({ ...refund, recipient: { ...recipient, accountNumber: "0123456789" } }), invalid);
  assert.throws(() => parseRefund({ ...refund, recipient: { ...recipient, locked: "no" } }), invalid);
  const qr = fixture(null, "image/png");
  assert.equal((await getRefundTransferQr(id, qr.options)).type, "image/png");
  assert.equal(qr.calls[0].path, `/api/v1/refunds/${id}/transfer-qr`);
  await assert.rejects(getRefundTransferQr("not-a-uuid", fixture(null, "image/png").options));
});
