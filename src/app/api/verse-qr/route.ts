import { NextRequest, NextResponse } from "next/server";
import dns from "node:dns/promises";
import net from "node:net";

const MAX_HTML_BYTES = 2 * 1024 * 1024; // 2MB
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 8000;

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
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
  initialUrl: string
): Promise<{ response: Response; finalUrl: string }> {
  let currentUrl = (await assertPublicHttpUrl(initialUrl)).toString();

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const response = await fetch(currentUrl, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; ChurchYoramBot/1.0; +mobile-verse-reader)",
        Accept:
          "text/html,application/xhtml+xml,image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8",
      },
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

function decodeHtmlAttr(raw: string): string {
  return raw
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .trim();
}

function extractImageCandidatesFromHtml(html: string, baseUrl: string): string[] {
  const candidates: string[] = [];
  const pushResolved = (raw: string | undefined) => {
    if (!raw) return;
    const cleaned = decodeHtmlAttr(raw);
    if (!cleaned || cleaned.startsWith("data:")) return;
    try {
      const abs = new URL(cleaned, baseUrl).toString();
      if (
        (abs.startsWith("http://") || abs.startsWith("https://")) &&
        !candidates.includes(abs)
      ) {
        candidates.push(abs);
      }
    } catch {
      // ignore invalid relative URL
    }
  };

  // 1) og:image & twitter:image 메타 태그 최우선
  const metaRegex = /<meta\s+[^>]*>/gi;
  let match: RegExpExecArray | null;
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
      pushResolved(contentMatch[1]);
    }
  }

  // 2) <link rel="image_src" href="...">
  const linkRegex = /<link\s+[^>]*rel\s*=\s*["']image_src["'][^>]*>/gi;
  while ((match = linkRegex.exec(html)) !== null) {
    const hrefMatch = match[0].match(/href\s*=\s*["']([^"']+)["']/i);
    if (hrefMatch?.[1]) pushResolved(hrefMatch[1]);
  }

  // 3) 본문 <img> 태그 후보 (아이콘/로고/추적픽셀 제외)
  const imgRegex = /<img\s+[^>]*>/gi;
  while ((match = imgRegex.exec(html)) !== null && candidates.length < 8) {
    const tag = match[0];
    const srcMatch =
      tag.match(/(?:data-src|src)\s*=\s*["']([^"']+)["']/i) ?? null;
    const src = srcMatch?.[1] || "";
    if (!src) continue;
    const lower = src.toLowerCase();
    if (
      lower.includes("favicon") ||
      lower.includes("sprite") ||
      lower.includes("icon") ||
      lower.includes("pixel") ||
      lower.endsWith(".svg")
    ) {
      continue;
    }
    pushResolved(src);
  }

  return candidates;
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

    const validatedUrl = await assertPublicHttpUrl(rawUrl);
    const { response, finalUrl } = await safeFetchWithRedirects(
      validatedUrl.toString()
    );

    if (!response.ok) {
      return NextResponse.json({
        ok: false,
        manualFallback: true,
        sourceUrl: finalUrl,
        message:
          "이 페이지는 자동 이미지 가져오기가 제한되어 있습니다. 페이지를 직접 열어 이미지를 저장한 뒤 불러와 주세요.",
      });
    }

    const contentType = (
      response.headers.get("content-type") || ""
    ).toLowerCase();

    // 케이스 1: QR 주소 자체가 직접 이미지 파일인 경우
    if (contentType.startsWith("image/") && !contentType.includes("svg")) {
      const bytes = await readBoundedBytes(response, MAX_IMAGE_BYTES);
      const mime = contentType.split(";")[0].trim() || "image/png";
      const base64 = Buffer.from(bytes).toString("base64");
      return NextResponse.json({
        ok: true,
        mimeType: mime,
        imageDataUrl: `data:${mime};base64,${base64}`,
        sourceUrl: finalUrl,
      });
    }

    // 케이스 2: HTML 페이지 → og:image / 메인 이미지 추출 후 서버에서 안전 프록시
    if (contentType.includes("text/html") || contentType.includes("xhtml")) {
      const htmlBytes = await readBoundedBytes(response, MAX_HTML_BYTES);
      const html = new TextDecoder("utf-8", { fatal: false }).decode(htmlBytes);
      const candidates = extractImageCandidatesFromHtml(html, finalUrl);

      for (const candidateUrl of candidates) {
        try {
          const imgFetch = await safeFetchWithRedirects(candidateUrl);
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
          if (imgBytes.byteLength < 1024) continue; // 1KB 미만 추적 픽셀 제외
          const mime = imgType.split(";")[0].trim() || "image/jpeg";
          const base64 = Buffer.from(imgBytes).toString("base64");
          return NextResponse.json({
            ok: true,
            mimeType: mime,
            imageDataUrl: `data:${mime};base64,${base64}`,
            sourceUrl: finalUrl,
          });
        } catch {
          continue;
        }
      }
    }

    return NextResponse.json({
      ok: false,
      manualFallback: true,
      sourceUrl: finalUrl,
      message:
        "페이지에서 말씀카드 이미지를 자동으로 찾지 못했습니다. 아래 버튼으로 QR 페이지를 열어 이미지를 저장한 뒤 불러와 주세요.",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "말씀카드 주소를 처리하지 못했습니다.";
    return NextResponse.json({
      ok: false,
      manualFallback: false,
      message,
    });
  }
}
