import { NextRequest, NextResponse } from "next/server";
import dns from "node:dns/promises";
import net from "node:net";

const MAX_HTML_BYTES = 2 * 1024 * 1024; // 2MB
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
const MIN_IMAGE_BYTES = 4 * 1024; // 4KB 미만 아이콘·추적 픽셀 제외
const MIN_IMAGE_SIDE_PX = 120; // 120px 미만 파비콘/소형 아이콘 제외
const MAX_REDIRECTS = 5;
const MAX_FOLLOW_HOPS = 2;
const FETCH_TIMEOUT_MS = 10000;

const MOBILE_USER_AGENT =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

interface CandidateImage {
  url: string;
  priority: number; // 낮을수록 우선순위 높음 (1: 네이버 QR 원본, 2: 본문/JSON, 3: OG/메타, 4: 일반 img)
  referer?: string;
}

interface DownloadedImage {
  bytes: Uint8Array;
  mime: string;
  width: number;
  height: number;
  url: string;
  priority: number;
}

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number.parseInt(n, 10));
  if (
    parts.length !== 4 ||
    parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)
  ) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmark
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateIPv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === "::" || lower === "::1") return true;
  if (lower.startsWith("fe80:") || lower.startsWith("fec0:")) return true; // link/site-local
  if (lower.startsWith("fc") || lower.startsWith("fd")) return true; // unique local
  if (lower.startsWith("ff")) return true; // multicast
  if (lower.startsWith("::ffff:")) {
    const v4 = lower.slice(7);
    if (net.isIPv4(v4)) return isPrivateIPv4(v4);
  }
  return false;
}

function isPrivateIp(address: string): boolean {
  const family = net.isIP(address);
  if (family === 4) return isPrivateIPv4(address);
  if (family === 6) return isPrivateIPv6(address);
  return true;
}

async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("유효한 웹 주소(URL)가 아닙니다.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("http 또는 https 주소만 지원합니다.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("인증 정보가 포함된 주소는 허용되지 않습니다.");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal"
  ) {
    throw new Error("내부 네트워크 주소에는 접근할 수 없습니다.");
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error("사설 또는 내부 IP 주소는 차단됩니다.");
    }
    return parsed;
  }

  let records: { address: string; family: number }[];
  try {
    records = await dns.lookup(host, { all: true });
  } catch {
    throw new Error("도메인 주소를 확인할 수 없습니다.");
  }

  if (!records.length || records.some((r) => isPrivateIp(r.address))) {
    throw new Error("허용되지 않는 내부 네트워크 대상입니다.");
  }

  return parsed;
}

async function safeFetchWithRedirects(
  initialUrl: string,
  options?: { referer?: string; accept?: string }
): Promise<{ response: Response; finalUrl: string }> {
  let currentUrl = (await assertPublicHttpUrl(initialUrl)).toString();

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const headers: Record<string, string> = {
      "User-Agent": MOBILE_USER_AGENT,
      Accept:
        options?.accept ||
        "text/html,application/xhtml+xml,image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8",
      "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
    };
    if (options?.referer) {
      headers.Referer = options.referer;
    }

    const response = await fetch(currentUrl, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers,
    });

    if (
      response.status >= 300 &&
      response.status < 400 &&
      response.headers.get("location")
    ) {
      if (hop === MAX_REDIRECTS) {
        throw new Error("리다이렉트 횟수가 너무 많습니다.");
      }
      const next = new URL(
        response.headers.get("location")!,
        currentUrl
      ).toString();
      currentUrl = (await assertPublicHttpUrl(next)).toString();
      continue;
    }

    return { response, finalUrl: currentUrl };
  }

  throw new Error("페이지를 불러오지 못했습니다.");
}

async function readBoundedBytes(
  response: Response,
  maxBytes: number
): Promise<Uint8Array> {
  const contentLength = Number(response.headers.get("content-length") || "0");
  if (contentLength > maxBytes) {
    throw new Error("파일 크기가 허용 한도를 초과했습니다.");
  }

  const reader = response.body?.getReader();
  if (!reader) {
    const buf = new Uint8Array(await response.arrayBuffer());
    if (buf.byteLength > maxBytes) {
      throw new Error("파일 크기가 허용 한도를 초과했습니다.");
    }
    return buf;
  }

  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("파일 크기가 허용 한도를 초과했습니다.");
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

/**
 * 포털 기본 로고(네이버 초록 N 로고 등), 서비스 공통 OG 이미지, 아이콘·스프라이트 URL 원천 제외 필터
 */
function isPortalOrGenericAssetUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return true;
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();
  const search = parsed.search.toLowerCase();
  const full = `${host}${path}${search}`;

  // 벡터/파비콘 확장자 제외
  if (path.endsWith(".svg") || path.endsWith(".ico")) {
    return true;
  }

  // 네이버 포털·QR 서비스 자체 정적 로고/아이콘/UI 리소스 제외
  if (
    (host === "s.pstatic.net" || host === "ssl.pstatic.net") &&
    (path.startsWith("/static/www/") ||
      path.startsWith("/static/qrcode/") ||
      path.startsWith("/static/common/") ||
      path.startsWith("/static/nmobile/"))
  ) {
    return true;
  }

  if (
    host.endsWith("pstatic.net") &&
    (path.includes("/nblog/mylog/post/og_default") ||
      path.includes("og_default_image") ||
      path.includes("mobile_212852414260"))
  ) {
    return true;
  }

  // 포털·서비스 공통 로고/아이콘/기본 이미지 패턴 제외
  const blockedPatterns = [
    "og_naver",
    "naver_og",
    "naver_logo",
    "qr_og",
    "og_default",
    "default_og",
    "favicon",
    "apple-touch-icon",
    "sprite",
    "bug-bounty",
    "placeholder",
  ];
  if (blockedPatterns.some((kw) => full.includes(kw))) {
    return true;
  }

  // 경로/파일명 경계 기준 일반 로고·아이콘·블랭크·기본 이미지 제외
  if (
    /(?:^|[/_.\-])(?:logo|icon|icons|default|blank|pixel|spacer|loading)(?:$|[/_.\-0-9])/.test(
      path
    )
  ) {
    return true;
  }

  // 극소형 썸네일 쿼리 파라미터(예: type=s100, type=w80_blur) 제외
  if (/(?:[?&]type=)(?:s\d{1,3}|w80|f\d{1,2})/i.test(search)) {
    return true;
  }

  return false;
}

/**
 * PNG / JPEG / GIF / WebP 바이너리 헤더에서 가로·세로 픽셀 크기 추출
 */
function readImageDimensions(
  bytes: Uint8Array
): { width: number; height: number } | null {
  if (bytes.length < 24) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return {
      width: view.getUint32(16, false),
      height: view.getUint32(20, false),
    };
  }

  // GIF: GIF87a / GIF89a
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    return {
      width: view.getUint16(6, true),
      height: view.getUint16(8, true),
    };
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50 &&
    bytes.length >= 30
  ) {
    const chunk = String.fromCharCode(
      bytes[12],
      bytes[13],
      bytes[14],
      bytes[15]
    );
    if (chunk === "VP8X") {
      const w = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      const h = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
      return { width: w, height: h };
    }
    if (chunk === "VP8L" && bytes.length >= 25) {
      const bits = view.getUint32(21, true);
      const w = (bits & 0x3fff) + 1;
      const h = ((bits >> 14) & 0x3fff) + 1;
      return { width: w, height: h };
    }
    if (chunk === "VP8 " && bytes.length >= 30) {
      const w = view.getUint16(26, true) & 0x3fff;
      const h = view.getUint16(28, true) & 0x3fff;
      return { width: w, height: h };
    }
  }

  // JPEG: FF D8
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = bytes[offset + 1];
      // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        return {
          height: view.getUint16(offset + 5, false),
          width: view.getUint16(offset + 7, false),
        };
      }
      if (marker === 0xd9 || marker === 0xda) break;
      const segmentLen = view.getUint16(offset + 2, false);
      if (segmentLen < 2) break;
      offset += 2 + segmentLen;
    }
  }

  return null;
}

function decodeHtmlAttr(raw: string): string {
  return raw
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .trim();
}

/**
 * 네이버 블로그 저화질 블러 썸네일(?type=w80_blur) 등을 고화질 원본으로 보정
 */
function upgradeNaverImageUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    if (
      host.includes("postfiles.pstatic.net") ||
      host.includes("blogfiles.pstatic.net")
    ) {
      const typeParam = u.searchParams.get("type") || "";
      if (/^w80/i.test(typeParam) || /^s\d+$/i.test(typeParam)) {
        u.searchParams.set("type", "w966");
        return u.toString();
      }
    }
    if (host.includes("qrcodethumb-phinf.pstatic.net")) {
      const typeParam = u.searchParams.get("type") || "";
      if (/^s\d+$/i.test(typeParam)) {
        u.searchParams.delete("type");
        return u.toString();
      }
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
}

/**
 * HTML 내 __NEXT_DATA__ JSON에서 네이버 QR 원본 첨부 이미지 및 직결 링크 추출
 */
function extractFromNextData(
  html: string,
  baseUrl: string
): { images: CandidateImage[]; followUrl: string | null } {
  const images: CandidateImage[] = [];
  let followUrl: string | null = null;
  const referer = new URL(baseUrl).origin + "/";

  const match = html.match(
    /<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i
  );
  if (!match?.[1]) {
    return { images, followUrl };
  }

  let data: unknown;
  try {
    data = JSON.parse(match[1]);
  } catch {
    return { images, followUrl };
  }

  const seen = new Set<string>();
  const addImage = (raw: unknown, priority: number) => {
    if (typeof raw !== "string" || !raw.trim()) return;
    try {
      const upgraded = upgradeNaverImageUrl(new URL(raw.trim(), baseUrl).toString());
      if (
        (upgraded.startsWith("http://") || upgraded.startsWith("https://")) &&
        !isPortalOrGenericAssetUrl(upgraded) &&
        !seen.has(upgraded)
      ) {
        seen.add(upgraded);
        images.push({ url: upgraded, priority, referer });
      }
    } catch {
      // ignore invalid url
    }
  };

  // 1) 네이버 QR 공식 구조: props.pageProps.qrDetail
  const qrDetail = (
    data as {
      props?: {
        pageProps?: {
          qrDetail?: {
            qrDirectLink?: unknown;
            sessions?: Array<{
              type?: unknown;
              attachments?: Array<Record<string, unknown>>;
              attachment?: Record<string, unknown>;
            }>;
          };
        };
      };
    }
  )?.props?.pageProps?.qrDetail;

  if (qrDetail) {
    const sessions = Array.isArray(qrDetail.sessions) ? qrDetail.sessions : [];
    for (const session of sessions) {
      const attachments = Array.isArray(session.attachments)
        ? session.attachments
        : [];
      for (const att of attachments) {
        // 원본 고화질 우선순위: imgOriginUrl > imgSmartUrl > imgWebUrl
        addImage(att.imgOriginUrl, 1);
        addImage(att.imgSmartUrl, 1);
        addImage(att.imgWebUrl, 1);
        addImage(att.originUrl, 1);
        addImage(att.imageUrl, 1);

        // 이미지가 없는 링크형 QR인 경우 연결 링크 수집
        if (!followUrl) {
          const linkCandidate =
            typeof att.linkUrl === "string"
              ? att.linkUrl
              : typeof att.url === "string"
                ? att.url
                : "";
          if (/^https?:\/\//i.test(linkCandidate.trim())) {
            followUrl = linkCandidate.trim();
          }
        }
      }
    }

    if (
      !followUrl &&
      typeof qrDetail.qrDirectLink === "string" &&
      /^https?:\/\//i.test(qrDetail.qrDirectLink.trim())
    ) {
      followUrl = qrDetail.qrDirectLink.trim();
    }
  }

  // 2) 일반 Next.js 페이지 폴백: JSON 트리 내 주요 이미지 필드 탐색
  if (images.length === 0) {
    const walk = (node: unknown, depth: number) => {
      if (depth > 8 || !node || images.length >= 12) return;
      if (Array.isArray(node)) {
        for (const item of node) walk(item, depth + 1);
        return;
      }
      if (typeof node === "object") {
        for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
          if (typeof v === "string" && /^https?:\/\//i.test(v)) {
            const lk = k.toLowerCase();
            if (
              lk.includes("origin") ||
              lk.includes("image") ||
              lk.includes("img") ||
              /\.(?:png|jpe?g|webp)(?:\?|$)/i.test(v)
            ) {
              addImage(v, 2);
            }
          } else if (typeof v === "object" && v !== null) {
            walk(v, depth + 1);
          }
        }
      }
    };
    walk(data, 0);
  }

  return { images, followUrl };
}

/**
 * HTML 내 메타 리프레시 / 네이버 블로그 mainFrame / 단순 JS 리다이렉트 감지
 */
function extractClientRedirectUrl(html: string, baseUrl: string): string | null {
  // 1) <meta http-equiv="refresh" content="0; url=...">
  const refreshMatch = html.match(
    /<meta[^>]*http-equiv=["']refresh["'][^>]*content=["'][^"']*url=([^"';\s]+)/i
  );
  if (refreshMatch?.[1]) {
    try {
      return new URL(decodeHtmlAttr(refreshMatch[1]), baseUrl).toString();
    } catch {
      // ignore
    }
  }

  // 2) 네이버 블로그 데스크톱 프레임 (<iframe id="mainFrame" src="/PostView.naver?...">)
  const iframeMatch = html.match(
    /<iframe[^>]*id=["']mainFrame["'][^>]*src=["']([^"']+)["']/i
  );
  if (iframeMatch?.[1]) {
    try {
      return new URL(decodeHtmlAttr(iframeMatch[1]), baseUrl).toString();
    } catch {
      // ignore
    }
  }

  // 3) 짧은 리다이렉트 페이지의 location.replace / location.href
  if (html.length < 8000) {
    const jsMatch = html.match(
      /(?:window\.)?location(?:\.href\s*=|\.replace\s*\()\s*["'](https?:\/\/[^"']+)["']/i
    );
    if (jsMatch?.[1]) {
      return jsMatch[1].trim();
    }
  }

  return null;
}

/**
 * HTML에서 말씀카드 원본 이미지 후보를 우선순위별로 추출 (포털 기본 로고 완전 제외)
 */
function extractImageCandidatesFromHtml(
  html: string,
  baseUrl: string
): { candidates: CandidateImage[]; followUrl: string | null } {
  const candidates: CandidateImage[] = [];
  const seen = new Set<string>();
  const referer = new URL(baseUrl).origin + "/";

  const pushCandidate = (raw: string | undefined, priority: number) => {
    if (!raw) return;
    const cleaned = decodeHtmlAttr(raw);
    if (!cleaned || cleaned.startsWith("data:")) return;
    try {
      const resolved = upgradeNaverImageUrl(
        new URL(cleaned, baseUrl).toString()
      );
      if (
        (resolved.startsWith("http://") || resolved.startsWith("https://")) &&
        !isPortalOrGenericAssetUrl(resolved) &&
        !seen.has(resolved)
      ) {
        seen.add(resolved);
        candidates.push({ url: resolved, priority, referer });
      }
    } catch {
      // ignore invalid relative URL
    }
  };

  // 1) __NEXT_DATA__ (네이버 QR 원본 첨부 이미지 최우선)
  const nextDataResult = extractFromNextData(html, baseUrl);
  for (const item of nextDataResult.images) {
    if (!seen.has(item.url)) {
      seen.add(item.url);
      candidates.push(item);
    }
  }

  // 2) HTML/스크립트 내 네이버 사용자 업로드 CDN 이미지 URL 직접 탐지
  const pstaticRegex =
    /https?:\/\/(?:qrcodethumb-phinf|postfiles|blogfiles|mblogthumb-phinf)\.pstatic\.net\/[^\s"'<>\\]+/gi;
  let match: RegExpExecArray | null;
  while ((match = pstaticRegex.exec(html)) !== null && candidates.length < 16) {
    pushCandidate(match[0], 2);
  }

  // 3) 본문 <img> 태그 후보 (data-lazy-src, data-original, data-src, src)
  const imgRegex = /<img\s+[^>]*>/gi;
  while ((match = imgRegex.exec(html)) !== null && candidates.length < 20) {
    const tag = match[0];
    const attrs = [
      tag.match(/data-lazy-src\s*=\s*["']([^"']+)["']/i)?.[1],
      tag.match(/data-original\s*=\s*["']([^"']+)["']/i)?.[1],
      tag.match(/data-src\s*=\s*["']([^"']+)["']/i)?.[1],
      tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1],
    ];
    for (const src of attrs) {
      if (src) pushCandidate(src, 3);
    }
  }

  // 4) og:image & twitter:image & link image_src (포털 기본 로고 필터 통과 시에만 후보 포함)
  const metaRegex = /<meta\s+[^>]*>/gi;
  while ((match = metaRegex.exec(html)) !== null) {
    const tag = match[0];
    const propMatch = tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i);
    const contentMatch = tag.match(/content\s*=\s*["']([^"']+)["']/i);
    const prop = propMatch?.[1]?.toLowerCase() || "";
    if (
      contentMatch?.[1] &&
      (prop === "og:image" ||
        prop === "og:image:secure_url" ||
        prop === "twitter:image" ||
        prop === "twitter:image:src")
    ) {
      pushCandidate(contentMatch[1], 4);
    }
  }

  const linkRegex = /<link\s+[^>]*rel\s*=\s*["']image_src["'][^>]*>/gi;
  while ((match = linkRegex.exec(html)) !== null) {
    const hrefMatch = match[0].match(/href\s*=\s*["']([^"']+)["']/i);
    if (hrefMatch?.[1]) pushCandidate(hrefMatch[1], 4);
  }

  candidates.sort((a, b) => a.priority - b.priority);

  const followUrl =
    nextDataResult.followUrl || extractClientRedirectUrl(html, baseUrl);

  return { candidates, followUrl };
}

/**
 * 다운로드된 후보 이미지 중 세로형 고화질 말씀카드 이미지를 우선 선택하기 위한 점수 계산
 */
function scoreCandidateImage(img: DownloadedImage): number {
  let score = 0;

  // 1) 출처 우선순위 (네이버 QR 원본 첨부 이미지가 압도적 우선)
  if (img.priority === 1) score += 10000;
  else if (img.priority === 2) score += 4000;
  else if (img.priority === 3) score += 2000;
  else score += 1000;

  // 2) 해상도·면적 점수
  const area = img.width * img.height;
  score += Math.min(3000, Math.round(area / 400));

  // 3) 세로형(책갈피/카드 비율) 우대, 극단적 가로 띠배너 감점
  if (img.width > 0 && img.height > 0) {
    const ratio = img.height / img.width;
    if (ratio >= 1.15 && ratio <= 4.0) {
      score += 1800; // 세로형 카드 우대
    } else if (ratio >= 0.75 && ratio < 1.15) {
      score += 500;
    } else if (ratio < 0.35) {
      score -= 1500; // 얇은 가로 배너 감점
    }
  }

  return score;
}

async function fetchBestCandidateImage(
  candidates: CandidateImage[]
): Promise<DownloadedImage | null> {
  const downloaded: DownloadedImage[] = [];
  const limit = candidates.slice(0, 8);

  for (const candidate of limit) {
    try {
      const imgFetch = await safeFetchWithRedirects(candidate.url, {
        referer: candidate.referer,
        accept: "image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8",
      });
      if (!imgFetch.response.ok) continue;

      const imgType = (
        imgFetch.response.headers.get("content-type") || ""
      ).toLowerCase();
      if (!imgType.startsWith("image/") || imgType.includes("svg")) {
        continue;
      }

      const imgBytes = await readBoundedBytes(
        imgFetch.response,
        MAX_IMAGE_BYTES
      );
      if (imgBytes.byteLength < MIN_IMAGE_BYTES) continue;

      const dims = readImageDimensions(imgBytes);
      if (
        dims &&
        (dims.width < MIN_IMAGE_SIDE_PX || dims.height < MIN_IMAGE_SIDE_PX)
      ) {
        continue;
      }

      const mime = imgType.split(";")[0].trim() || "image/jpeg";
      const record: DownloadedImage = {
        bytes: imgBytes,
        mime,
        width: dims?.width ?? 0,
        height: dims?.height ?? 0,
        url: imgFetch.finalUrl,
        priority: candidate.priority,
      };
      downloaded.push(record);

      // 네이버 QR 원본 첨부 이미지(priority 1)가 선명한 고화질로 확보되면 즉시 채택
      if (
        candidate.priority === 1 &&
        (record.height >= 400 || record.bytes.byteLength >= 30 * 1024)
      ) {
        return record;
      }
    } catch {
      continue;
    }
  }

  if (downloaded.length === 0) return null;

  downloaded.sort((a, b) => scoreCandidateImage(b) - scoreCandidateImage(a));
  return downloaded[0];
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      url?: unknown;
    } | null;
    const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";

    if (!rawUrl) {
      return NextResponse.json(
        { ok: false, message: "QR 코드에서 인식된 주소가 비어 있습니다." },
        { status: 400 }
      );
    }

    let targetUrl = (await assertPublicHttpUrl(rawUrl)).toString();
    let lastFinalUrl = targetUrl;
    const visitedPages = new Set<string>();

    for (let pageHop = 0; pageHop <= MAX_FOLLOW_HOPS; pageHop++) {
      if (visitedPages.has(targetUrl)) break;
      visitedPages.add(targetUrl);

      const { response, finalUrl } = await safeFetchWithRedirects(targetUrl);
      lastFinalUrl = finalUrl;

      if (!response.ok) {
        return NextResponse.json({
          ok: false,
          manualFallback: true,
          sourceUrl: finalUrl,
          message:
            "이 페이지는 자동 이미지 가져오기가 제한되어 있습니다. 아래 버튼으로 QR 페이지를 열어 이미지를 길게 눌러 저장한 뒤 불러와 주세요.",
        });
      }

      const contentType = (
        response.headers.get("content-type") || ""
      ).toLowerCase();

      // 케이스 1: QR 주소 자체가 직접 이미지 파일인 경우
      if (contentType.startsWith("image/") && !contentType.includes("svg")) {
        const bytes = await readBoundedBytes(response, MAX_IMAGE_BYTES);
        if (bytes.byteLength >= MIN_IMAGE_BYTES) {
          const dims = readImageDimensions(bytes);
          const mime = contentType.split(";")[0].trim() || "image/png";
          const base64 = Buffer.from(bytes).toString("base64");
          return NextResponse.json({
            ok: true,
            mimeType: mime,
            width: dims?.width ?? null,
            height: dims?.height ?? null,
            sizeBytes: bytes.byteLength,
            imageDataUrl: `data:${mime};base64,${base64}`,
            sourceUrl: finalUrl,
          });
        }
      }

      // 케이스 2: HTML 페이지 → 네이버 QR(__NEXT_DATA__), 본문 이미지, 필터링된 메타 이미지 추출
      if (contentType.includes("text/html") || contentType.includes("xhtml")) {
        const htmlBytes = await readBoundedBytes(response, MAX_HTML_BYTES);
        const html = new TextDecoder("utf-8", { fatal: false }).decode(
          htmlBytes
        );

        const { candidates, followUrl } = extractImageCandidatesFromHtml(
          html,
          finalUrl
        );

        const bestImage = await fetchBestCandidateImage(candidates);
        if (bestImage) {
          const base64 = Buffer.from(bestImage.bytes).toString("base64");
          return NextResponse.json({
            ok: true,
            mimeType: bestImage.mime,
            width: bestImage.width || null,
            height: bestImage.height || null,
            sizeBytes: bestImage.bytes.byteLength,
            imageDataUrl: `data:${bestImage.mime};base64,${base64}`,
            sourceUrl: finalUrl,
          });
        }

        // 카드 이미지가 없고 연결된 다음 페이지(직결 링크·블로그 프레임·메타 리프레시)가 있으면 추가 추적
        if (followUrl && pageHop < MAX_FOLLOW_HOPS) {
          try {
            targetUrl = (await assertPublicHttpUrl(followUrl)).toString();
            continue;
          } catch {
            // 안전하지 않은 링크는 추적 중단
          }
        }
      }

      break;
    }

    return NextResponse.json({
      ok: false,
      manualFallback: true,
      sourceUrl: lastFinalUrl,
      message:
        "페이지에서 실제 말씀카드 이미지를 자동으로 찾지 못했습니다. 아래 버튼으로 QR 웹페이지를 열어 이미지를 길게 눌러 저장한 뒤 불러와 주세요.",
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "말씀카드 주소를 처리하지 못했습니다.";
    return NextResponse.json({
      ok: false,
      manualFallback: false,
      message,
    });
  }
}
