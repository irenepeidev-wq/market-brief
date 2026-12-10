# Market Brief

A responsive financial news briefing built with Next.js App Router. It gathers RSS headlines from Yahoo Finance, MarketWatch, Reuters, and CNBC, with publisher-aware fallbacks when a feed is unavailable.

## Links

- GitHub repository: https://github.com/irenepeidev-wq/market-brief
- Live Vercel deployment: https://market-brief-beige.vercel.app/

## Features

- Server-rendered initial briefing with five-minute feed revalidation and isolated request timeouts.
- Client-side filtering by publisher and keyword.
- Infinite scroll progressively reveals older stories from the current RSS snapshot, with a manual load-more fallback.
- Read-later bookmarks persist in browser localStorage on the current device.
- A sentiment bar and per-headline labels use a small, transparent bullish/bearish keyword list. This is not investment analysis.
- Responsive headline cards retain publisher attribution and link to the original article or RSS intermediary.

Yahoo Finance, MarketWatch, and CNBC publisher feeds are preferred where available. Reuters uses Google News domain-filtered RSS; Google News RSS is also used as a fallback for publisher feeds that do not respond. Intermediary links may redirect through Google News.

## Run locally

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. Build and run the production server with:

```bash
npm run build
npm start
```

## Deployment

The project is deployed to Vercel with automatic deployments from the GitHub repository. No environment variables are required.

## Feed and content notes

The app displays headline text, publisher, publication time, and article links. Headlines link to the publisher or the RSS intermediary. Feed availability and history are controlled by each publisher; a failed feed is reported rather than replaced with fabricated headlines.
