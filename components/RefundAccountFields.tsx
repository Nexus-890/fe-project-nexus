"use client";

import { Input } from "@/components/input";
import { Label } from "@/components/label";
import { refundBankName, refundBanks, type RefundAccount, type RefundAccountInput } from "@/types/refundAccountType";

export const emptyRefundAccount: RefundAccountInput = { bankCode: "", accountNumber: "", accountHolderName: "" };

export const refundAccountSummary = (account: Pick<RefundAccount, "bankCode" | "accountLast4" | "accountHolderName">) =>
  `${refundBankName(account.bankCode)} •••• ${account.accountLast4} · ${account.accountHolderName}`;

export function RefundAccountFields({ id, value, onChange, disabled, invalid }: {
  id: string;
  value: RefundAccountInput;
  onChange: (value: RefundAccountInput) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const edit = (patch: Partial<RefundAccountInput>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <div className="space-y-2"><Label htmlFor={`${id}-bank`}>Bank</Label>
        <select id={`${id}-bank`} required value={value.bankCode} disabled={disabled} aria-invalid={invalid}
          onChange={(event) => edit({ bankCode: event.target.value })}
          className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm">
          <option value="">Choose your bank</option>
          {refundBanks.map((bank) => <option key={bank.bin} value={bank.bin}>{bank.name}</option>)}
        </select></div>
      <div className="space-y-2"><Label htmlFor={`${id}-number`}>Account number</Label>
        <Input className="min-h-11" id={`${id}-number`} required inputMode="numeric" autoComplete="off" maxLength={25}
          value={value.accountNumber} disabled={disabled} aria-invalid={invalid}
          onChange={(event) => edit({ accountNumber: event.target.value.replace(/\D/g, "") })} /></div>
      <div className="space-y-2"><Label htmlFor={`${id}-holder`}>Account holder name</Label>
        <Input className="min-h-11" id={`${id}-holder`} required autoComplete="name" maxLength={100}
          value={value.accountHolderName} disabled={disabled} aria-invalid={invalid}
          onChange={(event) => edit({ accountHolderName: event.target.value.toUpperCase() })} /></div>
    </div>
  );
}
