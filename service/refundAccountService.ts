import { createInvalidResponseError, isRecord, requestApi } from "../configs/api";
import type { ServiceRequestOptions } from "../types/commonRequestType";
import { refundBanks, type RefundAccount, type RefundAccountInput } from "../types/refundAccountType";

const path = "/api/v1/payments/refund-account/me";

const parseRefundAccount = (value: unknown): RefundAccount | null => {
  if (value === null || value === undefined) return null;
  if (!isRecord(value) || typeof value.bankCode !== "string" || !/^\d{6}$/.test(value.bankCode) ||
    typeof value.accountLast4 !== "string" || !/^\d{4}$/.test(value.accountLast4) ||
    typeof value.accountHolderName !== "string" || !value.accountHolderName.trim() || value.accountHolderName.length > 100 ||
    typeof value.updatedAt !== "string" || Number.isNaN(Date.parse(value.updatedAt)) ||
    ["accountNumber", "accountNumberEncrypted"].some((key) => Object.hasOwn(value, key)))
    throw createInvalidResponseError("Invalid refund account response");
  return { bankCode: value.bankCode, accountLast4: value.accountLast4, accountHolderName: value.accountHolderName, updatedAt: value.updatedAt };
};

export const refundAccountProblem = (input: RefundAccountInput): string | null => {
  if (!refundBanks.some((bank) => bank.bin === input.bankCode)) return "Choose your bank.";
  if (!/^\d{4,25}$/.test(input.accountNumber)) return "Enter an account number of 4 to 25 digits.";
  const holder = input.accountHolderName.trim();
  if (!holder || holder.length > 100) return "Enter the account holder name as printed by your bank.";
  return null;
};

export const getRefundAccount = async (options: ServiceRequestOptions = {}): Promise<RefundAccount | null> => {
  const { data } = await requestApi<unknown>("GET", path, undefined, { ...options, auth: true, params: undefined });
  return parseRefundAccount(data);
};

export const saveRefundAccount = async (input: RefundAccountInput, options: ServiceRequestOptions = {}): Promise<RefundAccount> => {
  const problem = refundAccountProblem(input);
  if (problem) throw createInvalidResponseError(problem);
  const body = { bankCode: input.bankCode, accountNumber: input.accountNumber, accountHolderName: input.accountHolderName.trim() };
  const { data } = await requestApi<unknown>("PUT", path, body, { ...options, auth: true, params: undefined });
  const account = parseRefundAccount(data);
  if (!account || account.bankCode !== body.bankCode || account.accountLast4 !== body.accountNumber.slice(-4) || account.accountHolderName !== body.accountHolderName)
    throw createInvalidResponseError("Mismatched refund account response");
  return account;
};
