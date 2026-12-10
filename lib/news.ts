export type NewsSource = "Yahoo Finance" | "MarketWatch" | "Reuters" | "CNBC";
export type Sentiment = "bullish" | "bearish" | "neutral";

export type Article = {
  id: string;
  source: NewsSource;
  title: string;
  url: string;
  publishedAt: string | null;
};

export type FeedResult = {
  source: NewsSource;
  articles: Article[];
  ok: boolean;
  usingFallback: boolean;
};

type FeedConfig = { source: NewsSource; feeds: string[] };

const feedConfigs: FeedConfig[] = [
  {
    source: "Yahoo Finance",
    feeds: [
      "https://finance.yahoo.com/news/rssindex",
      "https://news.google.com/rss/search?q=site%3Afinance.yahoo.com%2Fnews&hl=en-US&gl=US&ceid=US%3Aen",
    ],
  },
  {
    source: "MarketWatch",
    feeds: [
      "https://feeds.marketwatch.com/marketwatch/topstories/",
      "https://news.google.com/rss/search?q=site%3Amarketwatch.com&hl=en-US&gl=US&ceid=US%3Aen",
    ],
  },
  {
    source: "Reuters",
    feeds: [
      "https://news.google.com/rss/search?q=site%3Areuters.com%2Fbusiness+OR+site%3Areuters.com%2Fmarkets&hl=en-US&gl=US&ceid=US%3Aen",
    ],
  },
  {
    source: "CNBC",
    feeds: [
      "https://www.cnbc.com/id/100003114/device/rss/rss.html",
      "https://news.google.com/rss/search?q=site%3Acnbc.com&hl=en-US&gl=US&ceid=US%3Aen",
    ],
  },
];

function decodeEntities(value: string): string {
  const named: Record<string, string> = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: String.fromCharCode(160),
    quot: String.fromCharCode(34),
    ndash: String.fromCharCode(0x2013),
    mdash: String.fromCharCode(0x2014),
    rsquo: String.fromCharCode(0x2019),
    lsquo: String.fromCharCode(0x2018),
    rdquo: String.fromCharCode(0x201d),
    ldquo: String.fromCharCode(0x201c),
    hellip: String.fromCharCode(0x2026),
    pound: String.fromCharCode(0xa3),
    euro: String.fromCharCode(0x20ac),
  };
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const hex = entity[1]?.toLowerCase() === "x";
      const point = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      return Number.isFinite(point) && point <= 0x10ffff ? String.fromCodePoint(point) : match;
    }
    return named[entity.toLowerCase()] ?? match;
  });
}

function cleanText(value: string): string {
  return decodeEntities(value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1"))
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tagValue(item: string, names: string[]): string {
  for (const name of names) {
    const pattern = "<(?:[\\w.-]+:)?" + name + "\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?" + name + "\\s*>";
    const value = new RegExp(pattern, "i").exec(item)?.[1];
    if (value) return cleanText(value);
  }
  return "";
}

function articleUrl(item: string): string | null {
  const atomLink = /<link\b[^>]*href=["']([^"']+)["'][^>]*>/i.exec(item)?.[1];
  const rssLink = tagValue(item, ["link"]);
  const raw = decodeEntities(atomLink ?? rssLink);
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function parseFeed(xml: string, source: NewsSource): Article[] {
  const items = xml.match(/<(?:item|entry)\b[^>]*>[\s\S]*?<\/(?:item|entry)\s*>/gi) ?? [];
  return items.flatMap((item) => {
    const title = tagValue(item, ["title"]);
    const url = articleUrl(item);
    if (!title || !url) return [];
    const rawDate = tagValue(item, ["pubDate", "published", "updated", "date"]);
    const date = rawDate ? new Date(rawDate) : null;
    const publishedAt = date && Number.isFinite(date.getTime()) ? date.toISOString() : null;
    return [{ id: url, source, title, url, publishedAt }];
  });
}

async function fetchSource(config: FeedConfig): Promise<FeedResult> {
  for (const [index, feedUrl] of config.feeds.entries()) {
    try {
      const response = await fetch(feedUrl, {
        headers: { "User-Agent": "MarketBrief/1.0 (financial news RSS reader)" },
        signal: AbortSignal.timeout(8_000),
        next: { revalidate: 300 },
      });
      if (!response.ok) continue;
      const articles = parseFeed(await response.text(), config.source);
      if (articles.length > 0) {
        return { source: config.source, articles, ok: true, usingFallback: index > 0 };
      }
    } catch {
      // One publisher outage should not prevent the other feeds from loading.
    }
  }
  return { source: config.source, articles: [], ok: false, usingFallback: false };
}

export async function getNewsSnapshot(): Promise<{ articles: Article[]; feeds: FeedResult[] }> {
  const feeds = await Promise.all(feedConfigs.map(fetchSource));
  const unique = new Map<string, Article>();
  for (const feed of feeds) {
    for (const article of feed.articles) {
      if (!unique.has(article.url)) unique.set(article.url, article);
    }
  }
  const articles = [...unique.values()].sort((a, b) => {
    const aTime = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const bTime = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return bTime - aTime;
  });
  return { articles, feeds };
}

const bullishTerms = [
  "advance", "beat", "bull", "buy", "climb", "gain", "growth", "high",
  "improve", "jump", "outperform", "profit", "rally", "record", "rise",
  "surge", "upgrade",
];
const bearishTerms = [
  "bear", "bust", "cut", "decline", "drop", "fall", "fear", "layoff",
  "loss", "low", "miss", "plunge", "recession", "sell", "slump",
  "downgrade", "weak",
];

export function classifySentiment(title: string): Sentiment {
  const text = title.toLowerCase();
  const bullish = bullishTerms.reduce((count, term) => count + Number(text.includes(term)), 0);
  const bearish = bearishTerms.reduce((count, term) => count + Number(text.includes(term)), 0);
  if (bullish > bearish) return "bullish";
  if (bearish > bullish) return "bearish";
  return "neutral";
}
