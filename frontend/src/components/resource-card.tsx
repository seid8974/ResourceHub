import {
  ArrowUpRight,
  Download,
  FileArchive,
  FileImage,
  FileText,
  Globe2,
  Heart,
  Link as LinkIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import type { Contributor, Resource, Role, Tag } from "@/lib/api";
import { displayType, initials } from "@/lib/utils";
import { Badge } from "@/components/ui";

function ResourceIcon({ type }: { type: string }) {
  const normalized = type.toUpperCase();
  if (
    normalized.includes("IMAGE") ||
    normalized.includes("PNG") ||
    normalized.includes("JPG")
  )
    return <FileImage size={20} />;
  if (normalized.includes("ZIP") || normalized.includes("ARCHIVE"))
    return <FileArchive size={20} />;
  if (normalized.includes("LINK") || normalized.includes("URL"))
    return <Globe2 size={20} />;
  return normalized.includes("FILE") || normalized.includes("PDF") ? (
    <FileText size={20} />
  ) : (
    <LinkIcon size={20} />
  );
}

function roleLabel(role?: Role): string {
  if (role === "ADMIN") return "Admin";
  if (role === "MODERATOR") return "Moderator";
  return "Member";
}

function roleTone(role?: Role): "sky" | "amber" | "neutral" {
  if (role === "ADMIN") return "amber";
  if (role === "MODERATOR") return "sky";
  return "neutral";
}

export function AuthorCard({
  contributor,
  compact = false,
}: {
  contributor?: Contributor | null;
  compact?: boolean;
}) {
  const name = contributor?.name || contributor?.email || "Community member";
  return (
    <div
      className={`flex min-w-0 items-center gap-2.5 ${compact ? "" : "rounded-2xl border border-slate-200 bg-white p-4"}`}
    >
      <span
        className={`${compact ? "h-8 w-8 text-[10px]" : "h-10 w-10 text-xs"} grid shrink-0 place-items-center rounded-full bg-sky-100 font-bold text-sky-700`}
      >
        {initials(contributor?.name, contributor?.email)}
      </span>
      <div className="min-w-0">
        <span className="block truncate text-sm font-bold text-slate-800">
          {name}
        </span>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <Badge tone={roleTone(contributor?.role)}>
            {roleLabel(contributor?.role)}
          </Badge>
          {contributor?.badges?.slice(0, 2).map((badge) => (
            <span
              key={badge}
              className="truncate text-[10px] font-semibold text-slate-400"
            >
              {badge}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function TagChips({
  tags,
  tagColors = {},
}: {
  tags: Tag[];
  tagColors?: Record<string, string>;
}) {
  if (!tags.length) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {tags.map((tag) => {
        const color = tagColors[tag.id];
        return (
          <span
            key={tag.id}
            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${color ? "text-white" : "bg-slate-100 text-slate-600"}`}
            style={color ? { backgroundColor: color } : undefined}
          >
            #{tag.name}
          </span>
        );
      })}
    </span>
  );
}

export function ResourceCard({
  resource,
  onFavorite,
  tagColors,
}: {
  resource: Resource;
  onFavorite?: (resource: Resource) => void;
  tagColors?: Record<string, string>;
}) {
  return (
    <article className="group flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_7px_24px_rgba(15,23,42,0.035)] transition duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_14px_32px_rgba(15,23,42,0.08)]">
      <div className="flex items-start justify-between gap-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sky-50 text-sky-600 transition group-hover:bg-sky-600 group-hover:text-white">
          <ResourceIcon type={resource.type} />
        </span>
        {onFavorite && (
          <button
            onClick={() => onFavorite(resource)}
            className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-500"
            aria-label={
              resource.isFavorite ? "Remove from favorites" : "Add to favorites"
            }
          >
            <Heart
              size={17}
              fill={resource.isFavorite ? "currentColor" : "none"}
            />
          </button>
        )}
      </div>
      <div className="mt-5 flex items-center gap-2">
        <Badge tone="sky">{displayType(resource.type)}</Badge>
        {resource.category?.name && (
          <span className="truncate text-xs font-medium text-slate-400">
            {resource.category.name}
          </span>
        )}
      </div>
      <Link to={`/resources/${resource.id}`} className="mt-3 block">
        <h3 className="line-clamp-2 font-display text-lg font-bold leading-6 tracking-[-0.025em] text-slate-950 transition group-hover:text-sky-700">
          {resource.title}
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-500">
          {resource.description ||
            "A shared resource from the ResourceHub community."}
        </p>
        <TagChips tags={resource.tags} tagColors={tagColors} />
      </Link>
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
        <AuthorCard contributor={resource.contributor} compact />
        <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-400">
          <Download size={13} /> {resource.downloads ?? 0}
        </span>
      </div>
    </article>
  );
}

export function HighlightedText({
  text,
  query,
}: {
  text: string;
  query: string;
}) {
  const needle = query.trim().toLowerCase();
  if (!needle) return <>{text}</>;
  const parts: ReactNode[] = [];
  let rest = text;
  let key = 0;
  while (rest) {
    const index = rest.toLowerCase().indexOf(needle);
    if (index === -1) {
      parts.push(rest);
      break;
    }
    if (index > 0) parts.push(rest.slice(0, index));
    parts.push(
      <mark key={key++} className="rounded bg-amber-100 px-0.5 text-slate-950">
        {rest.slice(index, index + needle.length)}
      </mark>,
    );
    rest = rest.slice(index + needle.length);
  }
  return <>{parts}</>;
}

export function ResourceRow({
  resource,
  highlight = "",
  tagColors,
}: {
  resource: Resource;
  highlight?: string;
  tagColors?: Record<string, string>;
}) {
  return (
    <Link
      to={`/resources/${resource.id}`}
      className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-600">
        <ResourceIcon type={resource.type} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate font-semibold text-slate-950 group-hover:text-sky-700">
            <HighlightedText text={resource.title} query={highlight} />
          </span>
          {resource.category?.name && (
            <Badge tone="neutral">{resource.category.name}</Badge>
          )}
        </span>
        <span className="mt-1 block truncate text-xs text-slate-500">
          <HighlightedText
            text={resource.description || "No description provided"}
            query={highlight}
          />
        </span>
        <TagChips tags={resource.tags} tagColors={tagColors} />
      </span>
      <ArrowUpRight
        size={17}
        className="shrink-0 text-slate-300 transition group-hover:text-sky-600"
      />
    </Link>
  );
}
