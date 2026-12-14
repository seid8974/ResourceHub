export const TAG_COLORS = [
  { value: "#e11d48", label: "Rose" },
  { value: "#ea580c", label: "Orange" },
  { value: "#ca8a04", label: "Gold" },
  { value: "#16a34a", label: "Green" },
  { value: "#0d9488", label: "Teal" },
  { value: "#0284c7", label: "Sky" },
  { value: "#2563eb", label: "Blue" },
  { value: "#475569", label: "Slate" },
];

const STORAGE_KEY = "resourcehub-tag-colors";

export function readTagColors(): Record<string, string> {
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? "{}",
    );
    if (typeof value !== "object" || value === null || Array.isArray(value))
      return {};
    const colors: Record<string, string> = {};
    Object.entries(value as Record<string, unknown>).forEach(([id, color]) => {
      if (
        typeof color === "string" &&
        TAG_COLORS.some((option) => option.value === color)
      )
        colors[id] = color;
    });
    return colors;
  } catch {
    return {};
  }
}

export function saveTagColors(colors: Record<string, string>): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(colors));
}
