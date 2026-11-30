"use client";

import { useState } from "react";
import { adminApi } from "@/lib/api";
import { useApiResource, useDebouncedValue } from "@/lib/hooks";
import { useSearchParams } from "@/lib/nav";
import { ContentEditor } from "./ContentEditor";
import { contentType, itemName, type ContentType } from "./contentTypes";
import { BUTTON, BUTTON_PRIMARY, INPUT, LoadError, TypePicker } from "./parts";

const PAGE_SIZE = 20;

export function ContentScreen() {
  const [params, setParams] = useSearchParams();
  const type = contentType(params.get("type"));
  return (
    <div className="flex flex-col gap-4">
      <TypePicker selected={type} onSelect={(kind) => setParams({ type: kind })} />
      {/* Keyed so switching type never shows the previous type's rows or search. */}
      <ContentList key={type.kind} type={type} />
    </div>
  );
}

function ContentList({ type }: { type: ContentType }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  /** undefined = closed, null = new item, string = editing that id. */
  const [editing, setEditing] = useState<string | null | undefined>(undefined);
  const query = useDebouncedValue(search.trim(), 350);
  const list = useApiResource(
    () => adminApi.list(type.kind, { search: query || undefined, page, limit: PAGE_SIZE }),
    [type.kind, query, page],
  );

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          aria-label={`Search ${type.label}`}
          placeholder={`Search ${type.label}`}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className={`${INPUT} max-w-sm`}
        />
        <button type="button" onClick={() => setEditing(null)} className={BUTTON_PRIMARY}>
          New {type.singular}
        </button>
      </div>

      {list.error ? (
        <LoadError message={list.error} onRetry={list.refetch} />
      ) : !list.data ? (
        <p role="status" className="text-sm text-text-secondary">
          Loading…
        </p>
      ) : list.data.items.length === 0 ? (
        <p className="text-sm text-text-secondary">Nothing to show.</p>
      ) : (
        <ul className="divide-y divide-border-divider rounded-2xl border border-border-default bg-white">
          {list.data.items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setEditing(item.id)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm hover:bg-navy-soft"
              >
                <span className="min-w-0 truncate text-text-primary">{itemName(type, item)}</span>
                {item.status && (
                  <span className="shrink-0 text-xs text-text-secondary">{item.status}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {list.data?.pagination && (
        <nav aria-label="Pages" className="flex items-center gap-3 text-sm text-text-secondary">
          <button
            type="button"
            className={BUTTON}
            disabled={page === 1 || list.isLoading}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          <span>
            Page {page} · {list.data.pagination.total} total
          </span>
          <button
            type="button"
            className={BUTTON}
            disabled={!list.data.pagination.hasNextPage || list.isLoading}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </nav>
      )}

      {editing !== undefined && (
        <ContentEditor
          type={type}
          id={editing}
          onClose={() => setEditing(undefined)}
          onChanged={list.refetch}
        />
      )}
    </>
  );
}
