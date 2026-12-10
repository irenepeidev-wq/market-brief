"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Article, FeedResult, NewsSource, Sentiment } from "@/lib/news";
import { classifySentiment } from "@/lib/news";

const sources: Array<"All sources" | NewsSource> = [
  "All sources", "Yahoo Finance", "MarketWatch", "Reuters", "CNBC",
];
const PAGE_SIZE = 12;
const STORAGE_KEY = "market-brief:saved-articles:v1";
const sentimentLabel: Record<Sentiment, string> = {
  bullish: "Bullish", bearish: "Bearish", neutral: "Neutral",
};

function formatTime(value: string | null): string {
  if (!value) return "Time unavailable";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Time unavailable";
  return new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  }).format(date);
}

export default function NewsDashboard({
  articles,
  feeds,
}: {
  articles: Article[];
  feeds: FeedResult[];
}) {
  const [query, setQuery] = useState("");
  const [activeSource, setActiveSource] = useState<(typeof sources)[number]>("All sources");
  const [showSaved, setShowSaved] = useState(false);
  const [savedArticles, setSavedArticles] = useState<Article[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [storageMessage, setStorageMessage] = useState("");
  const sentinel = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
      if (Array.isArray(saved)) {
        setSavedArticles(saved.filter((item): item is Article =>
          item && typeof item.id === "string" && typeof item.title === "string" &&
          typeof item.url === "string" && typeof item.source === "string",
        ));
      }
    } catch {
      setStorageMessage("Saved articles are unavailable because browser storage is blocked.");
    }
  }, []);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const currentArticles = showSaved ? savedArticles : articles;
    return currentArticles.filter((article) => {
      const matchesSource = activeSource === "All sources" || article.source === activeSource;
      const matchesQuery = !normalized || article.title.toLowerCase().includes(normalized);
      return matchesSource && matchesQuery;
    });
  }, [activeSource, articles, query, savedArticles, showSaved]);

  useEffect(() => setVisibleCount(PAGE_SIZE), [activeSource, query, showSaved]);

  useEffect(() => {
    const target = sentinel.current;
    if (!target || visibleCount >= filtered.length) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisibleCount((count) => Math.min(count + PAGE_SIZE, filtered.length));
      }
    }, { rootMargin: "320px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [filtered.length, visibleCount]);

  const sentimentCounts = useMemo(() => {
    const counts: Record<Sentiment, number> = { bullish: 0, bearish: 0, neutral: 0 };
    filtered.forEach((article) => { counts[classifySentiment(article.title)] += 1; });
    return counts;
  }, [filtered]);
  const total = filtered.length;
  const percent = (key: Sentiment) => total ? Math.round((sentimentCounts[key] / total) * 100) : 0;
  const successfulFeeds = feeds.filter((feed) => feed.ok).length;
  const briefingDate = new Intl.DateTimeFormat("en-US", {
    weekday: "long", month: "long", day: "numeric", timeZone: "UTC",
  }).format(new Date());

  function toggleSaved(article: Article) {
    const isSaved = savedArticles.some((saved) => saved.id === article.id);
    const next = isSaved
      ? savedArticles.filter((saved) => saved.id !== article.id)
      : [article, ...savedArticles];
    setSavedArticles(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setStorageMessage("");
    } catch {
      setStorageMessage("Could not save this article. Check your browser storage settings.");
    }
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Market Brief home">
          <span className="brand-mark" aria-hidden="true"><span /><span /><span /></span>
          <span>MARKET<span className="brand-light">BRIEF</span></span>
        </a>
        <div className="topbar-right">
          <span className="live-dot" />
          <span className="topbar-status">{successfulFeeds}/{feeds.length} feeds live</span>
          <span className="topbar-divider" />
          <span className="edition">DAILY MARKET EDITION</span>
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span /> THE SIGNAL, WITHOUT THE NOISE</p>
          <h1>Markets move.<br /><em>Stay in the know.</em></h1>
          <p className="hero-description">
            A live briefing from the newsrooms shaping the financial conversation.
          </p>
        </div>
        <div className="hero-meta">
          <div className="meta-label">YOUR BRIEFING</div>
          <div className="meta-date">{briefingDate}</div>
          <div className="meta-count"><strong>{articles.length}</strong> headlines gathered</div>
        </div>
      </section>

      <section className="sentiment-panel" aria-labelledby="sentiment-title">
        <div className="sentiment-heading">
          <div>
            <p className="section-kicker">THE MOOD CHECK</p>
            <h2 id="sentiment-title">Headline sentiment</h2>
          </div>
          <span className="sentiment-scope">Filtered headlines | {total}</span>
        </div>
        <div
          className="sentiment-bar"
          role="img"
          aria-label={percent("bullish") + "% bullish, " + percent("neutral") + "% neutral, " + percent("bearish") + "% bearish"}
        >
          <span className="bar-bullish" style={{ width: percent("bullish") + "%" }} />
          <span className="bar-neutral" style={{ width: percent("neutral") + "%" }} />
          <span className="bar-bearish" style={{ width: percent("bearish") + "%" }} />
        </div>
        <div className="sentiment-legend">
          {(["bullish", "neutral", "bearish"] as Sentiment[]).map((key) => (
            <div className="legend-item" key={key}>
              <span className={"legend-dot " + key} />
              <span className="legend-name">{sentimentLabel[key]}</span>
              <strong>{percent(key)}%</strong>
              <span className="legend-count">{sentimentCounts[key]}</span>
            </div>
          ))}
        </div>
        <p className="sentiment-note">A simple keyword read of headlines, not investment analysis.</p>
      </section>

      <section className="news-section">
        <div className="news-title-row">
          <div>
            <p className="section-kicker">CURATED FROM THE WIRES</p>
            <h2>Latest headlines <span className="headline-count">{filtered.length}</span></h2>
          </div>
          <button
            className={"saved-toggle " + (showSaved ? "selected" : "")}
            onClick={() => setShowSaved((value) => !value)}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.75h10v13L10 13.5l-5 3.25z" /></svg>
            {showSaved ? "All headlines" : "Read later"}
            {savedArticles.length > 0 && <span className="saved-count">{savedArticles.length}</span>}
          </button>
        </div>

        <div className="controls">
          <div className="source-filters" role="tablist" aria-label="Filter by publisher">
            {sources.map((source) => (
              <button
                key={source}
                role="tab"
                aria-selected={activeSource === source}
                className={"source-tab " + (activeSource === source ? "active" : "")}
                onClick={() => setActiveSource(source)}
              >
                {source}
              </button>
            ))}
          </div>
          <label className="search-box">
            <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.7" /><path d="m13 13 4 4" /></svg>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search headlines"
              aria-label="Search headlines by keyword"
            />
            {query && <button type="button" className="clear-search" onClick={() => setQuery("")} aria-label="Clear search">x</button>}
          </label>
        </div>

        <div className="feed-summary">
          <span>{successfulFeeds} of {feeds.length} publishers responding</span>
          <span className="summary-separator">|</span>
          <span>Newest first</span>
          <span className="summary-spacer" />
          <span className="snapshot-note">RSS snapshot updates every few minutes</span>
        </div>
        {storageMessage && <p className="inline-message" role="status">{storageMessage}</p>}
        {feeds.some((feed) => feed.usingFallback) && (
          <p className="feed-note">
            Some publisher feeds are served through Google News RSS. Links may pass through Google News before opening the publisher.
          </p>
        )}
        {successfulFeeds === 0 && (
          <p className="feed-note">Publisher feeds did not respond. Refresh in a few minutes to try again.</p>
        )}

        {filtered.length > 0 ? (
          <div className="article-grid">
            {filtered.slice(0, visibleCount).map((article, index) => {
              const sentiment = classifySentiment(article.title);
              const saved = savedArticles.some((savedArticle) => savedArticle.id === article.id);
              return (
                <article
                  className="article-card"
                  key={article.id}
                  style={{ animationDelay: String(Math.min(index % PAGE_SIZE, 8) * 45) + "ms" }}
                >
                  <div className="card-topline">
                    <span className={"publisher publisher-" + article.source.toLowerCase().replaceAll(" ", "-")}>
                      <span className="publisher-dot" />{article.source}
                    </span>
                    <button
                      className={"bookmark " + (saved ? "is-saved" : "")}
                      onClick={() => toggleSaved(article)}
                      aria-label={saved ? "Remove from read later" : "Save for later"}
                      title={saved ? "Remove from read later" : "Save for later"}
                    >
                      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.75h10v13L10 13.5l-5 3.25z" /></svg>
                    </button>
                  </div>
                  <a className="article-link" href={article.url} target="_blank" rel="noreferrer">
                    <h3>{article.title}</h3>
                    <span className="open-arrow" aria-hidden="true">-&gt;</span>
                  </a>
                  <div className="card-footer">
                    <time dateTime={article.publishedAt ?? undefined}>{formatTime(article.publishedAt)}</time>
                    <span className={"sentiment-pill " + sentiment}>{sentimentLabel[sentiment]}</span>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <span className="empty-icon">+</span>
            <h3>{showSaved ? "Nothing saved here yet" : "No headlines match this view"}</h3>
            <p>{showSaved ? "Bookmark a headline and it will be waiting here." : "Try another source or a shorter search."}</p>
          </div>
        )}

        <div ref={sentinel} className="scroll-sentinel" aria-hidden="true" />
        {visibleCount < filtered.length && (
          <button className="load-more" onClick={() => setVisibleCount((count) => Math.min(count + PAGE_SIZE, filtered.length))}>
            Load more headlines <span>+</span>
          </button>
        )}
      </section>

      <footer className="site-footer">
        <a className="brand footer-brand" href="/">
          <span className="brand-mark" aria-hidden="true"><span /><span /><span /></span>
          <span>MARKET<span className="brand-light">BRIEF</span></span>
        </a>
        <p>Headlines belong to their publishers. Follow links to read the full story.</p>
        <span className="footer-right">BUILT FOR A CLEARER VIEW</span>
      </footer>
    </main>
  );
}
