import { useState } from "react";
import {
  Bookmark,
  Clock3,
  FileUp,
  Flag,
  LayoutDashboard,
  Save,
  UserRound,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import {
  getMemberCollection,
  getMe,
  normalizeResource,
  authApi,
  updateMe,
  type CurrentUser,
} from "@/lib/api";
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Spinner,
} from "@/components/ui";
import { PageFrame, RequireAuth } from "@/components/layout";
import { ResourceRow } from "@/components/resource-card";
import { FavoriteCollections } from "@/components/favorite-collections";
import { PaginationControls } from "@/components/pagination-controls";
import { formatDate } from "@/lib/utils";

const tabs = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "uploads", label: "My uploads", icon: FileUp },
  { key: "favorites", label: "Favorites", icon: Bookmark },
  { key: "downloads", label: "History", icon: Clock3 },
  { key: "reports", label: "Reports", icon: Flag },
  { key: "profile", label: "Profile", icon: UserRound },
];

export function MemberPage() {
  const [params, setParams] = useSearchParams();
  const active = params.get("tab") ?? "overview";
  const me = useQuery({ queryKey: ["me"], queryFn: getMe });
  return (
    <PageFrame>
      <RequireAuth>
        {me.data ? (
          <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-16">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-sky-600">
                  Your ResourceHub
                </div>
                <h1 className="mt-3 font-display text-4xl font-extrabold tracking-[-0.05em]">
                  Hi, {me.data.name?.split(" ")[0] || "member"}.
                </h1>
                <p className="mt-3 text-sm leading-6 text-slate-500">
                  Keep track of what you have shared, saved, and found useful.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="sky">{me.data.role}</Badge>
                {me.data.badges?.map((badge) => (
                  <Badge key={badge} tone="neutral">
                    {badge}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="mt-10 grid gap-8 lg:grid-cols-[220px_1fr]">
              <aside className="flex gap-1 overflow-x-auto pb-1 lg:grid lg:content-start lg:gap-1">
                {tabs.map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setParams({ tab: tab.key })}
                    className={`flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-semibold transition ${active === tab.key ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-white hover:text-slate-950"}`}
                  >
                    <tab.icon size={16} /> {tab.label}
                  </button>
                ))}
              </aside>
              <section className="min-w-0">
                {active === "overview" && <Overview />}
                {active === "profile" && <Profile user={me.data} />}
                {active === "uploads" && <Collection tab="uploads" />}
                {active === "favorites" && <FavoriteCollections />}
                {active === "downloads" && <History />}
                {active === "reports" && <Reports />}
              </section>
            </div>
          </main>
        ) : null}
      </RequireAuth>
    </PageFrame>
  );
}

function Overview() {
  const uploads = useQuery({
    queryKey: ["member", "uploads"],
    queryFn: () => getMemberCollection("/api/me/uploads", 1, 1),
  });
  const favorites = useQuery({
    queryKey: ["member", "favorites"],
    queryFn: () => getMemberCollection("/api/me/favorites", 1, 1),
  });
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Stat icon={FileUp} label="My uploads" value={uploads.data?.total} />
        <Stat
          icon={Bookmark}
          label="Saved favorites"
          value={favorites.data?.total}
        />
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-xl font-bold">A useful next step</h2>
        <p className="mt-2 max-w-lg text-sm leading-6 text-slate-500">
          Your dashboard is the quiet corner of the library. Start by saving
          something you want to find again, or share a resource that helped you.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a
            href="/browse"
            className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white"
          >
            Browse library
          </a>
          <a
            href="/submit"
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700"
          >
            Share a resource
          </a>
        </div>
      </div>
    </div>
  );
}
function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof FileUp;
  label: string;
  value?: number;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sky-600">
        <Icon size={18} />
      </span>
      <p className="mt-6 font-display text-3xl font-extrabold tracking-tight">
        {value ?? "—"}
      </p>
      <p className="mt-1 text-sm text-slate-500">{label}</p>
    </div>
  );
}
function Collection({ tab }: { tab: "uploads" | "favorites" }) {
  const [page, setPage] = useState(1);
  const collection = useQuery({
    queryKey: ["member", tab, page],
    queryFn: () => getMemberCollection(`/api/me/${tab}`, page),
  });
  if (collection.isLoading) return <LoadingPanel />;
  if (collection.isError)
    return (
      <Alert>We could not load this part of your dashboard right now.</Alert>
    );
  const resources =
    collection.data?.items.map(normalizeResource).filter((resource) => resource.id) ??
    [];
  return (
    <Panel
      title={tab === "uploads" ? "My uploads" : "Saved favorites"}
      description={
        tab === "uploads"
          ? "See what you have shared and where it is in the review process."
          : "Resources you have saved for a future visit."
      }
    >
      {resources.length ? (
        <div className="grid gap-3">
          {resources.map((resource) => (
            <ResourceRow key={resource.id} resource={resource} />
          ))}
        </div>
      ) : (
        <EmptyState
          title={tab === "uploads" ? "Nothing shared yet" : "No favorites yet"}
          description={
            tab === "uploads"
              ? "Share a link or file and it will appear here while it moves through review."
              : "Save resources from their detail page to keep them close."
          }
        />
      )}
      <PaginationControls
        page={collection.data?.page ?? page}
        totalPages={collection.data?.totalPages ?? 1}
        total={collection.data?.total ?? 0}
        limit={collection.data?.limit ?? 20}
        onPageChange={setPage}
      />
    </Panel>
  );
}
function History() {
  const [page, setPage] = useState(1);
  const history = useQuery({
    queryKey: ["member", "downloads", page],
    queryFn: () => getMemberCollection("/api/me/downloads", page),
  });
  if (history.isLoading) return <LoadingPanel />;
  return (
    <Panel
      title="Download history"
      description="A record of the resources you have opened or downloaded."
    >
      {history.data?.items.length ? (
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {history.data.items.map((item, index) => {
            const record =
              typeof item === "object" && item !== null
                ? (item as Record<string, unknown>)
                : {};
            const resource = normalizeResource(record.resource ?? item);
            return (
              <div
                key={`${resource.id}-${index}`}
                className="flex items-center justify-between gap-4 p-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-800">
                    {resource.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {formatDate(
                      typeof record.createdAt === "string"
                        ? record.createdAt
                        : undefined,
                    )}
                  </p>
                </div>
                <Badge tone="neutral">Opened</Badge>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No history yet"
          description="Your opened links and downloaded files will be listed here."
        />
      )}
      <PaginationControls
        page={history.data?.page ?? page}
        totalPages={history.data?.totalPages ?? 1}
        total={history.data?.total ?? 0}
        limit={history.data?.limit ?? 20}
        onPageChange={setPage}
      />
    </Panel>
  );
}
function Reports() {
  const [page, setPage] = useState(1);
  const reports = useQuery({
    queryKey: ["member", "reports", page],
    queryFn: () => getMemberCollection("/api/me/reports", page),
  });
  if (reports.isLoading) return <LoadingPanel />;
  return (
    <Panel
      title="Submitted reports"
      description="Follow concerns you have sent to the moderation team."
    >
      {reports.data?.items.length ? (
        <div className="grid gap-3">
          {reports.data.items.map((item, index) => {
            const record =
              typeof item === "object" && item !== null
                ? (item as Record<string, unknown>)
                : {};
            return (
              <div
                className="rounded-2xl border border-slate-200 bg-white p-4"
                key={String(record.id ?? index)}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-bold text-slate-800">
                    {String(record.reason ?? "Resource concern")}
                  </p>
                  <Badge
                    tone={
                      String(record.status).toLowerCase().includes("resolved")
                        ? "mint"
                        : "amber"
                    }
                  >
                    {String(record.status ?? "Pending")}
                  </Badge>
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {String(record.details ?? "No additional details.")}
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No reports submitted"
          description="If something in the library needs attention, you can report it from its detail page."
        />
      )}
      <PaginationControls
        page={reports.data?.page ?? page}
        totalPages={reports.data?.totalPages ?? 1}
        total={reports.data?.total ?? 0}
        limit={reports.data?.limit ?? 20}
        onPageChange={setPage}
      />
    </Panel>
  );
}
function Profile({ user }: { user: CurrentUser }) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [name, setName] = useState(user.name ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const mutation = useMutation({
    mutationFn: () => updateMe({ name }),
    onSuccess: async () => {
      setMessage("Profile saved.");
      setError("");
      await queryClient.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (value) => {
      setError(
        value instanceof Error
          ? value.message
          : "Your profile could not be saved.",
      );
      setMessage("");
    },
  });
  const passwordMutation = useMutation({
    mutationFn: () => authApi.changePassword({ currentPassword, newPassword }),
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordError("");
      setPasswordMessage("Your password has been changed. Other sessions were signed out.");
    },
    onError: (value) => {
      setPasswordMessage("");
      setPasswordError(value instanceof Error ? value.message : "Your password could not be changed.");
    },
  });
  const submitPasswordChange = () => {
    setPasswordMessage("");
    setPasswordError("");
    if (newPassword.length < 8 || newPassword.length > 128) {
      setPasswordError("Your new password must be 8 to 128 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("The new passwords do not match.");
      return;
    }
    passwordMutation.mutate();
  };
  return (
    <div className="grid gap-8">
    <Panel
      title="Profile"
      description="Keep your display name up to date for resource contributions."
    >
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-5">
        <div className="grid gap-5">
          <Field label="Display name">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Field
            label="Email"
            hint="Your sign-in email is managed by the authentication service."
          >
            <Input value={user.email} disabled />
          </Field>
          {message && <Alert tone="success">{message}</Alert>}
          {error && <Alert>{error}</Alert>}
          <Button
            onClick={() => mutation.mutate()}
            loading={mutation.isPending}
          >
            <Save size={16} /> Save changes
          </Button>
        </div>
      </div>
    </Panel>
    <Panel
      title="Change password"
      description="Use your current password to choose a new one. Your other signed-in sessions will be ended."
    >
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-5">
        <div className="grid gap-5">
          <Field label="Current password">
            <Input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </Field>
          <Field label="New password" hint="Use 8 to 128 characters.">
            <Input
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </Field>
          <Field label="Confirm new password">
            <Input
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </Field>
          {passwordMessage && <Alert tone="success">{passwordMessage}</Alert>}
          {passwordError && <Alert>{passwordError}</Alert>}
          <Button
            onClick={submitPasswordChange}
            disabled={!currentPassword || !newPassword || !confirmPassword}
            loading={passwordMutation.isPending}
          >
            <Save size={16} /> Change password
          </Button>
        </div>
      </div>
    </Panel>
    </div>
  );
}
function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-6">
        <h2 className="font-display text-2xl font-extrabold tracking-tight">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
      </div>
      {children}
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
