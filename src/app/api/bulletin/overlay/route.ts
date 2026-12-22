import { NextRequest, NextResponse } from "next/server";
import { loadYoramConfig } from "@/lib/yoram-config";
import { sanitizeExternalUrl } from "@/lib/types";

const MAX_OVERLAY_BYTES = 15 * 1024 * 1024; // 15MB

/**
 * 주보 기본 바탕 이미지(templateOverlay) 동일 출처(same-origin) 안전 프록시
 * - 클라이언트가 임의 URL을 넘길 수 없고, 오직 DB(yoram_cards 'bulletin')에 저장된
 *   page1ImageUrl / page2ImageUrl 만 서버에서 프록시하여 SSRF 및 Canvas CORS 오염을 원천 차단합니다.
 */
export async function GET(request: NextRequest) {
  const slot = request.nextUrl.searchParams.get("slot")?.trim() || "";
  if (slot !== "page1" && slot !== "page2") {
    return NextResponse.json(
      { ok: false, message: "올바르지 않은 바탕 이미지 슬롯입니다." },
      { status: 400 }
    );
  }

  try {
    const config = await loadYoramConfig();
    const overlay = config.settings.bulletin_template_overlay;
    if (!overlay?.enabled) {
      return NextResponse.json(
        { ok: false, message: "바탕 이미지 합성이 비활성화되어 있습니다." },
        { status: 404 }
      );
    }

    const rawUrl =
      slot === "page1" ? overlay.page1ImageUrl : overlay.page2ImageUrl;
    const safeUrl = sanitizeExternalUrl(rawUrl);
    if (!safeUrl) {
      return NextResponse.json(
        { ok: false, message: "등록된 바탕 이미지가 없습니다." },
        { status: 404 }
      );
    }

    const imgRes = await fetch(safeUrl, {
      method: "GET",
      signal: AbortSignal.timeout(12000),
      next: { revalidate: 3600 },
    });

    if (!imgRes.ok) {
      return NextResponse.json(
        { ok: false, message: `바탕 이미지 조회 실패 (HTTP ${imgRes.status})` },
        { status: 502 }
      );
    }

    const contentType = (
      imgRes.headers.get("content-type") || "image/jpeg"
    ).toLowerCase();
    if (!contentType.startsWith("image/")) {
      return NextResponse.json(
        { ok: false, message: "바탕 이미지 형식이 올바르지 않습니다." },
        { status: 502 }
      );
    }

    const bytes = new Uint8Array(await imgRes.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_OVERLAY_BYTES) {
      return NextResponse.json(
        { ok: false, message: "바탕 이미지 크기가 허용 범위를 벗어났습니다." },
        { status: 502 }
      );
    }

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": contentType.split(";")[0].trim(),
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: "바탕 이미지를 불러오는 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
