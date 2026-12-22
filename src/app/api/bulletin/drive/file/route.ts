import { NextRequest, NextResponse } from "next/server";
import { loadYoramConfig } from "@/lib/yoram-config";
import { extractGoogleDriveFolderId } from "@/lib/types";

const FILE_ID_PATTERN = /^[a-zA-Z0-9_-]{10,120}$/;

export async function GET(request: NextRequest) {
  const fileId = request.nextUrl.searchParams.get("id")?.trim() || "";
  if (!FILE_ID_PATTERN.test(fileId)) {
    return NextResponse.json(
      { ok: false, message: "올바르지 않은 주보 파일 식별자입니다." },
      { status: 400 }
    );
  }

  const apiKey = process.env.GOOGLE_DRIVE_API_KEY?.trim() || "";
  if (!apiKey) {
    return NextResponse.json(
      { ok: false, message: "GOOGLE_DRIVE_API_KEY가 설정되지 않았습니다." },
      { status: 503 }
    );
  }

  try {
    const config = await loadYoramConfig();
    const folderId = extractGoogleDriveFolderId(
      config.settings.bulletin_drive_folder_id
    );
    if (!folderId) {
      return NextResponse.json(
        { ok: false, message: "주보 폴더가 연결되지 않았습니다." },
        { status: 404 }
      );
    }

    // 1) 요청된 파일이 설정된 주보 폴더 소속의 PDF/이미지인지 메타데이터 검증
    const metaParams = new URLSearchParams({
      fields: "id,name,mimeType,parents,trashed",
      supportsAllDrives: "true",
      key: apiKey,
    });

    const metaRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?${metaParams.toString()}`,
      {
        method: "GET",
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!metaRes.ok) {
      return NextResponse.json(
        { ok: false, message: "주보 파일을 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const meta = (await metaRes.json()) as {
      mimeType?: string;
      parents?: string[];
      trashed?: boolean;
    };

    const allowedParent =
      Array.isArray(meta.parents) && meta.parents.includes(folderId);
    const mimeType = meta.mimeType || "application/octet-stream";
    const allowedMime =
      mimeType === "application/pdf" || mimeType.startsWith("image/");

    if (meta.trashed || !allowedParent || !allowedMime) {
      return NextResponse.json(
        { ok: false, message: "허용되지 않은 파일 요청입니다." },
        { status: 403 }
      );
    }

    // 2) 안전 검증 완료 후 파일 스트림 프록시
    const mediaParams = new URLSearchParams({
      alt: "media",
      supportsAllDrives: "true",
      key: apiKey,
    });

    const fileRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?${mediaParams.toString()}`,
      {
        method: "GET",
        signal: AbortSignal.timeout(20000),
      }
    );

    if (!fileRes.ok || !fileRes.body) {
      return NextResponse.json(
        { ok: false, message: "주보 파일을 불러오지 못했습니다." },
        { status: 502 }
      );
    }

    return new NextResponse(fileRes.body, {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: "주보 파일 스트림 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
