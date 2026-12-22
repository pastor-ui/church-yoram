import { NextResponse } from "next/server";
import { loadYoramConfig } from "@/lib/yoram-config";
import { extractGoogleDriveFolderId } from "@/lib/types";

export interface DriveBulletinFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  size?: string;
}

export async function GET() {
  try {
    const config = await loadYoramConfig();
    const folderId = extractGoogleDriveFolderId(
      config.settings.bulletin_drive_folder_id
    );
    const keepWeeks = Math.max(
      1,
      Math.min(config.settings.bulletin_keep_weeks || 5, 52)
    );
    const apiKey = process.env.GOOGLE_DRIVE_API_KEY?.trim() || "";

    if (!folderId) {
      return NextResponse.json({
        ok: false,
        unconfigured: true,
        reason: "missing_folder",
        message: "교회 설정 > 요람 앱 관리에서 주보 폴더를 연결해 주세요.",
        files: [],
      });
    }

    if (!apiKey) {
      return NextResponse.json({
        ok: false,
        unconfigured: true,
        reason: "missing_api_key",
        message:
          "구글 드라이브 연동을 위해 서버 환경변수(GOOGLE_DRIVE_API_KEY)를 설정해 주세요.",
        files: [],
      });
    }

    const escapedFolderId = folderId.replace(/'/g, "\\'");
    const q = `'${escapedFolderId}' in parents and trashed = false and (mimeType = 'application/pdf' or mimeType contains 'image/')`;

    const params = new URLSearchParams({
      q,
      orderBy: "modifiedTime desc",
      pageSize: String(keepWeeks),
      fields: "files(id,name,mimeType,modifiedTime,size)",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
      key: apiKey,
    });

    const driveRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
      {
        method: "GET",
        signal: AbortSignal.timeout(8000),
        next: { revalidate: 120 },
      }
    );

    if (!driveRes.ok) {
      return NextResponse.json({
        ok: false,
        unconfigured: false,
        reason: "drive_api_error",
        message:
          "구글 드라이브 주보 폴더에 접근하지 못했습니다. 폴더 공유 설정('링크가 있는 모든 사용자 보기 가능')과 API 키를 확인해 주세요.",
        files: [],
      });
    }

    const json = (await driveRes.json()) as { files?: DriveBulletinFile[] };
    const files = Array.isArray(json.files) ? json.files : [];

    return NextResponse.json({
      ok: true,
      unconfigured: false,
      files,
    });
  } catch {
    return NextResponse.json({
      ok: false,
      unconfigured: false,
      reason: "network_error",
      message: "주보 목록을 불러오는 중 일시적인 오류가 발생했습니다.",
      files: [],
    });
  }
}
