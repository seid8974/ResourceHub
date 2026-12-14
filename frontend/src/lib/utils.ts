type ClassValue = string | false | null | undefined | Record<string, boolean>;

export function cn(...classes: ClassValue[]): string {
  return classes
    .flatMap((value) => {
      if (typeof value === "string") return value;
      if (value && typeof value === "object")
        return Object.entries(value)
          .filter(([, active]) => active)
          .map(([name]) => name);
      return [];
    })
    .join(" ");
}

export function formatDate(value?: string | null): string {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes) return "Unknown size";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function initials(name?: string | null, email?: string): string {
  const source = name?.trim() || email?.trim() || "Member";
  return source
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function displayType(type: string): string {
  const normalized = type.toUpperCase();
  if (normalized.includes("FILE") || normalized.includes("PDF")) return "File";
  if (normalized.includes("LINK") || normalized.includes("URL")) return "Link";
  return type.toLowerCase();
}
