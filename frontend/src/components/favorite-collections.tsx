import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import {
  Download,
  ChevronDown,
  Folder,
  Plus,
  Settings2,
  Tags,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  favoriteResource,
  getMemberPreferences,
  getMemberCollection,
  normalizeResource,
  updateMemberPreferences,
  type MemberPreferences,
  type Resource,
} from "@/lib/api";
import { TAG_COLORS } from "@/lib/tag-colors";
import {
  Alert,
  Button,
  EmptyState,
  Input,
  Select,
  Spinner,
} from "@/components/ui";
import { ResourceRow } from "@/components/resource-card";
import { PaginationControls } from "@/components/pagination-controls";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const LIST_HEADER = ["title", "category", "type", "url"];
const LEGACY_ORGANIZER_KEYS = [
  "resourcehub-favorite-collections",
  "resourcehub-favorite-tags",
  "resourcehub-favorite-dates",
  "resourcehub-tag-colors",
];

type FavoriteCollection = {
  id: string;
  name: string;
  resourceIds: string[];
};

type CustomTag = { id: string; name: string; resourceIds: string[] };

export function FavoriteCollections() {
  const preferences = useQuery({
    queryKey: ["member", "preferences"],
    queryFn: getMemberPreferences,
  });
  if (preferences.isLoading) return <LoadingPanel />;
  if (preferences.isError)
    return <Alert>Your favorite folders and tags could not be loaded.</Alert>;
  if (!preferences.data) return <LoadingPanel />;
  return <FavoriteCollectionsContent initialPreferences={preferences.data} />;
}

function FavoriteCollectionsContent({
  initialPreferences,
}: {
  initialPreferences: MemberPreferences;
}) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const favorites = useQuery({
    queryKey: ["member", "favorites", page],
    queryFn: () => getMemberCollection("/api/me/favorites", page),
  });
  const [collections, setCollections] = useState<FavoriteCollection[]>(initialPreferences.collections);
  const [activeId, setActiveId] = useState("all");
  const [newName, setNewName] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [chipTagIds, setChipTagIds] = useState<string[]>([]);
  const [tagMatchMode, setTagMatchMode] = useState<"any" | "all">("any");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkMessage, setBulkMessage] = useState("");
  const [sortKey, setSortKey] = useState("added");
  const [search, setSearch] = useState("");
  const [addedFrom, setAddedFrom] = useState("");
  const [addedTo, setAddedTo] = useState("");
  const [addedDates, setAddedDates] = useState<Record<string, string>>(initialPreferences.addedDates);
  const effectiveAddedDates = useMemo(() => {
    const dates = { ...addedDates };
    favorites.data?.items.forEach((item) => {
      const id = normalizeResource(item).id;
      if (id && !dates[id]) dates[id] = new Date().toISOString();
    });
    return dates;
  }, [addedDates, favorites.data]);
  const [customTags, setCustomTags] = useState<CustomTag[]>(initialPreferences.customTags);
  const [tagsOpen, setTagsOpen] = useState(false);
  const [newTag, setNewTag] = useState("");
  const [tagTarget, setTagTarget] = useState("");
  const [tagColors, setTagColors] = useState<Record<string, string>>(initialPreferences.tagColors);
  const [managerOpen, setManagerOpen] = useState(false);
  const [hasLegacyOrganizer] = useState(() =>
    LEGACY_ORGANIZER_KEYS.some((key) => window.localStorage.getItem(key) !== null),
  );
  const bulkRemove = useMutation({
    mutationFn: async (ids: string[]) => {
      await Promise.allSettled(
        ids.map((resourceId) => favoriteResource(resourceId, false)),
      );
    },
    onSuccess: async () => {
      setSelectedIds([]);
      setBulkMessage("Selected favorites removed.");
      await queryClient.invalidateQueries({
        queryKey: ["member", "favorites"],
      });
    },
    onError: () =>
      setBulkMessage("Some favorites could not be removed. Please try again."),
  });
  const importInputRef = useRef<HTMLInputElement>(null);

  const importLegacyOrganizer = () => {
    const readArray = (key: string) => {
      try {
        const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
        return Array.isArray(value) ? value.filter((item) => typeof item === "object" && item !== null) as Record<string, unknown>[] : [];
      } catch {
        return [];
      }
    };
    const legacyCollections = readArray(LEGACY_ORGANIZER_KEYS[0])
      .filter((item) => typeof item.id === "string" && typeof item.name === "string" && Array.isArray(item.resourceIds))
      .map((item) => ({ id: String(item.id), name: String(item.name), resourceIds: (item.resourceIds as unknown[]).filter((id): id is string => typeof id === "string") }));
    const legacyTags = readArray(LEGACY_ORGANIZER_KEYS[1])
      .filter((item) => typeof item.id === "string" && typeof item.name === "string" && Array.isArray(item.resourceIds))
      .map((item) => ({ id: String(item.id), name: String(item.name), resourceIds: (item.resourceIds as unknown[]).filter((id): id is string => typeof id === "string") }));
    const readObject = (key: string): Record<string, string> => {
      try {
        const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? "{}");
        if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
        return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
      } catch {
        return {};
      }
    };
    setCollections((current) => [...current, ...legacyCollections.filter((old) => !current.some((item) => item.name.toLowerCase() === old.name.toLowerCase()))]);
    setCustomTags((current) => [...current, ...legacyTags.filter((old) => !current.some((item) => item.name.toLowerCase() === old.name.toLowerCase()))]);
    setAddedDates((current) => ({ ...readObject(LEGACY_ORGANIZER_KEYS[2]), ...current }));
    setTagColors((current) => ({ ...readObject(LEGACY_ORGANIZER_KEYS[3]), ...current }));
    setBulkMessage("Imported this browser’s saved folders and tags. They will sync to your account.");
  };

  useEffect(() => {
    const next: MemberPreferences = {
      collections,
      customTags,
      addedDates: effectiveAddedDates,
      tagColors,
    };
    void updateMemberPreferences(next).catch(() => {
      setBulkMessage("Your organizer changes could not sync. Please retry.");
    });
  }, [collections, customTags, effectiveAddedDates, tagColors]);

  if (favorites.isLoading) return <LoadingPanel />;
  if (favorites.isError)
    return <Alert>We could not load your favorites right now.</Alert>;

  const resources =
    favorites.data?.items.map(normalizeResource).filter((resource) => resource.id) ??
    [];
  const activeCollection = collections.find(
    (collection) => collection.id === activeId,
  );
  const categoryOptions = Array.from(
    new Map(
      resources
        .filter((resource) => resource.category?.id && resource.category.name)
        .map((resource) => [resource.category!.id, resource.category!.name]),
    ).entries(),
  );
  const tagOptions = Array.from(
    new Map(
      resources
        .flatMap((resource) => resource.tags)
        .map((tag) => [tag.id, tag.name]),
    ).entries(),
  );
  const commonTags = [
    ...tagOptions.map(([id, name]) => ({
      id,
      name,
      count: resources.filter((resource) =>
        resource.tags.some((tag) => tag.id === id),
      ).length,
    })),
    ...customTags.map((tag) => ({
      id: tag.id,
      name: tag.name,
      count: tag.resourceIds.length,
    })),
  ]
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
  const matchesTagFilter = (resource: Resource) => {
    const dropdownMatches = tagFilter.startsWith("custom-")
      ? (customTags
          .find((tag) => tag.id === tagFilter)
          ?.resourceIds.includes(resource.id) ?? false)
      : tagFilter
        ? resource.tags.some((tag) => tag.id === tagFilter)
        : true;
    if (!dropdownMatches) return false;
    if (!chipTagIds.length) return true;
    const chipMatches = chipTagIds.map((id) =>
      id.startsWith("custom-")
        ? (customTags
            .find((tag) => tag.id === id)
            ?.resourceIds.includes(resource.id) ?? false)
        : resource.tags.some((tag) => tag.id === id),
    );
    return tagMatchMode === "all"
      ? chipMatches.every(Boolean)
      : chipMatches.some(Boolean);
  };

  const matchesDateRange = (resource: Resource) => {
    if (!addedFrom && !addedTo) return true;
    const added = effectiveAddedDates[resource.id];
    if (!added) return false;
    const time = new Date(added).getTime();
    if (addedFrom && time < new Date(`${addedFrom}T00:00:00`).getTime())
      return false;
    if (addedTo && time > new Date(`${addedTo}T23:59:59`).getTime())
      return false;
    return true;
  };
  const visibleResources = (
    activeCollection
      ? resources.filter((resource) =>
          activeCollection.resourceIds.includes(resource.id),
        )
      : resources
  ).filter(
    (resource) =>
      (!categoryFilter || resource.category?.id === categoryFilter) &&
      matchesTagFilter(resource) &&
      matchesDateRange(resource) &&
      (!search.trim() ||
        resource.title.toLowerCase().includes(search.trim().toLowerCase()) ||
        resource.description
          .toLowerCase()
          .includes(search.trim().toLowerCase())),
  );
  const allVisibleSelected =
    visibleResources.length > 0 &&
    visibleResources.every((resource) => selectedIds.includes(resource.id));
  const sortedResources = [...visibleResources].sort((a, b) => {
    if (sortKey === "added") {
      return (
        new Date(effectiveAddedDates[b.id] ?? 0).getTime() -
        new Date(effectiveAddedDates[a.id] ?? 0).getTime()
      );
    }

    if (sortKey === "title") {
      return a.title.localeCompare(b.title);
    }

    if (sortKey === "category") {
      return (a.category?.name ?? "").localeCompare(b.category?.name ?? "");
    }

    return 0;
  });

  const createCollection = () => {
    const name = newName.trim();
    if (
      !name ||
      collections.some(
        (collection) => collection.name.toLowerCase() === name.toLowerCase(),
      )
    )
      return;
    const collection: FavoriteCollection = {
      id: `collection-${Date.now()}`,
      name,
      resourceIds: [],
    };
    setCollections((current) => [...current, collection]);
    setActiveId(collection.id);
    setNewName("");
  };
  const moveResource = (resourceId: string, collectionId: string) => {
    setCollections((current) =>
      current
        .map((collection) => ({
          ...collection,
          resourceIds: collection.resourceIds.filter((id) => id !== resourceId),
        }))
        .map((collection) =>
          collection.id === collectionId
            ? {
                ...collection,
                resourceIds: [...collection.resourceIds, resourceId],
              }
            : collection,
        ),
    );
  };
  const deleteCollection = (collectionId: string) => {
    setCollections((current) =>
      current.filter((collection) => collection.id !== collectionId),
    );
    if (activeId === collectionId) setActiveId("all");
  };
  const createCustomTag = () => {
    const name = newTag.trim();
    if (
      !name ||
      customTags.some((tag) => tag.name.toLowerCase() === name.toLowerCase())
    )
      return;
    setCustomTags((current) => [
      ...current,
      { id: `custom-${Date.now()}`, name, resourceIds: [] },
    ]);
    setNewTag("");
  };
  const deleteCustomTag = (tagId: string) => removeTagEverywhere(tagId);
  const removeTagEverywhere = (tagId: string) => {
    if (tagId.startsWith("custom-"))
      setCustomTags((current) => current.filter((tag) => tag.id !== tagId));
    setChipTagIds((current) => current.filter((id) => id !== tagId));
    setTagFilter((current) => (current === tagId ? "" : current));
    setTagColors((current) => {
      const next = { ...current };
      delete next[tagId];
      return next;
    });
  };
  const renameCustomTag = (tagId: string, name: string) => {
    if (!name.trim()) return;
    setCustomTags((current) =>
      current.map((tag) => (tag.id === tagId ? { ...tag, name } : tag)),
    );
  };
  const setTagColor = (tagId: string, color: string) =>
    setTagColors((current) => {
      const next = { ...current };
      if (color) next[tagId] = color;
      else delete next[tagId];
      return next;
    });
  const mergeTags = (sourceId: string, targetId: string) => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    const sourceCustom = sourceId.startsWith("custom-");
    const targetCustom = targetId.startsWith("custom-");
    if (sourceCustom && targetCustom) {
      const source = customTags.find((tag) => tag.id === sourceId);
      setCustomTags((current) =>
        current
          .map((tag) =>
            tag.id === targetId
              ? {
                  ...tag,
                  resourceIds: Array.from(
                    new Set([
                      ...tag.resourceIds,
                      ...(source?.resourceIds ?? []),
                    ]),
                  ),
                }
              : tag,
          )
          .filter((tag) => tag.id !== sourceId),
      );
      setBulkMessage("Tags merged.");
    } else if (!sourceCustom && targetCustom) {
      const ids = resources
        .filter((resource) => resource.tags.some((tag) => tag.id === sourceId))
        .map((resource) => resource.id);
      setCustomTags((current) =>
        current.map((tag) =>
          tag.id === targetId
            ? {
                ...tag,
                resourceIds: Array.from(new Set([...tag.resourceIds, ...ids])),
              }
            : tag,
        ),
      );
      setBulkMessage(
        "Community tag merged into your custom tag. The original community tag stays on the resources because the backend owns it.",
      );
    } else {
      setBulkMessage(
        "Community tags belong to the backend and cannot be merged or deleted here. Merge into one of your custom tags instead.",
      );
      return;
    }
    setChipTagIds((current) =>
      Array.from(
        new Set(current.map((id) => (id === sourceId ? targetId : id))),
      ),
    );
    if (tagFilter === sourceId) setTagFilter(targetId);
    setTagColors((current) => {
      const next = { ...current };
      if (!next[targetId] && next[sourceId]) next[targetId] = next[sourceId];
      delete next[sourceId];
      return next;
    });
  };

  const assignTagToSelected = () => {
    if (!tagTarget || !selectedIds.length) return;
    setCustomTags((current) =>
      current.map((tag) =>
        tag.id === tagTarget
          ? {
              ...tag,
              resourceIds: Array.from(
                new Set([...tag.resourceIds, ...selectedIds]),
              ),
            }
          : tag,
      ),
    );
    setBulkMessage(
      `Tag added to ${selectedIds.length} resource${selectedIds.length === 1 ? "" : "s"}.`,
    );
  };
  const copySelectedLinks = async () => {
    const text = resources
      .filter((resource) => selectedIds.includes(resource.id))
      .map((resource) =>
        resource.url
          ? resource.url
          : `${window.location.origin}/resources/${resource.id}`,
      )
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setBulkMessage(
        `Copied ${selectedIds.length} link${selectedIds.length === 1 ? "" : "s"}.`,
      );
    } catch {
      setBulkMessage("Copy failed. Your browser blocked clipboard access.");
    }
  };
  const exportSelectedList = () => {
    const rows = resources
      .filter((resource) => selectedIds.includes(resource.id))
      .map((resource) => ({
        title: resource.title,
        category: resource.category?.name ?? "",
        type: resource.type,
        url:
          resource.url ?? `${window.location.origin}/resources/${resource.id}`,
      }));
    const csvValue = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const content = [
      LIST_HEADER,
      ...rows.map((row) => [row.title, row.category, row.type, row.url]),
    ]
      .map((row) => row.map(csvValue).join(","))
      .join("\n");
    const blob = new Blob([content], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "resourcehub-selection.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    setBulkMessage(
      `Exported ${rows.length} resource${rows.length === 1 ? "" : "s"} to CSV.`,
    );
  };
  const toggleSelected = (resourceId: string) =>
    setSelectedIds((current) =>
      current.includes(resourceId)
        ? current.filter((id) => id !== resourceId)
        : [...current, resourceId],
    );
  const toggleAllVisible = () =>
    setSelectedIds((current) =>
      allVisibleSelected
        ? current.filter(
            (id) => !visibleResources.some((resource) => resource.id === id),
          )
        : Array.from(
            new Set([
              ...current,
              ...visibleResources.map((resource) => resource.id),
            ]),
          ),
    );
  const exportCollections = (format: "json" | "text" | "csv") => {
    const resourceMap = new Map(
      resources.map((resource) => [resource.id, resource]),
    );
    const exported = collections.map((collection) => ({
      name: collection.name,
      resources: collection.resourceIds
        .map((id) => resourceMap.get(id))
        .filter(Boolean)
        .map((resource) => ({
          id: resource?.id,
          title: resource?.title,
          type: resource?.type,
          category: resource?.category?.name,
          url: resource?.url,
        })),
    }));
    const unsorted = resources
      .filter(
        (resource) =>
          !collections.some((collection) =>
            collection.resourceIds.includes(resource.id),
          ),
      )
      .map((resource) => ({
        id: resource.id,
        title: resource.title,
        type: resource.type,
        category: resource.category?.name,
        url: resource.url,
      }));
    const csvValue = (value: unknown) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csvRows = [
      ["collection", "resourceId", "title", "type", "category", "url"],
      ...exported.flatMap((collection) =>
        collection.resources.map((resource) => [
          collection.name,
          resource.id,
          resource.title,
          resource.type,
          resource.category,
          resource.url,
        ]),
      ),
      ...unsorted.map((resource) => [
        "Unsorted",
        resource.id,
        resource.title,
        resource.type,
        resource.category,
        resource.url,
      ]),
    ];
    const content =
      format === "json"
        ? JSON.stringify(
            {
              exportedAt: new Date().toISOString(),
              collections: exported,
              unsorted,
            },
            null,
            2,
          )
        : format === "csv"
          ? csvRows.map((row) => row.map(csvValue).join(",")).join("\n")
          : [
              "ResourceHub favorites",
              "",
              ...exported.map(
                (collection) =>
                  `${collection.name}\n${collection.resources.map((resource) => `- ${resource.title}${resource.url ? ` — ${resource.url}` : ""}`).join("\n") || "- Empty"}`,
              ),
              "",
              `Unsorted\n${unsorted.map((resource) => `- ${resource.title}${resource.url ? ` — ${resource.url}` : ""}`).join("\n") || "- Empty"}`,
            ].join("\n\n");
    const blob = new Blob([content], {
      type:
        format === "json"
          ? "application/json"
          : format === "csv"
            ? "text/csv"
            : "text/plain",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `resourcehub-favorites.${format === "json" ? "json" : format === "csv" ? "csv" : "txt"}`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const importCollections = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const validIds = new Set(resources.map((resource) => resource.id));
    const resourceByTitle = new Map(
      resources.map((resource) => [resource.title.toLowerCase(), resource.id]),
    );
    const resourceByUrl = new Map(
      resources
        .filter((resource) => resource.url)
        .map((resource) => [resource.url as string, resource.id]),
    );
    const incoming: Array<{ name: string; resourceIds: string[] }> = [];
    try {
      const parsed: unknown = JSON.parse(text);
      const source =
        typeof parsed === "object" &&
        parsed !== null &&
        Array.isArray((parsed as Record<string, unknown>).collections)
          ? (parsed as Record<string, unknown>).collections
          : [];
      if (Array.isArray(source))
        source.forEach((item) => {
          if (typeof item !== "object" || item === null) return;
          const record = item as Record<string, unknown>;
          const ids = Array.isArray(record.resourceIds)
            ? record.resourceIds.filter(
                (id): id is string => typeof id === "string",
              )
            : Array.isArray(record.resources)
              ? record.resources
                  .map((resource) =>
                    typeof resource === "object" && resource !== null
                      ? (resource as Record<string, unknown>).id
                      : undefined,
                  )
                  .filter((id): id is string => typeof id === "string")
              : [];
          incoming.push({
            name:
              typeof record.name === "string"
                ? record.name
                : "Imported collection",
            resourceIds: ids.filter((id) => validIds.has(id)),
          });
        });
    } catch {
      let current: { name: string; resourceIds: string[] } | null = null;
      text.split(/\r?\n/).forEach((line) => {
        const value = line.trim();
        if (!value || value === "ResourceHub favorites" || value === "Unsorted")
          return;
        if (value.startsWith("- ")) {
          const item = value.slice(2);
          const [title, url] = item.split(" — ");
          const id =
            (url && resourceByUrl.get(url)) ??
            resourceByTitle.get(title.toLowerCase());
          if (id && current && !current.resourceIds.includes(id))
            current.resourceIds.push(id);
        } else {
          current = { name: value, resourceIds: [] };
          incoming.push(current);
        }
      });
    }
    if (!incoming.length)
      setImportMessage("No matching collections were found in that file.");
    else {
      setCollections((current) => {
        const merged = [...current];
        incoming.forEach((item) => {
          const existing = merged.find(
            (collection) =>
              collection.name.toLowerCase() === item.name.toLowerCase(),
          );
          if (existing)
            existing.resourceIds = Array.from(
              new Set([...existing.resourceIds, ...item.resourceIds]),
            );
          else
            merged.push({
              id: `collection-${Date.now()}-${merged.length}`,
              name: item.name,
              resourceIds: item.resourceIds,
            });
        });
        return merged;
      });
      setImportMessage(
        `Imported ${incoming.length} collection${incoming.length === 1 ? "" : "s"}.`,
      );
    }
    event.target.value = "";
  };

  return (
    <>
      <section>
        <div className="mb-6">
          <h2 className="font-display text-2xl font-extrabold tracking-tight">
            Favorite collections
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Group your saved resources into folders and tags that sync with your account.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <input
              ref={importInputRef}
              type="file"
              accept=".json,.txt,application/json,text/plain"
              className="sr-only"
              onChange={importCollections}
            />
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="secondary" size="sm" />}
              >
                <Upload size={14} /> Import <ChevronDown size={14} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-52">
                <DropdownMenuLabel>Import favorites</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {hasLegacyOrganizer && (
                  <DropdownMenuItem onClick={importLegacyOrganizer}>
                    Import this browser’s organizer
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => importInputRef.current?.click()}>
                  Import JSON or text file
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="secondary" size="sm" />}
              >
                <Download size={14} /> Export <ChevronDown size={14} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-44">
                <DropdownMenuLabel>Export favorites</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => exportCollections("json")}>
                  Export as JSON
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportCollections("text")}>
                  Export as text
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportCollections("csv")}>
                  Export as CSV
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {importMessage && (
            <p className="mt-2 text-xs font-semibold text-sky-600">
              {importMessage}
            </p>
          )}
          {bulkMessage && (
            <p className="mt-2 text-xs font-semibold text-sky-600">
              {bulkMessage}
            </p>
          )}
        </div>
        <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
          <aside className="rounded-2xl border border-slate-200 bg-white p-3">
            <button
              type="button"
              onClick={() => setActiveId("all")}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${activeId === "all" ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-slate-50"}`}
            >
              <Folder size={16} /> All favorites{" "}
              <span className="ml-auto text-xs opacity-60">
                {favorites.data?.total ?? resources.length}
              </span>
            </button>
            <div className="mt-2 grid gap-1">
              {collections.map((collection) => (
                <div
                  key={collection.id}
                  className="group flex items-center gap-1"
                >
                  <button
                    type="button"
                    onClick={() => setActiveId(collection.id)}
                    className={`flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${activeId === collection.id ? "bg-sky-50 text-sky-700" : "text-slate-600 hover:bg-slate-50"}`}
                  >
                    <Folder size={16} />
                    <span className="truncate">{collection.name}</span>
                    <span className="ml-auto text-xs opacity-60">
                      {collection.resourceIds.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCollection(collection.id)}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 focus-visible:opacity-100"
                    aria-label={`Delete ${collection.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-4 border-t border-slate-100 pt-4">
              <div className="flex gap-2">
                <Input
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  placeholder="New folder"
                  aria-label="New collection name"
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      createCollection();
                    }
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={createCollection}
                  disabled={!newName.trim()}
                  aria-label="Create collection"
                >
                  <Plus size={16} />
                </Button>
              </div>
            </div>
          </aside>
          <div className="min-w-0">
            {commonTags.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                  Quick tags
                </span>
                {commonTags.map((tag) => {
                  const color = tagColors[tag.id];
                  const active = chipTagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => {
                        setChipTagIds((current) =>
                          current.includes(tag.id)
                            ? current.filter((id) => id !== tag.id)
                            : [...current, tag.id],
                        );
                        setSelectedIds([]);
                      }}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${active ? "border-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-sky-300 hover:text-sky-700"}`}
                      style={
                        active
                          ? {
                              backgroundColor: color ?? "#0f172a",
                              borderColor: color ?? "#0f172a",
                            }
                          : color
                            ? { borderColor: color, color }
                            : undefined
                      }
                      aria-pressed={active}
                    >
                      #{tag.name}
                      <span className="ml-1 opacity-60">{tag.count}</span>
                    </button>
                  );
                })}
                {chipTagIds.length > 1 && (
                  <span className="flex items-center gap-1 rounded-full border border-slate-200 bg-white p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setTagMatchMode("any");
                        setSelectedIds([]);
                      }}
                      className={`rounded-full px-2.5 py-1 transition ${tagMatchMode === "any" ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-slate-50"}`}
                      aria-pressed={tagMatchMode === "any"}
                    >
                      Any
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTagMatchMode("all");
                        setSelectedIds([]);
                      }}
                      className={`rounded-full px-2.5 py-1 transition ${tagMatchMode === "all" ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-slate-50"}`}
                      aria-pressed={tagMatchMode === "all"}
                    >
                      All
                    </button>
                  </span>
                )}
                {chipTagIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setChipTagIds([]);
                      setSelectedIds([]);
                    }}
                    className="text-xs font-semibold text-slate-400 transition hover:text-rose-600"
                  >
                    Clear tags
                  </button>
                )}
              </div>
            )}
            <div className="mb-4">
              <Input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setSelectedIds([]);
                }}
                placeholder="Search saved resources by title or keyword"
                aria-label="Search saved resources"
              />
            </div>
            <div className="mb-4 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="favorites-category-filter"
                  className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400"
                >
                  Filter by category
                </label>
                <Select
                  id="favorites-category-filter"
                  className="mt-2"
                  value={categoryFilter}
                  onChange={(event) => {
                    setCategoryFilter(event.target.value);
                    setSelectedIds([]);
                  }}
                  aria-label="Filter favorites by category"
                >
                  <option value="">All categories</option>
                  {categoryOptions.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label
                  htmlFor="favorites-tag-filter"
                  className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400"
                >
                  Filter by tag
                </label>
                <Select
                  id="favorites-tag-filter"
                  className="mt-2"
                  value={tagFilter}
                  onChange={(event) => {
                    setTagFilter(event.target.value);
                    setSelectedIds([]);
                  }}
                  aria-label="Filter favorites by tag"
                >
                  <option value="">All tags</option>
                  {tagOptions.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                  {customTags.map((tag) => (
                    <option key={tag.id} value={tag.id}>
                      #{tag.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label
                  htmlFor="favorites-from"
                  className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400"
                >
                  Added from
                </label>
                <Input
                  id="favorites-from"
                  type="date"
                  className="mt-2"
                  value={addedFrom}
                  onChange={(event) => {
                    setAddedFrom(event.target.value);
                    setSelectedIds([]);
                  }}
                  aria-label="Favorites added from date"
                />
              </div>
              <div>
                <label
                  htmlFor="favorites-to"
                  className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400"
                >
                  Added to
                </label>
                <Input
                  id="favorites-to"
                  type="date"
                  className="mt-2"
                  value={addedTo}
                  onChange={(event) => {
                    setAddedTo(event.target.value);
                    setSelectedIds([]);
                  }}
                  aria-label="Favorites added to date"
                />
              </div>
            </div>
            <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
              <label
                htmlFor="favorites-sort"
                className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400"
              >
                Sort favorites
              </label>
              <Select
                id="favorites-sort"
                className="w-full max-w-52"
                value={sortKey}
                onChange={(event) => setSortKey(event.target.value)}
                aria-label="Sort favorites"
              >
                <option value="added">Date added</option>
                <option value="title">Title</option>
                <option value="category">Category</option>
              </Select>
            </div>
            <div className="mb-4 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setTagsOpen((open) => !open)}
                aria-expanded={tagsOpen}
              >
                <Tags size={14} /> Manage tags
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setManagerOpen(true)}
              >
                <Settings2 size={14} /> Tag manager
              </Button>
            </div>
            {tagsOpen && (
              <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-sm font-semibold text-slate-700">
                  Your custom tags
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Custom tags sync with your account. Select resources below, then
                  assign a tag from the selection bar.
                </p>
                {customTags.length ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {customTags.map((tag) => (
                      <span
                        key={tag.id}
                        className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600"
                      >
                        #{tag.name}
                        <button
                          type="button"
                          onClick={() => deleteCustomTag(tag.id)}
                          className="text-slate-400 transition hover:text-rose-600"
                          aria-label={`Delete tag ${tag.name}`}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-slate-500">
                    No custom tags yet.
                  </p>
                )}
                <div className="mt-4 flex gap-2">
                  <Input
                    value={newTag}
                    onChange={(event) => setNewTag(event.target.value)}
                    placeholder="New tag name"
                    aria-label="New tag name"
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        createCustomTag();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={createCustomTag}
                    disabled={!newTag.trim()}
                    aria-label="Create tag"
                  >
                    <Plus size={16} />
                  </Button>
                </div>
              </div>
            )}
            {selectedIds.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4">
                <p className="text-sm font-semibold text-sky-800">
                  {selectedIds.length} selected
                </p>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => bulkRemove.mutate(selectedIds)}
                  loading={bulkRemove.isPending}
                >
                  <Trash2 size={14} /> Remove from favorites
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void copySelectedLinks()}
                >
                  Copy link
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={exportSelectedList}
                >
                  <Download size={14} /> Export list
                </Button>
                <div className="flex items-center gap-2">
                  <Select
                    className="h-9 w-44 text-sm"
                    value={tagTarget}
                    onChange={(event) => setTagTarget(event.target.value)}
                    aria-label="Choose a tag to assign"
                  >
                    <option value="">Assign a tag…</option>
                    {customTags.map((tag) => (
                      <option key={tag.id} value={tag.id}>
                        #{tag.name}
                      </option>
                    ))}
                  </Select>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={assignTagToSelected}
                    disabled={!tagTarget}
                  >
                    Apply tag
                  </Button>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedIds([])}
                >
                  <X size={14} /> Clear selection
                </Button>
              </div>
            )}
            {sortedResources.length ? (
              <div className="grid gap-3">
                <label className="flex w-fit items-center gap-2 text-sm font-semibold text-slate-600">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleAllVisible}
                    className="h-4 w-4 rounded border-slate-300"
                    aria-label="Select all visible"
                  />{" "}
                  Select all visible
                </label>
                {sortedResources.map((resource) => (
                  <FavoriteResourceRow
                    key={resource.id}
                    resource={resource}
                    collections={collections}
                    onMove={moveResource}
                    selected={selectedIds.includes(resource.id)}
                    onToggle={() => toggleSelected(resource.id)}
                    highlight={search}
                    tagColors={tagColors}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title={
                  activeCollection
                    ? `Nothing in ${activeCollection.name}`
                    : categoryFilter || tagFilter || addedFrom || addedTo
                      ? "No matches"
                      : "No favorites yet"
                }
                description={
                  activeCollection
                    ? "Move saved resources into this folder using the organizer beside each item."
                    : categoryFilter || tagFilter || addedFrom || addedTo
                      ? "No saved resources match the selected filters."
                      : "Save resources from their detail page and they will appear here."
                }
              />
            )}
            <PaginationControls
              page={favorites.data?.page ?? page}
              totalPages={favorites.data?.totalPages ?? 1}
              total={favorites.data?.total ?? 0}
              limit={favorites.data?.limit ?? 20}
              onPageChange={setPage}
            />
          </div>
        </div>
      </section>
      {managerOpen && (
        <TagManagerDialog
          allTags={[
            ...tagOptions.map(([id, name]) => ({ id, name, custom: false })),
            ...customTags.map((tag) => ({
              id: tag.id,
              name: tag.name,
              custom: true,
            })),
          ]}
          tagColors={tagColors}
          onRename={renameCustomTag}
          onDelete={removeTagEverywhere}
          onMerge={mergeTags}
          onColor={setTagColor}
          onClose={() => setManagerOpen(false)}
        />
      )}
    </>
  );
}

function FavoriteResourceRow({
  resource,
  collections,
  onMove,
  selected,
  onToggle,
  highlight = "",
  tagColors = {},
}: {
  resource: Resource;
  collections: FavoriteCollection[];
  onMove: (resourceId: string, collectionId: string) => void;
  selected: boolean;
  onToggle: () => void;
  highlight?: string;
  tagColors?: Record<string, string>;
}) {
  const currentCollection = collections.find((collection) =>
    collection.resourceIds.includes(resource.id),
  );
  return (
    <div className="grid gap-2 sm:grid-cols-[auto_minmax(0,1fr)_170px] sm:items-center">
      <input
        type="checkbox"
        checked={selected}
        onChange={onToggle}
        className="h-4 w-4 justify-self-start rounded border-slate-300"
        aria-label={`Select ${resource.title}`}
      />
      <ResourceRow
        resource={resource}
        highlight={highlight}
        tagColors={tagColors}
      />
      <Select
        value={currentCollection?.id ?? "all"}
        onChange={(event) => onMove(resource.id, event.target.value)}
        aria-label={`Organize ${resource.title}`}
      >
        <option value="all">Unsorted</option>
        {collections.map((collection) => (
          <option key={collection.id} value={collection.id}>
            {collection.name}
          </option>
        ))}
      </Select>
    </div>
  );
}

function LoadingPanel() {
  return (
    <div className="grid place-items-center rounded-2xl border border-slate-200 bg-white py-20">
      <Spinner />
    </div>
  );
}

function TagManagerDialog({
  allTags,
  tagColors,
  onRename,
  onDelete,
  onMerge,
  onColor,
  onClose,
}: {
  allTags: Array<{ id: string; name: string; custom: boolean }>;
  tagColors: Record<string, string>;
  onRename: (tagId: string, name: string) => void;
  onDelete: (tagId: string) => void;
  onMerge: (sourceId: string, targetId: string) => void;
  onColor: (tagId: string, color: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tag-manager-title"
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2
              id="tag-manager-title"
              className="font-display text-xl font-bold"
            >
              Tag manager
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Rename, color, merge, or remove tags across all your saved
              favorites.
            </p>
          </div>
          <button
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Close tag manager"
          >
            <X size={17} />
          </button>
        </div>
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
          Tags shown to everyone (from the community library) can only be
          recolored here — renaming, deleting, and merging apply to your own
          custom tags. To act on a community tag, merge it into one of your
          custom tags.
        </p>
        <div className="mt-4 grid gap-3">
          {allTags.map((tag) => (
            <div
              key={tag.id}
              className="rounded-xl border border-slate-200 p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-800">
                  #{tag.name}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${tag.custom ? "bg-sky-50 text-sky-700" : "bg-slate-100 text-slate-500"}`}
                >
                  {tag.custom ? "Custom" : "Community"}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {tag.custom && (
                  <Input
                    className="h-9 w-44 text-sm"
                    defaultValue={tag.name}
                    aria-label={`Rename ${tag.name}`}
                    onBlur={(event) => onRename(tag.id, event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        onRename(
                          tag.id,
                          (event.target as HTMLInputElement).value,
                        );
                        event.currentTarget.blur();
                      }
                    }}
                  />
                )}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onColor(tag.id, "")}
                    className={`h-6 w-6 rounded-full border border-slate-300 text-[9px] font-bold text-slate-500 ${tagColors[tag.id] ? "" : "bg-slate-950/5 ring-2 ring-slate-900"}`}
                    aria-label={`Clear color for ${tag.name}`}
                  >
                    A
                  </button>
                  {TAG_COLORS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => onColor(tag.id, option.value)}
                      className={`h-6 w-6 rounded-full border border-white shadow-sm ring-2 ${tagColors[tag.id] === option.value ? "ring-slate-900" : "ring-transparent"}`}
                      style={{ backgroundColor: option.value }}
                      aria-label={`Set ${tag.name} color to ${option.label}`}
                    />
                  ))}
                </div>
                {tag.custom && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(tag.id)}
                  >
                    <Trash2 size={13} /> Delete
                  </Button>
                )}
              </div>
              {allTags.length > 1 && (
                <div className="mt-2 flex items-center gap-2">
                  <Select
                    className="h-9 w-48 text-sm"
                    defaultValue=""
                    aria-label={`Merge ${tag.name} into`}
                    onChange={(event) => {
                      onMerge(tag.id, event.target.value);
                      event.target.value = "";
                    }}
                  >
                    <option value="">Merge “{tag.name}” into…</option>
                    {allTags
                      .filter((other) => other.id !== tag.id)
                      .map((other) => (
                        <option key={other.id} value={other.id}>
                          #{other.name}
                        </option>
                      ))}
                  </Select>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
