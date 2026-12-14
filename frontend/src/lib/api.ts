export type Role = "USER" | "MODERATOR" | "ADMIN";

export type Category = {
  id: string;
  name: string;
  description?: string | null;
  color?: string | null;
  resourceCount?: number;
  isActive?: boolean;
};

export type Tag = {
  id: string;
  name: string;
};

export type Contributor = {
  id?: string;
  name?: string;
  email?: string;
  role?: Role;
  badges?: string[];
};

export type Resource = {
  id: string;
  title: string;
  description: string;
  type: string;
  url?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  category?: Category | null;
  categoryId?: string | null;
  tags: Tag[];
  contributor?: Contributor | null;
  status?: string;
  createdAt?: string | null;
  publishedAt?: string | null;
  updatedAt?: string | null;
  downloads?: number;
  isFavorite?: boolean;
};

export type CurrentUser = {
  id: string;
  name?: string | null;
  email: string;
  role: Role;
  image?: string | null;
  badges?: string[];
};

export type ResourceList = {
  items: Resource[];
  total: number;
  page: number;
  limit: number;
};

export type MemberCollectionPage = {
  items: unknown[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type ResourceSort =
  | "latest"
  | "oldest"
  | "most_downloaded"
  | "title_asc"
  | "title_desc";

export type ResourceFilters = {
  q?: string;
  categoryId?: string;
  tagId?: string;
  type?: string;
  from?: string;
  to?: string;
  sort?: ResourceSort;
  page?: number;
  limit?: number;
};

export class ApiError extends Error {
  status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function numberValue(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) =>
      typeof item === "string"
        ? item
        : (stringValue(asRecord(item).name) ??
          stringValue(asRecord(item).label)),
    )
    .filter((item): item is string => Boolean(item));
}

function normalizeCategory(value: unknown): Category | null {
  const record = asRecord(value);
  const id = stringValue(record.id);
  const name = stringValue(record.name) ?? stringValue(record.title);
  return id && name
    ? {
        id,
        name,
        description: stringValue(record.description),
        color: stringValue(record.color),
        resourceCount:
          typeof record.resourceCount === "number"
            ? record.resourceCount
            : numberValue(asRecord(record._count).resources),
        isActive: typeof record.isActive === "boolean" ? record.isActive : true,
      }
    : null;
}

function normalizeTag(value: unknown): Tag | null {
  const record = asRecord(value);
  const id = stringValue(record.id);
  const name = stringValue(record.name);
  return id && name ? { id, name } : null;
}

export function normalizeResource(value: unknown): Resource {
  const envelope = asRecord(value);
  const record = asRecord(envelope.resource ?? value);
  const nestedCategory = normalizeCategory(record.category);
  const categoryId =
    stringValue(record.categoryId) ?? nestedCategory?.id ?? null;
  const rawTags = Array.isArray(record.tags) ? record.tags : [];
  const tags = rawTags
    .map(normalizeTag)
    .filter((tag): tag is Tag => Boolean(tag));
  const contributorRecord = asRecord(
    record.contributor ?? record.uploader ?? record.user ?? record.owner,
  );
  const contributor =
    stringValue(contributorRecord.id) ||
    stringValue(contributorRecord.name) ||
    stringValue(contributorRecord.email)
      ? {
          id: stringValue(contributorRecord.id),
          name: stringValue(contributorRecord.name),
          email: stringValue(contributorRecord.email),
          role: stringValue(contributorRecord.role) as Role | undefined,
          badges: stringArray(contributorRecord.badges),
        }
      : null;

  return {
    id: stringValue(record.id) ?? "",
    title: stringValue(record.title) ?? "Untitled resource",
    description: stringValue(record.description) ?? "",
    type:
      stringValue(record.type) ??
      (stringValue(record.fileName) ? "FILE" : "LINK"),
    url:
      stringValue(record.url) ??
      stringValue(record.link) ??
      stringValue(record.externalUrl),
    fileName:
      stringValue(record.fileName) ??
      stringValue(record.name) ??
      stringValue(record.originalFileName),
    fileSize:
      numberValue(record.fileSize) ?? numberValue(record.sizeBytes) ?? null,
    category: nestedCategory,
    categoryId,
    tags,
    contributor,
    status: stringValue(record.status),
    createdAt: stringValue(record.createdAt),
    publishedAt: stringValue(record.publishedAt),
    updatedAt: stringValue(record.updatedAt),
    downloads:
      numberValue(record.downloads) ??
      numberValue(asRecord(record._count).downloads) ??
      0,
    isFavorite: record.isFavorite === true || envelope.resource !== undefined,
  };
}

async function parseResponse(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function messageFromPayload(payload: unknown, fallback: string): string {
  if (typeof payload === "string" && payload.trim()) return payload;
  const record = asRecord(payload);
  return stringValue(record.message) ?? stringValue(record.error) ?? fallback;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  try {
    const url = path.startsWith("/") ? `${API_BASE_URL}${path}` : path;
    const response = await fetch(url, {
      ...init,
      credentials: "include",
      headers: {
        ...(init.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        ...init.headers,
      },
    });
    const payload = await parseResponse(response);
    if (!response.ok) {
      throw new ApiError(
        messageFromPayload(
          payload,
          `Request failed with status ${response.status}.`,
        ),
        response.status,
      );
    }
    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      "ResourceHub is unavailable right now. Please try again shortly.",
    );
  }
}

function getListPayload(
  payload: unknown,
  fallbackPage = 1,
  fallbackLimit = 20,
): {
  values: unknown[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
} {
  if (Array.isArray(payload))
    return {
      values: payload,
      total: payload.length,
      page: 1,
      limit: payload.length,
      totalPages: 1,
    };
  const record = asRecord(payload);
  const values = Array.isArray(record.items)
    ? record.items
    : Array.isArray(record.resources)
      ? record.resources
      : Array.isArray(record.data)
        ? record.data
        : [];
  const pagination = asRecord(record.pagination ?? record.meta);
  const total =
    typeof record.total === "number"
      ? record.total
      : typeof pagination.total === "number"
        ? pagination.total
        : values.length;
  const page = numberValue(pagination.page) ?? fallbackPage;
  const limit = numberValue(pagination.limit) ?? fallbackLimit;
  const totalPages =
    numberValue(pagination.totalPages) ?? Math.ceil(total / Math.max(limit, 1));
  return { values, total, page, limit, totalPages };
}

export async function getCategories(): Promise<Category[]> {
  const payload = await apiFetch<unknown>("/api/categories");
  const { values } = getListPayload(payload);
  return values
    .map(normalizeCategory)
    .filter((category): category is Category => Boolean(category));
}

export async function getTags(): Promise<Tag[]> {
  const payload = await apiFetch<unknown>("/api/tags");
  const { values } = getListPayload(payload);
  return values.map(normalizeTag).filter((tag): tag is Tag => Boolean(tag));
}

export async function getResources(
  filters: ResourceFilters = {},
): Promise<ResourceList> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const payload = await apiFetch<unknown>(
    `/api/resources${params.size ? `?${params.toString()}` : ""}`,
  );
  const result = getListPayload(payload, filters.page ?? 1, filters.limit ?? 12);
  return {
    items: result.values.map(normalizeResource).filter((resource) => resource.id),
    total: result.total,
    page: result.page,
    limit: result.limit,
  };
}

export async function getPendingResources(limit = 50): Promise<ResourceList> {
  const payload = await apiFetch<unknown>(
    `/api/resources/moderation/pending?limit=${limit}`,
  );
  const result = getListPayload(payload, 1, limit);
  return {
    items: result.values.map(normalizeResource).filter((resource) => resource.id),
    total: result.total,
    page: result.page,
    limit: result.limit,
  };
}

export async function getResource(id: string): Promise<Resource> {
  let payload: unknown;
  try {
    payload = await apiFetch<unknown>(`/api/resources/${encodeURIComponent(id)}`);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 404) throw error;
    payload = await apiFetch<unknown>(`/api/me/uploads/${encodeURIComponent(id)}`);
  }
  const record = asRecord(payload);
  return normalizeResource(record.resource ?? record.data ?? payload);
}

export async function updateMe(values: { name: string }): Promise<void> {
  await apiFetch<unknown>("/api/me", {
    method: "PATCH",
    body: JSON.stringify(values),
  });
}

export async function getMe(): Promise<CurrentUser> {
  const payload = await apiFetch<unknown>("/api/me");
  const record = asRecord(payload);
  const user = asRecord(record.user ?? record.data ?? payload);
  return {
    id: stringValue(user.id) ?? "",
    name: stringValue(user.name),
    email: stringValue(user.email) ?? "",
    role: (stringValue(user.role) as Role | undefined) ?? "USER",
    image: stringValue(user.image),
    badges: stringArray(user.badges),
  };
}

export const authApi = {
  signIn: (values: { email: string; password: string }) =>
    apiFetch<unknown>("/api/auth/sign-in/email", {
      method: "POST",
      body: JSON.stringify(values),
    }),
  signUp: (values: { name: string; email: string; password: string }) =>
    apiFetch<unknown>("/api/auth/sign-up/email", {
      method: "POST",
      body: JSON.stringify({ ...values, callbackURL: "/" }),
    }),
  signOut: () =>
    apiFetch<unknown>("/api/auth/sign-out", {
      method: "POST",
      body: JSON.stringify({}),
    }),
  forgotPassword: (email: string) =>
    apiFetch<unknown>("/api/auth/request-password-reset", {
      method: "POST",
      body: JSON.stringify({
        email,
        redirectTo: new URL("/reset-password", window.location.origin).toString(),
      }),
    }),
  resetPassword: (token: string, newPassword: string) =>
    apiFetch<unknown>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, newPassword }),
    }),
  changePassword: (values: { currentPassword: string; newPassword: string }) =>
    apiFetch<unknown>("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ ...values, revokeOtherSessions: true }),
    }),
};

export async function createLinkResource(
  values: {
    title: string;
    description: string;
    categoryId: string;
    externalUrl: string;
    type: "LINK";
    tags?: string[];
  },
): Promise<Resource> {
  const payload = await apiFetch<unknown>("/api/resources", {
    method: "POST",
    body: JSON.stringify(values),
  });
  const record = asRecord(payload);
  return normalizeResource(record.resource ?? record.data ?? payload);
}

export async function uploadFileResource(values: {
  title: string;
  description: string;
  categoryId: string;
  file: File;
  tags?: string[];
}): Promise<Resource> {
  const formData = new FormData();
  formData.append("title", values.title);
  formData.append("description", values.description);
  formData.append("categoryId", values.categoryId);
  formData.append("file", values.file);
  if (values.tags?.length) formData.append("tags", JSON.stringify(values.tags));
  const payload = await apiFetch<unknown>("/api/resources/upload", {
    method: "POST",
    body: formData,
  });
  const record = asRecord(payload);
  return normalizeResource(record.resource ?? record.data ?? payload);
}

export async function favoriteResource(
  resourceId: string,
  active: boolean,
): Promise<void> {
  await apiFetch<unknown>(
    `/api/me/favorites/${encodeURIComponent(resourceId)}`,
    {
      method: active ? "PUT" : "DELETE",
      body: active ? JSON.stringify({}) : undefined,
    },
  );
}

export async function getFavoriteStatus(resourceId: string): Promise<boolean> {
  const payload = await apiFetch<unknown>(
    `/api/me/favorites/${encodeURIComponent(resourceId)}/status`,
  );
  const data = asRecord(asRecord(payload).data ?? payload);
  return data.isFavorite === true;
}

export async function trackLinkOpen(resourceId: string): Promise<void> {
  await apiFetch<unknown>(
    `/api/me/downloads/${encodeURIComponent(resourceId)}`,
    { method: "POST", body: JSON.stringify({}) },
  );
}

export async function submitReport(values: {
  resourceId: string;
  reason: string;
  details: string;
}): Promise<void> {
  await apiFetch<unknown>("/api/me/reports", {
    method: "POST",
    body: JSON.stringify(values),
  });
}

export async function getMemberCollection(
  path:
    | "/api/me/uploads"
    | "/api/me/favorites"
    | "/api/me/downloads"
    | "/api/me/reports",
  page = 1,
  limit = 20,
): Promise<MemberCollectionPage> {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  const payload = await apiFetch<unknown>(`${path}?${params.toString()}`);
  const result = getListPayload(payload, page, limit);
  return {
    items: result.values,
    total: result.total,
    page: result.page,
    limit: result.limit,
    totalPages: result.totalPages,
  };
}

export type MemberPreferences = {
  collections: { id: string; name: string; resourceIds: string[] }[];
  customTags: { id: string; name: string; resourceIds: string[] }[];
  addedDates: Record<string, string>;
  tagColors: Record<string, string>;
};

export async function getMemberPreferences(): Promise<MemberPreferences> {
  const payload = await apiFetch<unknown>("/api/me/preferences");
  const record = asRecord(asRecord(payload).data ?? payload);
  return {
    collections: Array.isArray(record.collections) ? record.collections as MemberPreferences["collections"] : [],
    customTags: Array.isArray(record.customTags) ? record.customTags as MemberPreferences["customTags"] : [],
    addedDates: asRecord(record.addedDates) as Record<string, string>,
    tagColors: asRecord(record.tagColors) as Record<string, string>,
  };
}

export async function updateMemberPreferences(
  preferences: MemberPreferences,
): Promise<void> {
  await apiFetch<unknown>("/api/me/preferences", {
    method: "PATCH",
    body: JSON.stringify(preferences),
  });
}

export async function updateResourceStatus(
  id: string,
  status: string,
  decisionNotes: string,
): Promise<void> {
  await apiFetch<unknown>(`/api/resources/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, decisionNotes }),
  });
}

export async function getReports(): Promise<unknown[]> {
  const payload = await apiFetch<unknown>("/api/reports");
  return getListPayload(payload).values;
}

export async function decideReport(
  id: string,
  status: "REVIEWED" | "DISMISSED",
  decisionNotes: string,
): Promise<void> {
  await apiFetch<unknown>(`/api/reports/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status, decisionNotes }),
  });
}

export async function getAdminUsers(query = ""): Promise<unknown[]> {
  const payload = await apiFetch<unknown>(
    `/api/admin/users${query ? `?q=${encodeURIComponent(query)}` : ""}`,
  );
  return getListPayload(payload).values;
}

export async function getAdminStats(): Promise<Record<string, unknown>> {
  const payload = await apiFetch<unknown>("/api/admin/stats");
  const record = asRecord(payload);
  return asRecord(record.data ?? payload);
}

export async function updateAdminUser(
  id: string,
  values:
    | { role: Role }
    | { banned: false }
    | { banned: true; reason: string },
): Promise<void> {
  const action = "role" in values ? "role" : "ban";
  await apiFetch<unknown>(
    `/api/admin/users/${encodeURIComponent(id)}/${action}`,
    {
    method: "PATCH",
    body: JSON.stringify(values),
    },
  );
}

export async function getAdminCategories(): Promise<Category[]> {
  const payload = await apiFetch<unknown>("/api/admin/categories");
  const { values } = getListPayload(payload);
  return values
    .map(normalizeCategory)
    .filter((category): category is Category => Boolean(category));
}

export async function createAdminCategory(values: {
  name: string;
  description: string;
}): Promise<void> {
  await apiFetch<unknown>("/api/admin/categories", {
    method: "POST",
    body: JSON.stringify(values),
  });
}

export async function updateAdminCategory(
  id: string,
  values: { name?: string; description?: string; isActive?: boolean },
): Promise<void> {
  await apiFetch<unknown>(`/api/admin/categories/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(values),
  });
}

export async function deactivateAdminCategory(id: string): Promise<void> {
  await apiFetch<unknown>(`/api/admin/categories/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
