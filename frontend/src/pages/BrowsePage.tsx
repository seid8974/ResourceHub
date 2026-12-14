import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowDownUp,
  CalendarDays,
  Download,
  FileText,
  Filter,
  Link2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tag as TagIcon,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import {
  getCategories,
  getResources,
  getTags,
  type Category,
  type ResourceFilters,
  type Tag,
} from "@/lib/api";
import { Button, EmptyState, Input, Select } from "@/components/ui";
import { PageFrame, SectionHeading } from "@/components/layout";
import { ResourceCard } from "@/components/resource-card";
import { CategoryIcon } from "@/components/category-icon";

const LIMIT = 12;
const BROWSE_SORTS = [
  "latest",
  "oldest",
  "most_downloaded",
  "title_asc",
  "title_desc",
] as const;

function normalizeBrowseSort(value: string | null): (typeof BROWSE_SORTS)[number] {
  if (value === "newest") return "latest";
  if (value === "mostDownloaded") return "most_downloaded";
  if (value === "title") return "title_asc";
  return BROWSE_SORTS.find((sort) => sort === value) ?? "latest";
}

export function BrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterValues = useMemo(
    (): ResourceFilters => ({
      q: searchParams.get("q") ?? "",
      categoryId: searchParams.get("categoryId") ?? "",
      tagId: searchParams.get("tagId") ?? "",
      type: searchParams.get("type") ?? "",
      from: searchParams.get("from") ?? "",
      to: searchParams.get("to") ?? "",
      sort: normalizeBrowseSort(searchParams.get("sort")),
      page: Number(searchParams.get("page") ?? 1),
      limit: LIMIT,
    }),
    [searchParams],
  );
  const [draft, setDraft] = useState<ResourceFilters>(filterValues);
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
  });
  const tags = useQuery({ queryKey: ["tags"], queryFn: getTags });
  const resources = useQuery({
    queryKey: ["resources", filterValues],
    queryFn: () => getResources(filterValues),
    placeholderData: (previous) => previous,
  });

  const updateDraft = (key: keyof ResourceFilters, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const applyFilters = (event: FormEvent) => {
    event.preventDefault();
    const next = new URLSearchParams();
    Object.entries(draft).forEach(([key, value]) => {
      if (key !== "page" && key !== "limit" && value)
        next.set(key, String(value));
    });
    next.set("page", "1");
    setSearchParams(next);
    setFiltersOpen(false);
  };
  const resetFilters = () => {
    setDraft({ sort: "latest", page: 1, limit: LIMIT });
    setSearchParams({ sort: "latest", page: "1" });
    setFiltersOpen(false);
  };
  const setPage = (page: number) => {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(page));
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const totalPages = Math.max(
    1,
    Math.ceil((resources.data?.total ?? 0) / LIMIT),
  );
  const removeFilter = (key: string) => {
    const next = new URLSearchParams(searchParams);
    next.delete(key);
    next.set("page", "1");
    setSearchParams(next);
    setDraft((current) => ({ ...current, [key]: "" }));
  };

  return (
    <PageFrame>
      <main className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
        <SectionHeading
          eyebrow="The community library"
          title="Browse resources"
          description="Find the right file or link, then save it for later."
          action={
            <Button
              variant="secondary"
              className="lg:hidden"
              onClick={() => setFiltersOpen(true)}
            >
              <SlidersHorizontal size={16} /> Filters
            </Button>
          }
        />
        <ActiveFilters
          filters={filterValues}
          categories={categories.data ?? []}
          tags={tags.data ?? []}
          onRemove={removeFilter}
        />
        <div className="mt-10 grid gap-8 lg:grid-cols-[250px_1fr]">
          <aside
            className={`${filtersOpen ? "fixed inset-0 z-50 block bg-slate-950/30 p-4" : "hidden"} lg:static lg:block lg:bg-transparent lg:p-0`}
          >
            <div className="h-full max-w-sm overflow-y-auto rounded-2xl bg-white p-5 shadow-xl lg:h-auto lg:max-w-none lg:rounded-2xl lg:border lg:border-slate-200 lg:shadow-none">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold">
                  Filter library
                </h2>
                <button
                  className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden"
                  onClick={() => setFiltersOpen(false)}
                  aria-label="Close filters"
                >
                  <X size={17} />
                </button>
              </div>
              <form onSubmit={applyFilters} className="mt-6 grid gap-5">
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  <span>Search</span>
                  <div className="relative">
                    <Search
                      size={16}
                      className="absolute left-3 top-3 text-slate-400"
                    />
                    <Input
                      value={draft.q ?? ""}
                      onChange={(event) => updateDraft("q", event.target.value)}
                      placeholder="Titles and descriptions"
                      className="pl-9"
                    />
                  </div>
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  <span>Category</span>
                  <Select
                    value={draft.categoryId ?? ""}
                    onChange={(event) =>
                      updateDraft("categoryId", event.target.value)
                    }
                  >
                    <option value="">All categories</option>
                    {categories.data?.map((category) => (
                      <option value={category.id} key={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  <span>Tag</span>
                  <Select
                    value={draft.tagId ?? ""}
                    onChange={(event) =>
                      updateDraft("tagId", event.target.value)
                    }
                  >
                    <option value="">All tags</option>
                    {tags.data?.map((tag) => (
                      <option value={tag.id} key={tag.id}>
                        {tag.name}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  <span>Resource type</span>
                  <Select
                    value={draft.type ?? ""}
                    onChange={(event) =>
                      updateDraft("type", event.target.value)
                    }
                  >
                    <option value="">All types</option>
                    <option value="LINK">Links</option>
                    <option value="FILE">Files</option>
                  </Select>
                </label>
                <div className="grid gap-2">
                  <span className="text-sm font-semibold text-slate-700">
                    Published between
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="relative">
                      <CalendarDays
                        size={14}
                        className="pointer-events-none absolute left-3 top-3 text-slate-400"
                      />
                      <Input
                        type="date"
                        value={draft.from ?? ""}
                        onChange={(event) =>
                          updateDraft("from", event.target.value)
                        }
                        className="pl-9 text-xs"
                        aria-label="From date"
                      />
                    </label>
                    <label className="relative">
                      <CalendarDays
                        size={14}
                        className="pointer-events-none absolute left-3 top-3 text-slate-400"
                      />
                      <Input
                        type="date"
                        value={draft.to ?? ""}
                        onChange={(event) =>
                          updateDraft("to", event.target.value)
                        }
                        className="pl-9 text-xs"
                        aria-label="To date"
                      />
                    </label>
                  </div>
                </div>
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  <span>Sort by</span>
                  <Select
                    value={draft.sort ?? "latest"}
                    onChange={(event) =>
                      updateDraft("sort", event.target.value)
                    }
                  >
                    <option value="latest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="most_downloaded">Most downloaded</option>
                    <option value="title_asc">Title A–Z</option>
                    <option value="title_desc">Title Z–A</option>
                  </Select>
                </label>
                <div className="flex gap-2 pt-1">
                  <Button type="submit" className="flex-1">
                    <Filter size={15} /> Apply
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={resetFilters}
                    aria-label="Reset filters"
                  >
                    <RotateCcw size={16} />
                  </Button>
                </div>
              </form>
            </div>
          </aside>
          <section aria-live="polite">
            <div className="mb-5 flex items-center justify-between gap-4">
              <p className="text-sm text-slate-500">
                {resources.data ? (
                  <>
                    <span className="font-bold text-slate-950">
                      {resources.data.total}
                    </span>{" "}
                    resources found
                  </>
                ) : (
                  "Looking through the library..."
                )}
              </p>
              <div className="hidden items-center gap-2 text-xs font-semibold text-slate-400 sm:flex">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> Updated
                as your community shares
              </div>
            </div>
            {resources.isError ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
                The library could not be loaded. Please check that the
                ResourceHub service is available and try again.
              </div>
            ) : resources.isLoading ? (
              <div className="grid gap-5 sm:grid-cols-2">
                {[1, 2, 3, 4].map((item) => (
                  <div
                    key={item}
                    className="h-64 animate-pulse rounded-2xl bg-slate-200/70"
                  />
                ))}
              </div>
            ) : resources.data?.items.length ? (
              <>
                <div className="grid gap-5 sm:grid-cols-2">
                  {resources.data.items.map((resource) => (
                    <ResourceCard key={resource.id} resource={resource} />
                  ))}
                </div>
                <Pagination
                  page={filterValues.page ?? 1}
                  totalPages={totalPages}
                  onChange={setPage}
                />
              </>
            ) : (
              <EmptyState
                title="No resources match those filters"
                description="Try broadening your search or clearing one of the filters."
                action={
                  <Button variant="secondary" onClick={resetFilters}>
                    Clear filters
                  </Button>
                }
              />
            )}
          </section>
        </div>
      </main>
    </PageFrame>
  );
}

function ActiveFilters({
  filters,
  categories,
  tags,
  onRemove,
}: {
  filters: ResourceFilters;
  categories: Category[];
  tags: Tag[];
  onRemove: (key: string) => void;
}) {
  const category = categories.find((item) => item.id === filters.categoryId);
  const tag = tags.find((item) => item.id === filters.tagId);
  const sortLabels: Record<string, string> = {
    most_downloaded: "Most downloaded",
    oldest: "Oldest first",
    title_asc: "Title A–Z",
    title_desc: "Title Z–A",
  };
  const hasFilters = Boolean(
    filters.q ||
    category ||
    tag ||
    filters.type ||
    filters.from ||
    filters.to ||
    (filters.sort && filters.sort !== "latest"),
  );
  if (!hasFilters) return null;
  return (
    <div className="mt-6 flex flex-wrap items-center gap-2">
      <span className="mr-1 text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
        Active filters
      </span>
      {filters.q && (
        <FilterPill
          icon={Search}
          label={`“${filters.q}”`}
          onRemove={() => onRemove("q")}
        />
      )}
      {category && (
        <FilterPill
          icon={Search}
          iconName={category.name}
          label={category.name}
          onRemove={() => onRemove("categoryId")}
        />
      )}
      {tag && (
        <FilterPill
          icon={TagIcon}
          label={tag.name}
          onRemove={() => onRemove("tagId")}
        />
      )}
      {filters.type && (
        <FilterPill
          icon={filters.type === "FILE" ? FileText : Link2}
          label={filters.type === "FILE" ? "Files" : "Links"}
          onRemove={() => onRemove("type")}
        />
      )}
      {filters.sort && filters.sort !== "latest" && (
        <FilterPill
          icon={
            filters.sort === "most_downloaded"
                ? Download
                : ArrowDownUp
          }
          label={sortLabels[filters.sort] ?? filters.sort}
          onRemove={() => onRemove("sort")}
        />
      )}
      {filters.from && (
        <FilterPill
          icon={CalendarDays}
          label={`From ${filters.from}`}
          onRemove={() => onRemove("from")}
        />
      )}
      {filters.to && (
        <FilterPill
          icon={CalendarDays}
          label={`To ${filters.to}`}
          onRemove={() => onRemove("to")}
        />
      )}
    </div>
  );
}

function FilterPill({
  icon: Icon,
  iconName,
  label,
  onRemove,
}: {
  icon: typeof Search;
  iconName?: string;
  label: string;
  onRemove: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 py-1.5 pl-2.5 pr-1.5 text-xs font-semibold text-sky-800">
      {iconName ? (
        <CategoryIcon name={iconName} size={14} />
      ) : (
        <Icon size={14} />
      )}
      <span className="max-w-44 truncate">{label}</span>
      <button
        type="button"
        onClick={onRemove}
        className="grid h-5 w-5 place-items-center rounded-full text-sky-600 transition hover:bg-sky-200 hover:text-sky-900"
        aria-label={`Remove ${label} filter`}
      >
        <X size={12} />
      </button>
    </span>
  );
}

function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-8 flex items-center justify-center gap-2">
      <Button
        variant="secondary"
        size="sm"
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </Button>
      <span className="px-3 text-sm font-semibold text-slate-500">
        Page {page} of {totalPages}
      </span>
      <Button
        variant="secondary"
        size="sm"
        disabled={page === totalPages}
        onClick={() => onChange(page + 1)}
      >
        Next
      </Button>
    </div>
  );
}
