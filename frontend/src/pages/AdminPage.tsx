import { useState } from "react";
import {
  BarChart3,
  FolderCog,
  Search,
  Shield,
  UserCheck,
  UserCog,
  UserRound,
  UserX,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createAdminCategory,
  deactivateAdminCategory,
  getAdminCategories,
  getAdminStats,
  getAdminUsers,
  getMe,
  updateAdminUser,
  updateAdminCategory,
  type Role,
} from "@/lib/api";
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Select,
  Spinner,
  Textarea,
} from "@/components/ui";
import { PageFrame, RequireAuth } from "@/components/layout";

export function AdminPage() {
  const me = useQuery({ queryKey: ["me"], queryFn: getMe });
  return (
    <PageFrame>
      <RequireAuth>
        {me.data?.role === "ADMIN" ? (
          <AdminWorkspace />
        ) : (
          <div className="mx-auto max-w-lg px-5 py-24 text-center">
            <h1 className="font-display text-3xl font-extrabold">
              Admin access required
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              This workspace is only available to platform administrators.
            </p>
          </div>
        )}
      </RequireAuth>
    </PageFrame>
  );
}

function AdminWorkspace() {
  const [tab, setTab] = useState<"overview" | "members" | "categories">(
    "overview",
  );
  const items = [
    { key: "overview", label: "Platform overview", icon: BarChart3 },
    { key: "members", label: "Members & roles", icon: UserCog },
    { key: "categories", label: "Categories", icon: FolderCog },
  ];
  return (
    <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-16">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-sky-600">
            <Shield size={14} /> Administration
          </div>
          <h1 className="font-display text-4xl font-extrabold tracking-[-0.05em]">
            Platform control center.
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            Manage the people, collections, and activity that keep ResourceHub
            healthy.
          </p>
        </div>
        <Badge tone="rose">Admin</Badge>
      </div>
      <div className="mt-10 grid gap-8 lg:grid-cols-[220px_1fr]">
        <aside className="flex gap-1 overflow-x-auto pb-1 lg:grid lg:content-start">
          {items.map((item) => (
            <button
              key={item.key}
              onClick={() => setTab(item.key as typeof tab)}
              className={`flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-semibold transition ${tab === item.key ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-white hover:text-slate-950"}`}
            >
              <item.icon size={16} /> {item.label}
            </button>
          ))}
        </aside>
        {tab === "overview" && <AdminOverview />}
        {tab === "members" && <Members />}
        {tab === "categories" && <Categories />}
      </div>
    </main>
  );
}

function AdminOverview() {
  const stats = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: getAdminStats,
  });
  if (stats.isLoading) return <Loading />;
  if (stats.isError)
    return <Alert>Platform statistics could not be loaded.</Alert>;
  const data = stats.data ?? {};
  const users = (data.users ?? {}) as Record<string, unknown>;
  const resources = (data.resources ?? {}) as Record<string, unknown>;
  const categories = (data.categories ?? {}) as Record<string, unknown>;
  const reports = (data.reports ?? {}) as Record<string, unknown>;
  const userRoles = (users.byRole ?? {}) as Record<string, unknown>;
  const resourceStatuses = (resources.byStatus ?? {}) as Record<string, unknown>;
  const reportStatuses = (reports.byStatus ?? {}) as Record<string, unknown>;
  const entries = [
    ["Total users", users.total],
    ...Object.entries(userRoles).map(([key, value]) => [`Users · ${key}`, value]),
    ["Total resources", resources.total],
    ...Object.entries(resourceStatuses).map(([key, value]) => [`Resources · ${key}`, value]),
    ["Total categories", categories.total],
    ["Active categories", categories.active],
    ["Inactive categories", categories.inactive],
    ["Total reports", reports.total],
    ...Object.entries(reportStatuses).map(([key, value]) => [`Reports · ${key}`, value]),
    ["Favorites", data.favorites],
    ["Downloads", data.downloads],
  ].filter((entry): entry is [string, number] => typeof entry[1] === "number");
  return (
    <section className="min-w-0">
      <div className="mb-6">
        <h2 className="font-display text-2xl font-extrabold">
          Platform overview
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Live counts from the ResourceHub administration service.
        </p>
      </div>
      {entries.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map(([key, value], index) => (
            <div
              key={key}
              className="rounded-2xl border border-slate-200 bg-white p-5"
            >
              <span
                className={`grid h-10 w-10 place-items-center rounded-xl ${index % 2 ? "bg-amber-50 text-amber-600" : "bg-sky-50 text-sky-600"}`}
              >
                <BarChart3 size={18} />
              </span>
              <p className="mt-6 font-display text-3xl font-extrabold tracking-tight">
                {value.toLocaleString()}
              </p>
              <p className="mt-1 text-sm capitalize text-slate-500">
                {key}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No platform counts returned"
          description="Once the admin statistics endpoint returns counts, they will be presented here."
        />
      )}
    </section>
  );
}

function Members() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [banTarget, setBanTarget] = useState<{ id: string; name: string } | null>(null);
  const [banReason, setBanReason] = useState("");
  const [mutationError, setMutationError] = useState("");
  const queryClient = useQueryClient();
  const users = useQuery({
    queryKey: ["admin", "users", query],
    queryFn: () => getAdminUsers(query),
  });
  const mutation = useMutation({
    mutationFn: ({
      id,
      values,
    }: {
      id: string;
      values: { role: Role } | { banned: false } | { banned: true; reason: string };
    }) => updateAdminUser(id, values),
    onSuccess: async () => {
      setMutationError("");
      setBanTarget(null);
      setBanReason("");
      await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (value) =>
      setMutationError(value instanceof Error ? value.message : "The account update could not be saved."),
  });
  return (
    <section className="min-w-0">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-2xl font-extrabold">
            Members & roles
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Keep access levels accurate and respond to account issues.
          </p>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setQuery(search);
          }}
          className="flex gap-2"
        >
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-3 text-slate-400"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search members"
              className="pl-9"
            />
          </div>
          <Button type="submit">Search</Button>
        </form>
      </div>
      {users.isLoading ? (
        <Loading />
      ) : users.isError ? (
        <Alert>Members could not be loaded.</Alert>
      ) : users.data?.length ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {mutationError && <div className="p-4"><Alert>{mutationError}</Alert></div>}
          <div className="hidden grid-cols-[1fr_150px_110px_100px] gap-4 border-b border-slate-100 px-5 py-3 text-xs font-bold uppercase tracking-[0.1em] text-slate-400 sm:grid">
            <span>Member</span>
            <span>Role</span>
            <span>Status</span>
            <span>Actions</span>
          </div>
          {users.data.map((item, index) => {
            const record =
              typeof item === "object" && item !== null
                ? (item as Record<string, unknown>)
                : {};
            const id = String(record.id ?? index);
            const name = String(
              record.name ?? record.email ?? "Unknown member",
            );
            const role = String(record.role ?? "USER");
            const banned = Boolean(record.banned ?? record.isBanned);
            return (
              <div
                key={id}
                className="grid gap-3 border-b border-slate-100 px-5 py-4 last:border-0 sm:grid-cols-[1fr_150px_110px_100px] sm:items-center sm:gap-4"
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-slate-600">
                    <UserRound size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-slate-800">
                      {name}
                    </span>
                    <span className="block truncate text-xs text-slate-400">
                      {String(record.email ?? "")}
                    </span>
                  </span>
                </div>
                <Select
                  value={role}
                  disabled={mutation.isPending}
                  onChange={(event) =>
                    mutation.mutate({
                      id,
                      values: { role: event.target.value as Role },
                    })
                  }
                  aria-label={`Role for ${name}`}
                >
                  <option value="USER">User</option>
                  <option value="MODERATOR">Moderator</option>
                  <option value="ADMIN">Admin</option>
                </Select>
                <Badge tone={banned ? "rose" : "mint"}>
                  {banned ? "Banned" : "Active"}
                </Badge>
                <Button
                  variant={banned ? "secondary" : "danger"}
                  size="sm"
                  onClick={() => {
                    setMutationError("");
                    if (banned) {
                      mutation.mutate({ id, values: { banned: false } });
                    } else {
                      setBanTarget({ id, name });
                      setBanReason("");
                    }
                  }}
                  loading={mutation.isPending}
                >
                  {banned ? (
                    <>
                      <UserCheck size={14} /> Unban
                    </>
                  ) : (
                    <>
                      <UserX size={14} /> Ban
                    </>
                  )}
                </Button>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No members found"
          description="Try a different search term."
        />
      )}
      {banTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-5">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ban-member-title"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 id="ban-member-title" className="font-display text-xl font-bold">
              Ban {banTarget.name}?
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Enter a reason for the account action. The backend requires this for bans.
            </p>
            <Field label="Reason" hint="3 to 500 characters">
              <Textarea
                value={banReason}
                onChange={(event) => setBanReason(event.target.value)}
                minLength={3}
                maxLength={500}
                placeholder="Explain why this account is being banned."
              />
            </Field>
            {mutationError && <div className="mt-4"><Alert>{mutationError}</Alert></div>}
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setBanTarget(null)}>Cancel</Button>
              <Button
                variant="danger"
                disabled={banReason.trim().length < 3}
                loading={mutation.isPending}
                onClick={() => mutation.mutate({
                  id: banTarget.id,
                  values: { banned: true, reason: banReason.trim() },
                })}
              >
                <UserX size={14} /> Confirm ban
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function Categories() {
  const queryClient = useQueryClient();
  const categories = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: getAdminCategories,
  });
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const categoryMutation = useMutation({
    mutationFn: async (input: { id: string; action: "save" | "toggle" }) => {
      const category = categories.data?.find((item) => item.id === input.id);
      if (!category) throw new Error("Category not found.");
      if (input.action === "toggle" && category.isActive)
        return deactivateAdminCategory(category.id);
      return updateAdminCategory(category.id, input.action === "toggle"
        ? { isActive: true }
        : { name: editName, description: editDescription });
    },
    onSuccess: async () => {
      setEditingId(null);
      setError("");
      await queryClient.invalidateQueries({ queryKey: ["admin", "categories"] });
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (value) => setError(value instanceof Error ? value.message : "Category update failed."),
  });
  const mutation = useMutation({
    mutationFn: () => createAdminCategory({ name, description }),
    onSuccess: async () => {
      setName("");
      setDescription("");
      setError("");
      await queryClient.invalidateQueries({
        queryKey: ["admin", "categories"],
      });
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (value) =>
      setError(
        value instanceof Error
          ? value.message
          : "The category could not be created.",
      ),
  });
  return (
    <section className="min-w-0">
      <div className="mb-6">
        <h2 className="font-display text-2xl font-extrabold">Categories</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Create clear collections so members can find what they need.
        </p>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div>
          {categories.isLoading ? (
            <Loading />
          ) : categories.isError ? (
            <Alert>Categories could not be loaded.</Alert>
          ) : categories.data?.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {categories.data.map((category) => (
                <div
                  key={category.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-lg font-bold">
                      {category.name}
                    </h3>
                    <Badge tone="sky">{category.resourceCount ?? "—"}</Badge>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {category.description || "No description provided."}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <Badge tone={category.isActive ? "mint" : "neutral"}>
                      {category.isActive ? "Active" : "Inactive"}
                    </Badge>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setEditingId(category.id);
                          setEditName(category.name);
                          setEditDescription(category.description ?? "");
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant={category.isActive ? "ghost" : "secondary"}
                        loading={categoryMutation.isPending && categoryMutation.variables?.id === category.id}
                        onClick={() => categoryMutation.mutate({ id: category.id, action: "toggle" })}
                      >
                        {category.isActive ? "Deactivate" : "Reactivate"}
                      </Button>
                    </div>
                  </div>
                  {editingId === category.id && (
                    <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4">
                      <Field label="Category name">
                        <Input value={editName} onChange={(event) => setEditName(event.target.value)} />
                      </Field>
                      <Field label="Description">
                        <Textarea value={editDescription} onChange={(event) => setEditDescription(event.target.value)} />
                      </Field>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
                        <Button size="sm" loading={categoryMutation.isPending} disabled={editName.trim().length < 2} onClick={() => categoryMutation.mutate({ id: category.id, action: "save" })}>Save changes</Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No categories yet"
              description="Create the first collection for your community."
            />
          )}
          {error && <div className="mt-3"><Alert>{error}</Alert></div>}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-display text-lg font-bold">New category</h3>
          <div className="mt-5 grid gap-4">
            <Field label="Name">
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Guides"
              />
            </Field>
            <Field label="Description">
              <Textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What belongs here?"
              />
            </Field>
            {error && <Alert>{error}</Alert>}
            <Button
              onClick={() => mutation.mutate()}
              disabled={!name.trim()}
              loading={mutation.isPending}
            >
              Create category
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
function Loading() {
  return (
    <div className="grid min-h-40 place-items-center rounded-2xl border border-slate-200 bg-white">
      <Spinner />
    </div>
  );
}
