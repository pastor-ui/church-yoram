/**
 * 구글 드라이브 주보 폴더 조회 공용 서버 유틸리티
 * - Google Drive API v3는 API 키(비로그인) 기반 files.get 요청에서 parents 필드를 생략하므로,
 *   파일 소속 검증도 반드시 files.list ('folderId' in parents) 기준으로 수행해야 합니다.
 */

export interface DriveBulletinFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  size?: string;
}

export interface DriveListResult {
  ok: boolean;
  status: number;
  reason?: "drive_auth_error" | "drive_permission_error" | "drive_not_found" | "drive_api_error" | "network_error";
  message?: string;
  files: DriveBulletinFile[];
}

export async function listDriveFolderBulletins(
  folderId: string,
  apiKey: string,
  keepWeeks: number
): Promise<DriveListResult> {
  try {
    const escapedFolderId = folderId.replace(/'/g, "\\'");
    const q = `'${escapedFolderId}' in parents and trashed = false and (mimeType = 'application/pdf' or mimeType contains 'image/')`;

    const fetchPageSize = Math.min(100, Math.max(keepWeeks * 6, 30));
    const params = new URLSearchParams({
      q,
      orderBy: "modifiedTime desc",
      pageSize: String(fetchPageSize),
      fields: "files(id,name,mimeType,modifiedTime,size)",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
      key: apiKey,
    });

    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
      {
        method: "GET",
        signal: AbortSignal.timeout(8000),
        next: { revalidate: 120 },
      }
    );

    if (!res.ok) {
      if (res.status === 400 || res.status === 401) {
        return {
          ok: false,
          status: res.status,
          reason: "drive_auth_error",
          message: "Google Drive API 키 오류입니다. 서버 키 설정을 확인해 주세요.",
          files: [],
        };
      }
      if (res.status === 403) {
        return {
          ok: false,
          status: res.status,
          reason: "drive_permission_error",
          message:
            "구글 드라이브 폴더 접근 권한이 없습니다. 폴더 공유를 '링크가 있는 모든 사용자 보기 가능'으로 설정해 주세요.",
          files: [],
        };
      }
      if (res.status === 404) {
        return {
          ok: false,
          status: res.status,
          reason: "drive_not_found",
          message: "연결된 구글 드라이브 주보 폴더를 찾을 수 없습니다.",
          files: [],
        };
      }
      return {
        ok: false,
        status: res.status,
        reason: "drive_api_error",
        message: `구글 드라이브 조회 오류 (HTTP ${res.status})`,
        files: [],
      };
    }

    const json = (await res.json()) as { files?: DriveBulletinFile[] };
    const files = Array.isArray(json.files) ? json.files : [];
    return {
      ok: true,
      status: 200,
      files,
    };
  } catch {
    return {
      ok: false,
      status: 502,
      reason: "network_error",
      message: "구글 드라이브 서버와 통신하지 못했습니다.",
      files: [],
    };
  }
}
