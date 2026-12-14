import { useState } from "react";
import QRCode from "qrcode";
import {
  ArrowLeft,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  FileImage,
  FileText,
  Globe2,
  Heart,
  Printer,
  QrCode,
  Share2,
  ShieldAlert,
  X,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  favoriteResource,
  getFavoriteStatus,
  getMe,
  getResource,
  submitReport,
  trackLinkOpen,
} from "@/lib/api";
import {
  Alert,
  Badge,
  Button,
  Field,
  Select,
  Spinner,
  Textarea,
} from "@/components/ui";
import { PageFrame } from "@/components/layout";
import { AuthorCard } from "@/components/resource-card";
import { formatDate, formatFileSize } from "@/lib/utils";

export function ResourceDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [message, setMessage] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [qrOpen, setQrOpen] = useState(false);
  const [qrData, setQrData] = useState("");
  const resource = useQuery({
    queryKey: ["resource", id],
    queryFn: () => getResource(id),
    enabled: Boolean(id),
  });
  const me = useQuery({ queryKey: ["me"], queryFn: getMe, retry: false });
  const favoriteStatus = useQuery({
    queryKey: ["favorite-status", id],
    queryFn: () => getFavoriteStatus(id),
    enabled: Boolean(me.data && id),
    retry: false,
  });
  const favorite = useMutation({
    mutationFn: (active: boolean) => favoriteResource(id, active),
    onMutate: async (active) => {
      await queryClient.cancelQueries({ queryKey: ["favorite-status", id] });
      const previous = queryClient.getQueryData<boolean>(["favorite-status", id]);
      queryClient.setQueryData(["favorite-status", id], active);
      return { previous };
    },
    onError: (_error, _active, context) => {
      if (context?.previous !== undefined)
        queryClient.setQueryData(["favorite-status", id], context.previous);
    },
    onSuccess: (_result, active) => {
      queryClient.setQueryData(["favorite-status", id], active);
      setMessage(active ? "Saved to your favorites." : "Removed from your favorites.");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["member", "favorites"] });
    },
  });
  const report = useMutation({
    mutationFn: () =>
      submitReport({
        resourceId: id,
        reason: reportReason,
        details: reportDetails,
      }),
    onSuccess: () => {
      setReportOpen(false);
      setReportReason("");
      setReportDetails("");
      setMessage("Thanks. Your concern was sent to the moderation team.");
    },
  });

  const requireMember = (action: () => void) => {
    if (!me.data) {
      navigate("/sign-in", { state: { from: `/resources/${id}` } });
      return;
    }
    action();
  };
  const openLink = () => {
    if (!resource.data?.url) return;
    requireMember(() => {
      void trackLinkOpen(id).catch(() => undefined);
      window.open(resource.data?.url ?? "", "_blank", "noopener,noreferrer");
    });
  };
  const download = () => {
    requireMember(() => {
      window.location.assign(
        `/api/resources/${encodeURIComponent(id)}/download`,
      );
    });
  };
  const toggleFavorite = () => {
    const isSaved = favoriteStatus.data ?? resource.data?.isFavorite ?? false;
    requireMember(() => favorite.mutate(!isSaved));
  };
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareMessage("Link copied.");
    } catch {
      setShareMessage(
        "Copy failed. You can share the page URL from your browser.",
      );
    }
  };
  const openSocialShare = (target: "linkedin" | "x") => {
    const url = encodeURIComponent(window.location.href);
    const title = encodeURIComponent(
      resource.data?.title ?? "ResourceHub resource",
    );
    const shareUrl =
      target === "linkedin"
        ? `https://www.linkedin.com/sharing/share-offsite/?url=${url}`
        : `https://twitter.com/intent/tweet?url=${url}&text=${title}`;
    window.open(shareUrl, "_blank", "noopener,noreferrer");
  };
  const showQrCode = async () => {
    setQrOpen(true);
    try {
      setQrData(
        await QRCode.toDataURL(window.location.href, { width: 240, margin: 2 }),
      );
    } catch {
      setQrData("");
    }
  };

  if (resource.isLoading)
    return (
      <PageFrame>
        <div className="grid min-h-[60vh] place-items-center">
          <Spinner />
        </div>
      </PageFrame>
    );
  if (resource.isError || !resource.data)
    return (
      <PageFrame>
        <div className="mx-auto max-w-2xl px-5 py-24 text-center">
          <ShieldAlert className="mx-auto text-rose-500" size={40} />
          <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight">
            Resource unavailable
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            This resource may have been removed, or the library is temporarily
            unavailable.
          </p>
          <Link to="/browse" className="mt-6 inline-flex">
            <Button>Back to library</Button>
          </Link>
        </div>
      </PageFrame>
    );

  const current = resource.data;
  const isPublished = current.status === "PUBLISHED";
  const isSaved = favoriteStatus.data ?? current.isFavorite ?? false;
  const reviewStatus = current.status ?? "PENDING";
  return (
    <PageFrame>
      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-16">
        <Link
          to="/browse"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-slate-950"
        >
          <ArrowLeft size={16} /> Back to library
        </Link>
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px] lg:items-start">
          <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_10px_35px_rgba(15,23,42,0.04)] sm:p-10">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="sky">{current.type}</Badge>
              {current.category?.name && <Badge>{current.category.name}</Badge>}
              <Badge tone={isPublished ? "mint" : reviewStatus === "REJECTED" ? "rose" : "amber"}>
                {reviewStatus.replaceAll("_", " ")}
              </Badge>
              {isPublished && (
                <span className="text-xs font-medium text-slate-400">
                  Published {formatDate(current.publishedAt ?? current.createdAt)}
                </span>
              )}
            </div>
            <h1 className="mt-6 max-w-3xl font-display text-4xl font-extrabold leading-[1.05] tracking-[-0.05em] text-slate-950 sm:text-5xl">
              {current.title}
            </h1>
            <p className="mt-6 whitespace-pre-wrap text-base leading-8 text-slate-600">
              {current.description ||
                "No description was provided for this resource."}
            </p>
            {!isPublished && (
              <div className="mt-6">
                <Alert>
                  This is your submission. It is only visible to you while it is under review.
                </Alert>
              </div>
            )}
            {current.tags.length > 0 && (
              <div className="mt-8 flex flex-wrap gap-2">
                {current.tags.map((tag) => (
                  <span
                    className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600"
                    key={tag.id}
                  >
                    #{tag.name}
                  </span>
                ))}
              </div>
            )}
            {isPublished && <div className="mt-10 flex flex-col gap-3 border-t border-slate-100 pt-7 sm:flex-row">
              <Button size="lg" onClick={current.url ? openLink : download}>
                {current.url ? (
                  <>
                    <ExternalLink size={17} /> Open resource
                  </>
                ) : (
                  <>
                    <Download size={17} /> Download file
                  </>
                )}
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={toggleFavorite}
                loading={favorite.isPending}
                disabled={favorite.isPending || favoriteStatus.isLoading}
                className={isSaved ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100" : undefined}
              >
                <Heart
                  size={17}
                  className={isSaved ? "text-rose-600" : undefined}
                  fill={isSaved ? "currentColor" : "none"}
                />{" "}
                {isSaved ? "Saved" : "Save for later"}
              </Button>
            </div>}
            {message && (
              <div className="mt-5">
                <Alert tone="success">{message}</Alert>
              </div>
            )}
            {isPublished && <div className="mt-7 border-t border-slate-100 pt-6">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                Share this resource
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={copyLink}>
                  <Copy size={14} /> Copy link
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => openSocialShare("linkedin")}
                >
                  <Share2 size={14} /> LinkedIn
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => openSocialShare("x")}
                >
                  X
                </Button>
                <Button variant="secondary" size="sm" onClick={showQrCode}>
                  <QrCode size={14} /> QR code
                </Button>
              </div>
              {shareMessage && (
                <p className="mt-2 text-xs font-semibold text-sky-600">
                  {shareMessage}
                </p>
              )}
            </div>}
          </article>
          <aside className="grid gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                About this resource
              </h2>
              <div className="mt-5 grid gap-4 text-sm">
                <InfoRow
                  icon={
                    current.url ? (
                      <Globe2 size={17} />
                    ) : (
                      <FileIcon type={current.type} />
                    )
                  }
                  label={
                    current.url
                      ? "External link"
                      : current.fileName || "Attached file"
                  }
                  value={
                    current.url
                      ? "Opens in a new tab"
                      : formatFileSize(current.fileSize)
                  }
                />
                <InfoRow
                  icon={<Download size={17} />}
                  label="Downloads"
                  value={String(current.downloads ?? 0)}
                />
              </div>
              <div className="mt-5 border-t border-slate-100 pt-5">
                <p className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                  Shared by
                </p>
                <AuthorCard contributor={current.contributor} />
              </div>
            </div>
            {isPublished && <button
              onClick={() => requireMember(() => setReportOpen(true))}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left text-sm font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <ShieldAlert size={18} /> Report a concern
            </button>}
          </aside>
        </div>
      </main>
      {reportOpen && (
        <ReportDialog
          reason={reportReason}
          details={reportDetails}
          setReason={setReportReason}
          setDetails={setReportDetails}
          onClose={() => setReportOpen(false)}
          onSubmit={() => report.mutate()}
          loading={report.isPending}
          error={
            report.error instanceof Error ? report.error.message : undefined
          }
        />
      )}
      {qrOpen && (
        <QrDialog
          data={qrData}
          url={window.location.href}
          onClose={() => setQrOpen(false)}
        />
      )}
    </PageFrame>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-sky-600">{icon}</span>
      <span>
        <span className="block text-xs text-slate-400">{label}</span>
        <span className="mt-1 block font-semibold text-slate-700">{value}</span>
      </span>
    </div>
  );
}
function FileIcon({ type }: { type: string }) {
  const normalized = type.toUpperCase();
  return normalized.includes("IMAGE") ? (
    <FileImage size={17} />
  ) : normalized.includes("ZIP") ? (
    <FileArchive size={17} />
  ) : (
    <FileText size={17} />
  );
}
function QrDialog({
  data,
  url,
  onClose,
}: {
  data: string;
  url: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  const downloadPdf = async () => {
    if (!data) return;
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("Scan to open", 105, 35, { align: "center" });
    doc.addImage(data, "PNG", 55, 50, 100, 100);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(110);
    doc
      .splitTextToSize(url, 170)
      .forEach((line: string, index: number) =>
        doc.text(line, 105, 162 + index * 5, { align: "center" }),
      );
    doc.save("resourcehub-qr.pdf");
  };
  return (
    <div className="qr-print-area fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-title"
        className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 id="qr-title" className="font-display text-xl font-bold">
            Scan to open
          </h2>
          <button
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 qr-print-hide"
            aria-label="Close QR code"
          >
            <X size={17} />
          </button>
        </div>
        {data ? (
          <img
            src={data}
            alt="QR code for this resource"
            className="mx-auto mt-6 h-60 w-60 rounded-xl"
          />
        ) : (
          <div className="mt-6 h-60 rounded-xl bg-slate-100" />
        )}
        <p className="mt-4 text-sm leading-6 text-slate-500">
          Scan this code with your phone to open this resource.
        </p>
        <p className="mt-2 break-all text-xs font-medium text-slate-400">
          {url}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2 qr-print-hide">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void copyUrl()}>
            <Copy size={14} /> {copied ? "Copied" : "Copy link"}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void downloadPdf()}
            disabled={!data}
          >
            <Download size={14} /> Download PDF
          </Button>
          <Button size="sm" onClick={() => window.print()} disabled={!data}>
            <Printer size={14} /> Print
          </Button>
        </div>
      </div>
    </div>
  );
}

function ReportDialog({
  reason,
  details,
  setReason,
  setDetails,
  onClose,
  onSubmit,
  loading,
  error,
}: {
  reason: string;
  details: string;
  setReason: (value: string) => void;
  setDetails: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  loading: boolean;
  error?: string;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 id="report-title" className="font-display text-xl font-bold">
              Report a concern
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Help moderators understand what needs a closer look.
            </p>
          </div>
          <button
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Close report dialog"
          >
            <X size={17} />
          </button>
        </div>
        <div className="mt-6 grid gap-4">
          <Field label="Reason">
            <Select
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            >
              <option value="">Choose a reason</option>
              <option value="Inaccurate or misleading">Inaccurate or misleading</option>
              <option value="Inappropriate content">Inappropriate content</option>
              <option value="Duplicate resource">Duplicate resource</option>
              <option value="Broken or unsafe link">Broken or unsafe link</option>
            </Select>
          </Field>
          <Field label="Details" hint="Optional">
            <Textarea
              value={details}
              maxLength={1500}
              onChange={(event) => setDetails(event.target.value)}
              placeholder="Tell the moderation team what you noticed."
            />
          </Field>
          {error && <Alert>{error}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={onSubmit} disabled={!reason} loading={loading}>
              Send report
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
