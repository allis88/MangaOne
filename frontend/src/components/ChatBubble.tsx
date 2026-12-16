"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { errorMessage, getAiStatus, streamChat } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { AiStatus, ChatMessage } from "@/lib/types";
import Cover from "./Cover";
import { SendIcon, SparklesIcon, StopIcon, TrashIcon, XIcon } from "./icons";

const MAX = 1000;

const suggestions = [
  "What does isekai mean?",
  "Recommend me something based on what I've read",
  "Something dark with sword fights and revenge",
  "What's the difference between manga and manhwa?",
];

// The conversation survives page changes and reloads (until the tab is closed)
const storageKey = (userId: number) => `manga-buddy-${userId}`;

function loadMessages(userId: number | undefined): ChatMessage[] {
  if (!userId) return [];
  try {
    return JSON.parse(sessionStorage.getItem(storageKey(userId)) ?? "[]") as ChatMessage[];
  } catch {
    return [];
  }
}

// **bold** and line breaks; everything else stays plain text (React escapes it)
function Formatted({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, i) =>
        line.trim() === "" ? (
          <span key={i} className="block h-2" />
        ) : (
          <span key={i} className="block">
            {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
              part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
                <strong key={j} className="font-semibold text-white">{part.slice(2, -2)}</strong>
              ) : (
                part
              ),
            )}
          </span>
        ),
      )}
    </>
  );
}

export default function ChatBubble() {
  const { user } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadMessages(user?.id));
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [status, setStatus] = useState<AiStatus | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Which manga the user is looking at, so "tell me about this manga" works
  const seriesId = Number(pathname.match(/^\/series\/(\d+)/)?.[1]) || undefined;
  const chapterId = Number(pathname.match(/^\/read\/(\d+)/)?.[1]) || undefined;
  const onMangaPage = Boolean(seriesId || chapterId);

  useEffect(() => {
    if (!user) return;
    try {
      sessionStorage.setItem(storageKey(user.id), JSON.stringify(messages.slice(-40)));
    } catch {
      // private mode / storage full: the chat just won't survive a reload
    }
  }, [messages, user]);

  // When opened: check if the AI is running, focus the input, close on Escape
  useEffect(() => {
    if (!open) return;
    let active = true;
    getAiStatus()
      .then((s) => active && setStatus(s))
      .catch(() => active && setStatus(null));
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      active = false;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Keep the newest message in view
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, open]);

  // Stop a running answer if the bubble disappears (logout, leaving the page)
  useEffect(() => () => abortRef.current?.abort(), []);

  if (!user) return null;

  const offline = status !== null && !status.chatReady;

  function updateLast(change: (m: ChatMessage) => ChatMessage) {
    setMessages((prev) => [...prev.slice(0, -1), change(prev[prev.length - 1])]);
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || streaming) return;

    // Failed answers aren't sent back to the AI
    const history = [...messages.filter((m) => !m.error && m.content), { role: "user" as const, content }];
    setMessages((prev) => [...prev, { role: "user", content }, { role: "assistant", content: "" }]);
    setInput("");
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await streamChat(
        { messages: history.slice(-12).map(({ role, content }) => ({ role, content })), seriesId, chapterId },
        (event) => {
          if (event.type === "token") updateLast((m) => ({ ...m, content: m.content + event.text }));
          else if (event.type === "cards") updateLast((m) => ({ ...m, cards: event.cards }));
          else if (event.type === "error") updateLast((m) => (m.content ? m : { ...m, content: event.message, error: true }));
        },
        controller.signal,
      );
    } catch (e) {
      updateLast((m) =>
        controller.signal.aborted
          ? m.content ? m : { ...m, content: "Stopped.", error: true }
          : { ...m, content: errorMessage(e), error: true },
      );
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  function clearChat() {
    abortRef.current?.abort();
    setMessages([]);
  }

  const shownSuggestions = onMangaPage ? ["Tell me about this manga", ...suggestions.slice(0, 3)] : suggestions;
  const last = messages[messages.length - 1];

  return (
    <>
      {/* The round button */}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close Manga Buddy" : "Open Manga Buddy, the AI assistant"}
        aria-expanded={open}
        className={`fixed bottom-5 right-5 z-40 h-14 w-14 items-center justify-center rounded-full bg-accent text-white shadow-lg shadow-accent/30 transition hover:scale-105 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          open ? "hidden sm:flex" : "flex"
        }`}
      >
        {open ? <XIcon size={22} /> : <SparklesIcon size={24} />}
      </button>

      {/* The chat panel: full screen on phones, a floating window on bigger screens */}
      {open && (
        <div
          role="dialog"
          aria-label="Manga Buddy chat"
          className="fixed inset-0 z-50 flex flex-col bg-bg sm:inset-auto sm:bottom-24 sm:right-5 sm:h-[600px] sm:max-h-[calc(100dvh-8rem)] sm:w-[400px] sm:overflow-hidden sm:rounded-2xl sm:border sm:border-line sm:bg-surface sm:shadow-2xl sm:shadow-black/50"
        >
          {/* Header */}
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/20 text-accent-soft">
              <SparklesIcon size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display font-semibold text-white">Manga Buddy</p>
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <span
                  className={`h-2 w-2 rounded-full ${status === null ? "bg-slate-500" : offline ? "bg-red-400" : "bg-emerald-400"}`}
                />
                {status === null ? "Checking…" : offline ? "Offline" : "Online · runs locally"}
              </p>
            </div>
            {messages.length > 0 && (
              <button onClick={clearChat} aria-label="Clear chat" title="Clear chat" className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-white">
                <TrashIcon size={16} />
              </button>
            )}
            <button onClick={() => setOpen(false)} aria-label="Close chat" className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-white">
              <XIcon size={18} />
            </button>
          </div>

          {offline && (
            <p role="status" className="border-b border-red-400/20 bg-red-400/10 px-4 py-2 text-xs text-red-200">
              {status?.online
                ? `The AI model isn't downloaded yet (${status.chatModel}).`
                : "Manga Buddy is offline right now. The AI (Ollama) isn't running on the server."}
            </p>
          )}

          {/* Messages */}
          <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
            {messages.length === 0 ? (
              <div className="space-y-4 pt-4 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/15 text-accent-soft">
                  <SparklesIcon size={28} />
                </span>
                <div>
                  <p className="font-display text-lg font-semibold text-white">Hi {user.displayName.split(" ")[0]}!</p>
                  <p className="mt-1 text-sm text-muted">
                    Ask me what a word means, or describe what you feel like reading and I&apos;ll find the closest manga.
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  {shownSuggestions.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      disabled={offline}
                      className="rounded-xl border border-line bg-surface-2/40 px-3.5 py-2.5 text-left text-sm text-slate-200 transition hover:border-accent/50 hover:bg-surface-2 disabled:opacity-50"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, i) =>
                m.role === "user" ? (
                  <div key={i} className="flex justify-end">
                    <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-accent px-3.5 py-2.5 text-sm text-white">
                      {m.content}
                    </p>
                  </div>
                ) : (
                  <div key={i} className="space-y-2">
                    <div
                      className={`max-w-[90%] break-words rounded-2xl rounded-bl-md px-3.5 py-2.5 text-sm leading-relaxed ${
                        m.error ? "border border-red-400/30 bg-red-400/10 text-red-200" : "bg-surface-2 text-slate-200"
                      }`}
                    >
                      {m.content ? (
                        <Formatted text={m.content} />
                      ) : (
                        <span className="flex items-center gap-1 py-1" aria-label="Manga Buddy is thinking">
                          {[0, 150, 300].map((delay) => (
                            <span key={delay} className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${delay}ms` }} />
                          ))}
                        </span>
                      )}
                    </div>
                    {m.cards && m.cards.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {m.cards.map((card) => (
                          <Link
                            key={card.id}
                            href={`/series/${card.id}`}
                            onClick={() => window.innerWidth < 640 && setOpen(false)}
                            className="flex w-[calc(50%-0.25rem)] items-center gap-2.5 rounded-xl border border-line bg-surface-2/40 p-2 transition hover:border-accent/50 hover:bg-surface-2"
                          >
                            <Cover url={card.coverImageUrl} title={card.title} className="aspect-[3/4] w-10 shrink-0 rounded-md" />
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium text-white">{card.title}</span>
                              <span className="block truncate text-xs text-muted">{card.genre}</span>
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ),
              )
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="border-t border-line p-3"
          >
            <div className="flex items-end gap-2">
              <label htmlFor="buddy-input" className="sr-only">Message Manga Buddy</label>
              <textarea
                id="buddy-input"
                ref={inputRef}
                rows={1}
                maxLength={MAX}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                placeholder={offline ? "Manga Buddy is offline" : "Ask anything about manga…"}
                className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-line bg-bg/60 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 field-sizing-content"
              />
              {streaming ? (
                <button type="button" onClick={() => abortRef.current?.abort()} aria-label="Stop answering" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-3 text-white transition hover:bg-surface-3/70">
                  <StopIcon size={16} />
                </button>
              ) : (
                <button type="submit" disabled={!input.trim()} aria-label="Send" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-white transition hover:bg-accent-hover disabled:opacity-40">
                  <SendIcon size={17} />
                </button>
              )}
            </div>
            <p className="mt-1.5 px-1 text-[11px] text-muted">
              {streaming && last?.content === "" ? "Thinking… a local AI can take a few seconds." : "AI can make mistakes. Enter to send, Shift+Enter for a new line."}
            </p>
          </form>
        </div>
      )}
    </>
  );
}
