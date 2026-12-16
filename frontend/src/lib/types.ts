// Shapes that match the JSON from the C# API.

export type Role = "reader" | "publisher" | "admin";

export interface User {
  id: number;
  username: string;
  displayName: string;
  role: Role;
  twoFactorEnabled: boolean;
  bio: string;
  avatarUrl: string | null;   // relative to the API, use assetUrl()
  createdAt: string;
}

export type ApprovalStatus = "pending" | "approved" | "rejected";

// Publisher + admin series lists
export interface SeriesAdminItem {
  id: number;
  title: string;
  author: string;
  genre: string;
  description: string;
  coverImageUrl: string | null;
  status: SeriesStatus;
  approvalStatus: ApprovalStatus;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  submittedById: number | null;
  submittedBy: string | null;
  chapterCount: number;
  readers: number;
  favorites: number;
  comments: number;
}

export interface AdminUserItem {
  id: number;
  username: string;
  displayName: string;
  role: Role;
  avatarUrl: string | null;
  bio: string;
  isBanned: boolean;
  banReason: string | null;
  bannedAt: string | null;
  twoFactorEnabled: boolean;
  createdAt: string;
  seriesCount: number;
  commentCount: number;
}

export interface AdminCommentItem {
  id: number;
  body: string;
  createdAt: string;
  userId: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  seriesId: number;
  seriesTitle: string;
  chapterId: number | null;
  chapterNumber: number | null;
}

export interface PlatformOverview {
  users: number;
  readers: number;
  publishers: number;
  admins: number;
  banned: number;
  series: number;
  pendingSeries: number;
  rejectedSeries: number;
  chapters: number;
  comments: number;
}

export interface PublisherOverview {
  series: number;
  approved: number;
  pending: number;
  rejected: number;
  chapters: number;
  readers: number;
  favorites: number;
  comments: number;
}

// What /auth/login, /auth/register and /auth/2fa/verify answer.
export type LoginResponse =
  | { status: "ok"; user: User }
  | { status: "2fa_required"; pendingToken: string }
  | { status: "2fa_setup"; pendingToken: string; secret: string; otpauthUri: string };

export interface PopularItem {
  rank: number;
  id: number;
  title: string;
  author: string;
  genre: string;
  coverImageUrl: string | null;
  readers: number;
  favorites: number;
  popularity: number;
}

export interface ContinueItem {
  seriesId: number;
  seriesTitle: string;
  genre: string;
  coverImageUrl: string | null;
  chapterId: number;
  chapterNumber: number;
  chapterTitle: string;
  page: number;
  pageCount: number;
  readPercent: number;
}

export type ReadingStatus = "reading" | "plan_to_read" | "completed" | "on_hold" | "dropped";
export type SeriesStatus = "ongoing" | "completed" | "hiatus";

export interface LibraryItem {
  id: number;
  title: string;
  author: string;
  genre: string;
  coverImageUrl: string | null;
  status: SeriesStatus;
  chapterCount: number;
  readChapters: number;
  readPercent: number;
  readingStatus: ReadingStatus | null;
  isFavorite: boolean;
  continueChapterId: number | null;
  popularity: number;
  createdAt: string;
}

export interface ChapterItem {
  id: number;
  chapterNumber: number;
  title: string;
  pageCount: number;
  isRead: boolean;
  lastReadPage: number;
}

export interface NextChapter {
  id: number;
  chapterNumber: number;
  title: string;
  lastReadPage: number;
}

export interface SeriesDetail {
  id: number;
  title: string;
  author: string;
  genre: string;
  description: string;
  coverImageUrl: string | null;
  status: SeriesStatus;
  chapterCount: number;
  readChapters: number;
  readPercent: number;
  readingStatus: ReadingStatus | null;
  isFavorite: boolean;
  continueReading: NextChapter | null;
  chapters: ChapterItem[];
  approvalStatus: ApprovalStatus;
  reviewNote: string | null;
  canManage: boolean;   // you're its publisher or an admin
}

export interface ChapterView {
  id: number;
  mangaSeriesId: number;
  seriesTitle: string;
  chapterNumber: number;
  title: string;
  pageUrls: string[];
  isRead: boolean;
  lastReadPage: number;
  previousChapterId: number | null;
  nextChapterId: number | null;
}

export interface LibraryState {
  seriesId: number;
  readingStatus: ReadingStatus | null;
  isFavorite: boolean;
}

export interface CommentItem {
  id: number;
  userId: number;
  username: string;
  displayName: string;
  role: Role;
  avatarUrl: string | null;
  body: string;
  createdAt: string;
  canDelete: boolean;
}

// What a comment section belongs to
export type CommentTarget = { kind: "series"; id: number } | { kind: "chapter"; id: number };

export interface SeriesInput {
  title: string;
  author: string;
  genre: string;
  description: string;
  coverImageUrl: string | null;
  status: SeriesStatus;
}

export interface ChapterInput {
  chapterNumber: number;
  title: string;
  pageUrls: string[];
}

// ---------- Reading history + AI ----------

export type HistoryItem = {
  chapterId: number;
  chapterNumber: number;
  chapterTitle: string;
  seriesId: number;
  seriesTitle: string;
  genre: string;
  coverImageUrl: string | null;
  page: number;
  pageCount: number;
  isRead: boolean;
  lastReadAt: string;
};

export type RecommendationItem = {
  id: number;
  title: string;
  author: string;
  genre: string;
  coverImageUrl: string | null;
  description: string;
  chapterCount: number;
  matchPercent: number;
  reason: string;
  becauseOfId: number | null;
};

export type RecommendationResult = {
  personalized: boolean;
  aiRanked: boolean;
  topGenres: string[];
  items: RecommendationItem[];
};

export type TasteInsight = { text: string; fromAi: boolean };

export type AiStatus = { online: boolean; chatReady: boolean; embedReady: boolean; chatModel: string; embedModel: string };

export type ChatCard = { id: number; title: string; genre: string; coverImageUrl: string | null };

export type ChatMessage = { role: "user" | "assistant"; content: string; cards?: ChatCard[]; error?: boolean };

export type ChatEvent =
  | { type: "token"; text: string }
  | { type: "cards"; cards: ChatCard[] }
  | { type: "done" }
  | { type: "error"; message: string };
