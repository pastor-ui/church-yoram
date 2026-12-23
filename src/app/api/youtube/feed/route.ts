import { NextRequest, NextResponse } from "next/server";
import { demo } from "@/lib/demo";

export interface YoutubeVideo {
  videoId: string;
  title: string;
  publishedAt: string;
  thumbnailUrl: string;
  videoUrl: string;
}

const RECENT_VIDEO_COUNT = 6;

const ALLOWED_YT_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
]);

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isNaN(code) ? "" : String.fromCodePoint(code);
    })
    .replace(/&#([0-9]+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isNaN(code) ? "" : String.fromCodePoint(code);
    })
    .trim();
}

function parseEntry(entry: string): YoutubeVideo | null {
  const videoIdMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i);
  const titleMatch = entry.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pubMatch = entry.match(/<published>([^<]+)<\/published>/i);

  const videoId = videoIdMatch?.[1]?.trim() || "";
  if (!/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) return null;

  return {
    videoId,
    title: titleMatch?.[1] ? decodeXmlEntities(titleMatch[1]) : "",
    publishedAt: pubMatch?.[1]?.trim() || "",
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
  };
}

/** 최근 영상부터. 재생목록은 넣은 순서대로 오기 때문에 올린 날짜로 다시 정렬합니다. */
function parseRecentVideos(xml: string): YoutubeVideo[] {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)]
    .map((match) => parseEntry(match[1]))
    .filter((video): video is YoutubeVideo => video !== null)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, RECENT_VIDEO_COUNT);
}

async function resolveRssFeedUrl(rawUrl: string): Promise<string | null> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YT_HOSTS.has(host)) return null;

  // 1) 재생목록 주소 (list=PL... 등)
  const listId = parsed.searchParams.get("list")?.trim() || "";
  if (listId && /^[a-zA-Z0-9_-]{8,80}$/.test(listId)) {
    return `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(listId)}`;
  }

  // 2) 채널 ID 주소 (/channel/UC...)
  const channelPathMatch = parsed.pathname.match(
    /\/channel\/(UC[a-zA-Z0-9_-]{18,40})/
  );
  if (channelPathMatch?.[1]) {
    return `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelPathMatch[1])}`;
  }

  // 3) 핸들 / 커스텀 주소 (/@..., /c/..., /user/...) → HTML에서 RSS 링크 또는 channel_id 안전 추출
  try {
    const canonical = `https://www.youtube.com${parsed.pathname}`;
    const res = await fetch(canonical, {
      method: "GET",
      signal: AbortSignal.timeout(6500),
      next: { revalidate: 1800 },
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; ChurchYoramFeed/1.0; +https://www.youtube.com)",
        "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8",
      },
    });
    if (!res.ok) return null;

    const html = await res.text();

    // <link rel="alternate" type="application/rss+xml" ... href="https://www.youtube.com/feeds/videos.xml?channel_id=UC...">
    const rssLinkMatch = html.match(
      /https:\/\/www\.youtube\.com\/feeds\/videos\.xml\?channel_id=(UC[a-zA-Z0-9_-]{18,40})/
    );
    if (rssLinkMatch?.[1]) {
      return `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(rssLinkMatch[1])}`;
    }

    const externalIdMatch =
      html.match(/"externalId"\s*:\s*"(UC[a-zA-Z0-9_-]{18,40})"/) ||
      html.match(/"channelId"\s*:\s*"(UC[a-zA-Z0-9_-]{18,40})"/) ||
      html.match(/\/channel\/(UC[a-zA-Z0-9_-]{18,40})/);
    if (externalIdMatch?.[1]) {
      return `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(externalIdMatch[1])}`;
    }
  } catch {
    return null;
  }

  return null;
}

async function fetchRecentVideos(
  rawUrl: string
): Promise<YoutubeVideo[]> {
  if (demo) return demo.videosFor(rawUrl);

  try {
    const feedUrl = await resolveRssFeedUrl(rawUrl);
    if (!feedUrl) return [];

    const res = await fetch(feedUrl, {
      method: "GET",
      signal: AbortSignal.timeout(6500),
      next: { revalidate: 1800 },
      headers: {
        Accept: "application/atom+xml,application/xml,text/xml;q=0.9",
      },
    });
    if (!res.ok) return [];

    return parseRecentVideos(await res.text());
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url")?.trim() || "";
  if (!url) {
    return NextResponse.json(
      { ok: true, video: null },
      {
        headers: {
          "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
        },
      }
    );
  }

  const video = (await fetchRecentVideos(url))[0] ?? null;
  return NextResponse.json(
    { ok: true, video },
    {
      headers: {
        "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
      },
    }
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      urls?: unknown;
    } | null;
    const rawUrls = Array.isArray(body?.urls)
      ? body.urls
          .filter((u): u is string => typeof u === "string" && u.trim() !== "")
          .slice(0, 12)
      : [];

    const uniqueUrls = Array.from(new Set(rawUrls));
    const entries = await Promise.all(
      uniqueUrls.map(async (u) => [u, await fetchRecentVideos(u)] as const)
    );

    const videos: Record<string, YoutubeVideo[]> =
      Object.fromEntries(entries);

    return NextResponse.json(
      { ok: true, videos },
      {
        headers: {
          "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
        },
      }
    );
  } catch {
    return NextResponse.json({ ok: true, videos: {} });
  }
}
