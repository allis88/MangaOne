import type {
  AiStatus,
  ChatEvent,
  ChatMessage,
  HistoryItem,
  RecommendationResult,
  TasteInsight,
  AdminCommentItem,
  AdminUserItem,
  ApprovalStatus,
  CommentItem,
  CommentTarget,
  PlatformOverview,
  PublisherOverview,
  Role,
  SeriesAdminItem,
  ChapterInput,
  ChapterItem,
  ChapterView,
  ContinueItem,
  LibraryItem,
  LibraryState,
  LoginResponse,
  PopularItem,
  ReadingStatus,
  SeriesDetail,
  SeriesInput,
  User,
} from "./types";

// Local development (.env.local): talk to the API on :5050 directly.
// Not set (Docker): use the same address as the website; Next.js forwards /api to the API (see next.config.ts).
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// All calls go through here. credentials: "include" sends the login cookie to the API.
async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    // File uploads (FormData) set their own Content-Type; everything else is JSON
    const isUpload = options.body instanceof FormData;
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials: "include",
      headers: isUpload ? options.headers : { "Content-Type": "application/json", ...options.headers },
    });
  } catch {
    throw new ApiError("Can't reach the server. Is the backend running?", 0);
  }

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const fallback =
      res.status === 401
        ? "Please log in again."
        : res.status === 403
          ? "You don't have permission to do that."
          : `Request failed (${res.status}).`;
    throw new ApiError(body?.error ?? fallback, res.status);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

const json = (body: unknown) => JSON.stringify(body);

export function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : "Something went wrong.";
}

// Turns an API path like "/api/users/3/avatar?v=1" into a full URL for <img src>
export const assetUrl = (path: string | null | undefined) => (path ? `${API_URL}${path}` : null);

// ---------- Auth ----------
export const login = (username: string, password: string) =>
  request<LoginResponse>("/api/auth/login", { method: "POST", body: json({ username, password }) });
export const register = (username: string, displayName: string, password: string) =>
  request<LoginResponse>("/api/auth/register", { method: "POST", body: json({ username, displayName, password }) });
export const verifyTwoFactor = (pendingToken: string, code: string) =>
  request<LoginResponse>("/api/auth/2fa/verify", { method: "POST", body: json({ pendingToken, code }) });
export const logout = () => request<void>("/api/auth/logout", { method: "POST" });
export const getMe = () => request<User>("/api/auth/me");

// ---------- Your profile ----------
export const updateProfile = (displayName: string, bio: string) =>
  request<User>("/api/me/profile", { method: "PUT", body: json({ displayName, bio }) });

export const changePassword = (currentPassword: string, newPassword: string) =>
  request<void>("/api/me/password", { method: "PUT", body: json({ currentPassword, newPassword }) });

export function uploadAvatar(file: File) {
  const form = new FormData();
  form.append("file", file);
  return request<User>("/api/me/avatar", { method: "POST", body: form });
}

export const removeAvatar = () => request<User>("/api/me/avatar", { method: "DELETE" });

// ---------- Reader ----------
export function getLibrary(filters: { readingStatus?: ReadingStatus; search?: string; favorites?: boolean }) {
  const params = new URLSearchParams();
  if (filters.readingStatus) params.set("readingStatus", filters.readingStatus);
  if (filters.search) params.set("search", filters.search);
  if (filters.favorites) params.set("favorites", "true");
  const qs = params.toString();
  return request<LibraryItem[]>(`/api/library${qs ? `?${qs}` : ""}`);
}

export const getPopular = (limit = 12) => request<PopularItem[]>(`/api/popular?limit=${limit}`);

// 204 (nothing started yet) comes back as undefined -> null
export const getContinueReading = async () =>
  (await request<ContinueItem | undefined>("/api/library/continue")) ?? null;

export const getSeries = (id: number) => request<SeriesDetail>(`/api/series/${id}`);

export const setLibraryState = (seriesId: number, state: { readingStatus: ReadingStatus | null; isFavorite: boolean }) =>
  request<LibraryState>(`/api/series/${seriesId}/library`, { method: "PUT", body: json(state) });

export const getChapter = (id: number) => request<ChapterView>(`/api/chapters/${id}`);

export const setChapterRead = (id: number, isRead: boolean) =>
  request<ChapterItem>(`/api/chapters/${id}/read`, { method: "PATCH", body: json({ isRead }) });

export const saveChapterPage = (id: number, lastReadPage: number) =>
  request<ChapterItem>(`/api/chapters/${id}/progress`, { method: "PATCH", body: json({ lastReadPage }) });

// ---------- Comments ----------
const commentPath = (t: CommentTarget) => `/api/${t.kind === "series" ? "series" : "chapters"}/${t.id}/comments`;

export const getComments = (target: CommentTarget) => request<CommentItem[]>(commentPath(target));

export const postComment = (target: CommentTarget, body: string) =>
  request<CommentItem>(commentPath(target), { method: "POST", body: json({ body }) });

export const deleteComment = (id: number) => request<void>(`/api/comments/${id}`, { method: "DELETE" });

// ---------- Publisher (and admin) ----------
type SeriesSaved = { id: number; title: string; approvalStatus: ApprovalStatus };

export const createSeries = (input: SeriesInput) =>
  request<SeriesSaved>("/api/series", { method: "POST", body: json(input) });

export const updateSeries = (id: number, input: SeriesInput) =>
  request<SeriesSaved>(`/api/series/${id}`, { method: "PUT", body: json(input) });

export const deleteSeries = (id: number) => request<void>(`/api/series/${id}`, { method: "DELETE" });

export const addChapter = (seriesId: number, input: ChapterInput) =>
  request<{ id: number }>(`/api/series/${seriesId}/chapters`, { method: "POST", body: json(input) });

export const deleteChapter = (id: number) => request<void>(`/api/chapters/${id}`, { method: "DELETE" });

export const getMySeries = () => request<SeriesAdminItem[]>("/api/publisher/series");
export const getPublisherOverview = () => request<PublisherOverview>("/api/publisher/overview");

// ---------- Admin ----------
export const getOverview = () => request<PlatformOverview>("/api/admin/overview");

export const getAdminSeries = (status?: ApprovalStatus) =>
  request<SeriesAdminItem[]>(`/api/admin/series${status ? `?status=${status}` : ""}`);

export const approveSeries = (id: number) => request<void>(`/api/admin/series/${id}/approve`, { method: "POST" });

export const rejectSeries = (id: number, reason: string) =>
  request<void>(`/api/admin/series/${id}/reject`, { method: "POST", body: json({ reason }) });

export const getUsers = (search?: string) =>
  request<AdminUserItem[]>(`/api/admin/users${search ? `?search=${encodeURIComponent(search)}` : ""}`);

export const setUserRole = (id: number, role: Role) =>
  request<User>(`/api/admin/users/${id}/role`, { method: "PUT", body: json({ role }) });

export const banUser = (id: number, reason: string) =>
  request<User>(`/api/admin/users/${id}/ban`, { method: "POST", body: json({ reason }) });

export const unbanUser = (id: number) => request<User>(`/api/admin/users/${id}/unban`, { method: "POST" });

export const deleteUser = (id: number) => request<void>(`/api/admin/users/${id}`, { method: "DELETE" });

export const getRecentComments = (limit = 100) => request<AdminCommentItem[]>(`/api/admin/comments?limit=${limit}`);

// ---------- Reading history + AI ----------

export const getHistory = (limit = 100) => request<HistoryItem[]>(`/api/history?limit=${limit}`);
export const getRecommendations = (limit = 8) => request<RecommendationResult>(`/api/recommendations?limit=${limit}`);
export const getInsight = () => request<TasteInsight>("/api/recommendations/insight");
export const getAiStatus = () => request<AiStatus>("/api/ai/status");

// The answer streams in as NDJSON (one JSON event per line), so it appears word by word.
export async function streamChat(
  body: { messages: Pick<ChatMessage, "role" | "content">[]; seriesId?: number; chapterId?: number },
  onEvent: (event: ChatEvent) => void,
  signal: AbortSignal,
) {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/ai/chat`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: json(body),
      signal,
    });
  } catch (e) {
    if (signal.aborted) throw e;
    throw new ApiError("Can't reach the server. Is the backend running?", 0);
  }
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => null);
    throw new ApiError(
      data?.error ?? (res.status === 429 ? "Too many messages. Wait a minute and try again." : `Request failed (${res.status}).`),
      res.status,
    );
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline: number;
    while ((newline = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line) onEvent(JSON.parse(line) as ChatEvent);
    }
  }
}
