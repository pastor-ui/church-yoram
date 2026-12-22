import { NextRequest, NextResponse } from "next/server";
import { loadYoramConfig } from "@/lib/yoram-config";
import { extractGoogleDriveFolderId } from "@/lib/types";
import { listDriveFolderBulletins } from "@/lib/drive-bulletin";

const FILE_ID_PATTERN = /^[a-zA-Z0-9_-]{10,120}$/;
const MAX_BULLETIN_BYTES = 30 * 1024 * 1024; // 30MB

function hasPdfSignature(bytes: Uint8Array): boolean {
  // "%PDF-" = 0x25 0x50 0x44 0x46 0x2D (일부 PDF는 앞쪽 공백/BOM이 있을 수 있어 16바이트 내에서 탐색)
  const limit = Math.min(bytes.byteLength, 16);
  for (let i = 0; i <= limit - 5; i++) {
    if (
      bytes[i] === 0x25 &&
      bytes[i + 1] === 0x50 &&
      bytes[i + 2] === 0x44 &&
      bytes[i + 3] === 0x46 &&
      bytes[i + 4] === 0x2d
    ) {
      return true;
    }
  }
  return false;
}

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
      {
        ok: false,
        message: "API 키 오류: 서버에 GOOGLE_DRIVE_API_KEY가 설정되지 않았습니다.",
      },
      { status: 503 }
    );
  }

  try {
    const config = await loadYoramConfig();
    const folderId = extractGoogleDriveFolderId(
      config.settings.bulletin_drive_folder_id
    );
    const keepWeeks = Math.max(
      1,
      Math.min(config.settings.bulletin_keep_weeks || 5, 52)
    );

    if (!folderId) {
      return NextResponse.json(
        { ok: false, message: "주보 폴더가 연결되지 않았습니다." },
        { status: 404 }
      );
    }

    // 1) 설정된 주보 폴더의 실제 파일 목록(files.list)으로 소속·MIME 검증
    //    (Google Drive API v3는 API 키 기반 files.get 응답에서 parents 필드를 생략함)
    const folderList = await listDriveFolderBulletins(
      folderId,
      apiKey,
      keepWeeks
    );
    if (!folderList.ok) {
      return NextResponse.json(
        {
          ok: false,
          message:
            folderList.message || "구글 드라이브 폴더 권한을 확인하지 못했습니다.",
        },
        { status: folderList.status >= 400 ? folderList.status : 502 }
      );
    }

    const matchedFile = folderList.files.find((f) => f.id === fileId);
    if (!matchedFile) {
      return NextResponse.json(
        {
          ok: false,
          message: "연결된 주보 폴더에 없는 파일이거나 열람 권한이 없습니다.",
        },
        { status: 403 }
      );
    }

    const mimeType = matchedFile.mimeType || "application/octet-stream";
    const allowedMime =
      mimeType === "application/pdf" || mimeType.startsWith("image/");
    if (!allowedMime) {
      return NextResponse.json(
        { ok: false, message: "PDF 또는 이미지 형식의 주보만 열람할 수 있습니다." },
        { status: 403 }
      );
    }

    // 2) 검증된 파일 다운로드 (공유 드라이브 대응 supportsAllDrives=true 포함)
    const mediaParams = new URLSearchParams({
      alt: "media",
      supportsAllDrives: "true",
      key: apiKey,
    });

    const fileRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?${mediaParams.toString()}`,
      {
        method: "GET",
        signal: AbortSignal.timeout(25000),
      }
    );

    if (!fileRes.ok) {
      if (fileRes.status === 400 || fileRes.status === 401) {
        return NextResponse.json(
          {
            ok: false,
            message: "API 키 오류: Google Drive API 키 설정을 확인해 주세요.",
          },
          { status: 502 }
        );
      }
      if (fileRes.status === 403) {
        return NextResponse.json(
          {
            ok: false,
            message:
              "권한/공유 오류: 주보 파일 공유 설정이 '링크가 있는 모든 사용자 보기 가능'인지 확인해 주세요.",
          },
          { status: 403 }
        );
      }
      if (fileRes.status === 404) {
        return NextResponse.json(
          { ok: false, message: "파일 없음: 해당 주보 파일을 찾을 수 없습니다." },
          { status: 404 }
        );
      }
      return NextResponse.json(
        {
          ok: false,
          message: `다운로드 오류 (HTTP ${fileRes.status}): 주보 파일을 내려받지 못했습니다.`,
        },
        { status: 502 }
      );
    }

    const contentLength = Number(fileRes.headers.get("content-length") || "0");
    if (contentLength > MAX_BULLETIN_BYTES) {
      return NextResponse.json(
        { ok: false, message: "주보 파일 크기가 너무 큽니다 (30MB 초과)." },
        { status: 413 }
      );
    }

    const bytes = new Uint8Array(await fileRes.arrayBuffer());
    if (bytes.byteLength === 0) {
      return NextResponse.json(
        { ok: false, message: "잘못된 응답: 주보 파일 내용이 비어 있습니다." },
        { status: 502 }
      );
    }
    if (bytes.byteLength > MAX_BULLETIN_BYTES) {
      return NextResponse.json(
        { ok: false, message: "주보 파일 크기가 너무 큽니다 (30MB 초과)." },
        { status: 413 }
      );
    }

    // 3) PDF 파일인 경우 %PDF- 시그니처 무결성 검증 (HTML/JSON 오류 페이지가 200으로 내려오는 사고 방지)
    if (mimeType === "application/pdf" && !hasPdfSignature(bytes)) {
      return NextResponse.json(
        {
          ok: false,
          message:
            "잘못된 PDF 응답입니다. 구글 드라이브 공유 권한 또는 원본 PDF 파일을 확인해 주세요.",
        },
        { status: 502 }
      );
    }

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Length": String(bytes.byteLength),
        "Content-Disposition": "inline",
        "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: "주보 파일 다운로드 중 일시적인 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
