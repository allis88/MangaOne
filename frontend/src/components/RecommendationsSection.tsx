"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { errorMessage, getInsight, getRecommendations } from "@/lib/api";
import type { RecommendationResult, TasteInsight } from "@/lib/types";
import Cover from "./Cover";
import { SparklesIcon } from "./icons";

// "Recommended for you": ranked from your reading history, plus Manga Buddy's short analysis of your taste.
// refreshKey changes when you change a shelf/favorite on the library page, so the picks follow along.
export default function RecommendationsSection({ refreshKey = 0 }: { refreshKey?: number }) {
  const [result, setResult] = useState<RecommendationResult | null>(null);
  const [insight, setInsight] = useState<TasteInsight | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    // Wait a moment after a change so clicking several stars doesn't ask the AI many times
    const timer = setTimeout(() => {
      getRecommendations(10)
        .then((data) => {
          if (!active) return;
          setResult(data);
          setError(null);
          if (!data.personalized) return;
          setInsightLoading(true);
          return getInsight().then((text) => active && setInsight(text));
        })
        .catch((e) => active && setError(errorMessage(e)))
        .finally(() => active && setInsightLoading(false));
    }, refreshKey === 0 ? 0 : 800);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [refreshKey]);

  if (error || !result || result.items.length === 0) return null;   // a bonus section: just hide it on problems

  return (
    <section className="space-y-4" aria-labelledby="recommended-heading">
      <div>
        <h2 id="recommended-heading" className="flex items-center gap-2 font-display text-3xl font-bold text-white">
          Recommended for you<span className="text-accent">.</span>
        </h2>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
          <SparklesIcon size={15} className="text-accent-soft" />
          {result.personalized
            ? `Based on your reading history${result.topGenres.length ? ` · you like ${result.topGenres.join(", ")}` : ""}`
            : "Popular picks for now. Read a few chapters and these become personal."}
        </p>
      </div>

      {/* Manga Buddy's take on your taste */}
      {result.personalized && (insightLoading || insight) && (
        <div className="flex gap-3 rounded-2xl border border-accent/30 bg-gradient-to-r from-accent/15 via-surface to-surface p-4 sm:p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-accent-soft">
            <SparklesIcon size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white">
              Manga Buddy&apos;s take
              {insight && !insight.fromAi && <span className="ml-2 font-normal text-muted">(AI offline, simple summary)</span>}
            </p>
            {insightLoading && !insight ? (
              <div className="mt-2 space-y-2" aria-label="Analyzing your reading history">
                <div className="h-3 w-full animate-pulse rounded bg-surface-3" />
                <div className="h-3 w-4/5 animate-pulse rounded bg-surface-3" />
                <p className="text-xs text-muted">Analyzing your reading history…</p>
              </div>
            ) : (
              <p className="mt-1 leading-relaxed text-slate-200">{insight?.text}</p>
            )}
          </div>
        </div>
      )}

      <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0">
        {result.items.map((item) => (
          <li key={item.id} className="w-40 shrink-0 snap-start sm:w-48">
            <Link href={`/series/${item.id}`} className="group block">
              <div className="relative overflow-hidden rounded-xl border border-line">
                <Cover url={item.coverImageUrl} title={item.title} className="aspect-[3/4] w-full transition duration-300 group-hover:scale-[1.03]" />
                {result.personalized && item.matchPercent > 0 && (
                  <span className="absolute left-2 top-2 rounded-md bg-black/70 px-2 py-0.5 text-xs font-semibold text-emerald-300 backdrop-blur-sm">
                    {item.matchPercent}% match
                  </span>
                )}
              </div>
              <p className="mt-2 truncate font-display font-semibold text-white group-hover:text-accent-soft">{item.title}</p>
              <p className="truncate text-xs text-muted">{item.genre} · {item.chapterCount} chapters</p>
              <p className="mt-1 line-clamp-2 text-xs text-accent-soft">{item.reason}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
