import { useState } from "react";
import {
  Check,
  ChevronDown,
  FileText,
  Flag,
  ShieldCheck,
  X,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  decideReport,
  getReports,
  getPendingResources,
  getMe,
  updateResourceStatus,
  type Resource,
} from "@/lib/api";
import { Alert, Badge, Button, EmptyState, Textarea } from "@/components/ui";
import { PageFrame, RequireAuth } from "@/components/layout";
import { formatDate } from "@/lib/utils";

export function ModerationPage() {
  const me = useQuery({ queryKey: ["me"], queryFn: getMe });
  return (
    <PageFrame>
      <RequireAuth>
        {me.data && me.data.role !== "USER" ? (
          <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-16">
            <div className="max-w-2xl">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-sky-600">
                <ShieldCheck size={14} /> Moderation workspace
              </div>
              <h1 className="font-display text-4xl font-extrabold tracking-[-0.05em]">
                Keep the library useful.
              </h1>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                Review new contributions and respond to concerns with clear,
                consistent decisions.
              </p>
            </div>
            <div className="mt-10 grid gap-10 xl:grid-cols-[1.2fr_0.8fr]">
              <PendingQueue />
              <ReportQueue />
            </div>
          </main>
        ) : (
          <div className="mx-auto max-w-lg px-5 py-24 text-center">
            <h1 className="font-display text-3xl font-extrabold">
              You do not have access to moderation.
            </h1>
            <p className="mt-3 text-sm text-slate-500">
              This workspace is only available to moderators and admins.
            </p>
          </div>
        )}
      </RequireAuth>
    </PageFrame>
  );
}

function PendingQueue() {
  const queryClient = useQueryClient();
  const resources = useQuery({
    queryKey: ["moderation", "pending"],
    queryFn: () => getPendingResources(50),
  });
  const [selected, setSelected] = useState<Resource | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: (status: string) => {
      if (!note.trim())
        throw new Error("Add a decision note before continuing.");
      return updateResourceStatus(selected?.id ?? "", status, note.trim());
    },
    onSuccess: async () => {
      setSelected(null);
      setNote("");
      setError("");
      await queryClient.invalidateQueries({
        queryKey: ["moderation", "pending"],
      });
    },
    onError: (value) =>
      setError(
        value instanceof Error
          ? value.message
          : "That decision could not be saved.",
      ),
  });
  const items = resources.data?.items ?? [];
  return (
    <section>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-sky-600">
            <FileText size={14} /> Review queue
          </div>
          <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight">
            Pending resources
          </h2>
        </div>
        <Badge tone="amber">{resources.data?.total ?? "—"} waiting</Badge>
      </div>
      {resources.isError ? (
        <Alert>Pending resources could not be loaded.</Alert>
      ) : resources.isLoading ? (
        <div className="grid gap-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-24 animate-pulse rounded-2xl bg-slate-200"
            />
          ))}
        </div>
      ) : items.length ? (
        <div className="grid gap-3">
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setSelected(item);
                setNote("");
                setError("");
              }}
              className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-sky-300 hover:shadow-md"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sky-600">
                <FileText size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold text-slate-900">
                  {item.title}
                </span>
                <span className="mt-1 block truncate text-xs text-slate-500">
                  {item.contributor?.name || "Community member"} ·{" "}
                  {formatDate(item.createdAt)}
                </span>
              </span>
              <ChevronDown size={17} className="-rotate-90 text-slate-400" />
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Queue is clear"
          description="There are no pending resources waiting for review."
        />
      )}
      {selected && (
        <DecisionDialog
          resource={selected}
          note={note}
          setNote={setNote}
          error={error}
          loading={mutation.isPending}
          onClose={() => setSelected(null)}
          onDecide={(status) => mutation.mutate(status)}
        />
      )}
    </section>
  );
}

function DecisionDialog({
  resource,
  note,
  setNote,
  error,
  loading,
  onClose,
  onDecide,
}: {
  resource: Resource;
  note: string;
  setNote: (value: string) => void;
  error: string;
  loading: boolean;
  onClose: () => void;
  onDecide: (status: string) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-5">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Badge tone="amber">Pending review</Badge>
            <h2 className="mt-4 font-display text-2xl font-bold">
              {resource.title}
            </h2>
            <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-500">
              {resource.description}
            </p>
          </div>
          <button
            onClick={onClose}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Close review"
          >
            <X size={17} />
          </button>
        </div>
        <div className="mt-6">
          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            <span>
              Decision note{" "}
              <span className="font-normal text-slate-400">(required)</span>
            </span>
            <Textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Explain the decision for the contributor."
            />
          </label>
        </div>
        {error && (
          <div className="mt-4">
            <Alert>{error}</Alert>
          </div>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => onDecide("REJECTED")}
            loading={loading}
          >
            <X size={15} /> Reject
          </Button>
          <Button onClick={() => onDecide("PUBLISHED")} loading={loading}>
            <Check size={15} /> Publish
          </Button>
        </div>
      </div>
    </div>
  );
}

function ReportQueue() {
  const queryClient = useQueryClient();
  const reports = useQuery({
    queryKey: ["moderation", "reports"],
    queryFn: getReports,
  });
  const [selected, setSelected] = useState<{
    id: string;
    reason: string;
    details: string;
    resourceTitle: string;
  } | null>(null);
  const [decisionNotes, setDecisionNotes] = useState("");
  const [error, setError] = useState("");
  const decision = useMutation({
    mutationFn: ({ status }: { status: "REVIEWED" | "DISMISSED" }) => {
      if (!selected) throw new Error("Select a report to review.");
      if (decisionNotes.trim().length < 3)
        throw new Error("Add a decision note of at least 3 characters.");
      return decideReport(selected.id, status, decisionNotes.trim());
    },
    onSuccess: async () => {
      setSelected(null);
      setDecisionNotes("");
      setError("");
      await queryClient.invalidateQueries({ queryKey: ["moderation", "reports"] });
    },
    onError: (value) =>
      setError(value instanceof Error ? value.message : "The report decision could not be saved."),
  });
  return (
    <section>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-rose-600">
            <Flag size={14} /> Community signals
          </div>
          <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight">
            Reports
          </h2>
        </div>
        <Badge tone="rose">{reports.data?.length ?? "—"} open</Badge>
      </div>
      {reports.isError ? (
        <Alert>Reports could not be loaded.</Alert>
      ) : reports.isLoading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200" />
      ) : reports.data?.length ? (
        <div className="grid gap-3">
          {reports.data.map((item, index) => {
            const record =
              typeof item === "object" && item !== null
                ? (item as Record<string, unknown>)
                : {};
            const resource =
              typeof record.resource === "object" && record.resource !== null
                ? (record.resource as Record<string, unknown>)
                : {};
            return (
              <div
                key={String(record.id ?? index)}
                className="rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-slate-800">{String(resource.title ?? "Resource concern")}</h3>
                  <Badge tone="amber">{String(record.status ?? "PENDING")}</Badge>
                </div>
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  {String(record.reason ?? "No reason supplied.")}
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {String(record.details ?? "No details supplied.")}
                </p>
                <Button
                  className="mt-3"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSelected({
                      id: String(record.id ?? ""),
                      reason: String(record.reason ?? "Resource concern"),
                      details: String(record.details ?? "No details supplied."),
                      resourceTitle: String(resource.title ?? "Unknown resource"),
                    });
                    setDecisionNotes("");
                    setError("");
                  }}
                >
                  Review report
                </Button>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No open reports"
          description="The community has not raised any concerns that need attention."
        />
      )}
      {selected && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-5">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-review-title"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <Badge tone="amber">Pending report</Badge>
                <h3 id="report-review-title" className="mt-3 font-display text-xl font-bold">{selected.resourceTitle}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close report review"
              >
                <X size={17} />
              </button>
            </div>
            <p className="mt-5 text-sm font-semibold text-slate-700">{selected.reason}</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-500">{selected.details}</p>
            <label className="mt-5 grid gap-2 text-sm font-semibold text-slate-700">
              <span>Decision notes (required)</span>
              <Textarea
                value={decisionNotes}
                onChange={(event) => setDecisionNotes(event.target.value)}
                minLength={3}
                maxLength={2000}
                placeholder="Record why you reviewed or dismissed this report."
              />
            </label>
            {error && <div className="mt-4"><Alert>{error}</Alert></div>}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => setSelected(null)}>Cancel</Button>
              <Button
                variant="secondary"
                disabled={decisionNotes.trim().length < 3}
                loading={decision.isPending}
                onClick={() => decision.mutate({ status: "DISMISSED" })}
              >
                Dismiss report
              </Button>
              <Button
                disabled={decisionNotes.trim().length < 3}
                loading={decision.isPending}
                onClick={() => decision.mutate({ status: "REVIEWED" })}
              >
                <Check size={15} /> Mark reviewed
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
