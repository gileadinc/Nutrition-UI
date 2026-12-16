"use client";

import { Icon } from "@/components/Icon";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";

export function AdminNotFound() {
  return (
    <div className="flex flex-col items-center py-24 text-center">
      <Icon name="search" size={22} className="text-error-ink" />
      <h1 className="mt-3 text-base font-bold text-text-primary">Page not found</h1>
      <p className="mt-2 text-sm text-text-secondary">This address may have changed. Choose a section to continue.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <Link to={ROUTES.admin} className="rounded-lg bg-brand-navy px-4 py-2 text-xs font-semibold text-white">
          Back to Overview
        </Link>
        <Link to={ROUTES.adminCatalogue} className="rounded-lg border border-brand-navy px-4 py-2 text-xs font-semibold text-brand-navy">
          Open catalogue
        </Link>
      </div>
    </div>
  );
}
