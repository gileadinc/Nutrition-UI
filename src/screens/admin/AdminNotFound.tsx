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
        <Link to={ROUTES.admin} className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-xs font-semibold text-white hover:bg-primary-hover">
          Back to Overview
        </Link>
        <Link to={ROUTES.adminCatalogue} className="inline-flex min-h-11 items-center rounded-full border border-border-default bg-white px-5 text-xs font-semibold text-brand-navy hover:bg-navy-soft">
          Open catalogue
        </Link>
      </div>
    </div>
  );
}
