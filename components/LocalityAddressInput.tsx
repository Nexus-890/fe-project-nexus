"use client";

import { useState } from "react";
import { useApiQuery } from "@/hooks/useApi";
import { queryKeys } from "@/configs/queryKeys";
import { getPublicProvinces, getPublicWards } from "@/service/checkoutService";

/** The chosen parts with their locality codes, as the address book stores them. */
export type LocalityAddress = {
  addressLine: string;
  provinceCode: string;
  provinceName: string;
  wardCode: string;
  wardName: string;
};

type LocalityAddressInputProps = {
  idPrefix: string;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
  controlClassName: string;
  maxStreetLength?: number;
  onChange: (address: string | null, parts: LocalityAddress | null) => void;
};

export const composeAddress = (street: string, ward?: string, province?: string): string | null => {
  const line = street.trim();
  return line && ward && province ? `${line}, ${ward}, ${province}` : null;
};

export function LocalityAddressInput({ idPrefix, invalid, describedBy, disabled, controlClassName, maxStreetLength = 300, onChange }: LocalityAddressInputProps) {
  const [street, setStreet] = useState("");
  const [provinceCode, setProvinceCode] = useState("");
  const [wardCode, setWardCode] = useState("");
  const provinces = useApiQuery({ queryKey: queryKeys.shipping.provinces(), service: (signal) => getPublicProvinces({ signal }) },
    { staleTime: Infinity });
  const wards = useApiQuery({ queryKey: queryKeys.shipping.wards(provinceCode), service: (signal) => getPublicWards(provinceCode, { signal }) },
    { enabled: Boolean(provinceCode), staleTime: Infinity });

  const failed = provinces.isError ? { label: "provinces", query: provinces } : wards.isError ? { label: "wards", query: wards } : null;

  const nameOf = (list: { code: string; name: string }[] | undefined, code: string) => list?.find((item) => item.code === code)?.name;
  const emit = (nextStreet: string, nextProvince: string, nextWard: string) => {
    const wardName = nameOf(wards.data, nextWard);
    const provinceName = nameOf(provinces.data, nextProvince);
    const address = composeAddress(nextStreet, wardName, provinceName);
    onChange(address, address && wardName && provinceName
      ? { addressLine: nextStreet.trim(), provinceCode: nextProvince, provinceName, wardCode: nextWard, wardName } : null);
  };

  return (
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <select id={`${idPrefix}-province`} aria-label="Province or city" value={provinceCode} disabled={disabled || provinces.isPending || provinces.isError}
        aria-invalid={invalid || undefined} aria-describedby={describedBy} className={controlClassName}
        onChange={(event) => { setProvinceCode(event.target.value); setWardCode(""); onChange(null, null); }}>
        <option value="">{provinces.isPending ? "Loading provinces..." : provinces.isError ? "Provinces unavailable" : "Province / City"}</option>
        {provinces.data?.map((province) => <option key={province.code} value={province.code}>{province.name}</option>)}
      </select>
      <select id={`${idPrefix}-ward`} aria-label="Ward or commune" value={wardCode} disabled={disabled || !provinceCode || wards.isPending || wards.isError}
        aria-invalid={invalid || undefined} aria-describedby={describedBy} className={controlClassName}
        onChange={(event) => { setWardCode(event.target.value); emit(street, provinceCode, event.target.value); }}>
        <option value="">{provinceCode && wards.isPending ? "Loading wards..." : wards.isError ? "Wards unavailable" : "Ward / Commune"}</option>
        {wards.data?.map((ward) => <option key={ward.code} value={ward.code}>{ward.name}</option>)}
      </select>
      {failed && (
        <p role="alert" className="flex flex-wrap items-center gap-x-2 text-sm text-danger sm:col-span-2">
          Could not load {failed.label}.
          <button type="button" disabled={disabled} onClick={() => void failed.query.refetch()}
            className="inline-flex min-h-11 items-center rounded-sm font-medium text-primary underline underline-offset-4 disabled:opacity-60">
            Retry {failed.label}
          </button>
        </p>
      )}
      <input id={`${idPrefix}-street`} aria-label="House number and street" value={street} maxLength={maxStreetLength} disabled={disabled}
        autoComplete="address-line1" placeholder="House number and street" aria-invalid={invalid || undefined} aria-describedby={describedBy}
        className={`${controlClassName} sm:col-span-2`}
        onChange={(event) => { setStreet(event.target.value); emit(event.target.value, provinceCode, wardCode); }} />
    </div>
  );
}
