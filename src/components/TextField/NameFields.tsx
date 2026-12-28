"use client";

import type { ReactNode } from "react";
import { AppTextField } from "./AppTextField";

export interface NameValue {
  firstName: string;
  middleName: string;
  lastName: string;
}

export const FIRST_NAME_ERROR = "Enter your first name.";

/** Returns an error string when the first name is blank. */
export const validateFirstName = (v: NameValue): string | null =>
  v.firstName.trim() ? null : FIRST_NAME_ERROR;

/** First / middle / last name inputs (middle + last optional). */
export function NameFields({
  value,
  onChange,
  error,
  lastBeside = false,
  labelAbove = false,
  contactField,
}: {
  value: NameValue;
  onChange: (next: NameValue) => void;
  error?: string | null;
  /** Sign up: first and last share a row, the optional middle name follows. */
  lastBeside?: boolean;
  labelAbove?: boolean;
  /** Shares the second row with the middle name (with `lastBeside`). */
  contactField?: ReactNode;
}) {
  const first = (
    <AppTextField
      labelAbove={labelAbove}
      label="First name"
      autoComplete="given-name"
      value={value.firstName}
      error={error}
      onChange={(firstName) => onChange({ ...value, firstName })}
    />
  );
  const middle = (
    <AppTextField
      labelAbove={labelAbove}
      label={lastBeside ? "Middle name (optional)" : "Middle name or initials"}
      placeholder="Optional"
      autoComplete="additional-name"
      value={value.middleName}
      onChange={(middleName) => onChange({ ...value, middleName })}
    />
  );
  const last = (
    <AppTextField
      labelAbove={labelAbove}
      label="Last name"
      placeholder="Optional"
      autoComplete="family-name"
      value={value.lastName}
      onChange={(lastName) => onChange({ ...value, lastName })}
    />
  );
  return lastBeside ? (
    <>
      <div className="grid grid-cols-2 items-start gap-3">
        {first}
        {last}
      </div>
      {contactField ? (
        <div className="grid grid-cols-2 items-start gap-3">
          {middle}
          {contactField}
        </div>
      ) : (
        middle
      )}
    </>
  ) : (
    <>
      {first}
      <div className="grid gap-3 sm:grid-cols-2">
        {middle}
        {last}
      </div>
    </>
  );
}
