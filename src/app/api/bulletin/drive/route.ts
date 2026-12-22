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

export interface DriveBulletinBundle {
  id: string;
  label: string;
  kind: "pdf" | "images";
  modifiedTime: string;
  files: DriveBulletinFile[];
}

function stripExtension(name: string): string {
  return name.replace(/\.(pdf|png|jpe?g|webp)$/i, "").trim();
}

/**
 * 같은 주간에 올라온 다중 이미지(예: ...983.jpg + ...983_01.jpg, 20261220_1.jpg + 20261220_2.jpg, 주보_겉지.jpg + 주보_속지.jpg)를
 * 하나의 주보 묶음으로 묶기 위한 정규화 접두어 추출
 */
function extractImageGroupKey(filename: string): string {
  const base = stripExtension(filename);
  const cleaned = base
    .replace(/[\s_-]*(겉지|속지|앞면|뒷면|표지|내지|outer|inner|cover|inside)$/i, "")
    .replace(/[\s_-]*(?:page|p)?0?[1-9]$/i, "")
    .trim();
  return (cleaned || base).toLowerCase();
}

function groupDriveFilesIntoBundles(
  files: DriveBulletinFile[],
  keepWeeks: number
): DriveBulletinBundle[] {
  const bundles: DriveBulletinBundle[] = [];
  const imageBuckets = new Map<string, DriveBulletinFile[]>();

  for (const file of files) {
    if (file.mimeType === "application/pdf") {
      bundles.push({
        id: file.id,
        label: stripExtension(file.name),
        kind: "pdf",
        modifiedTime: file.modifiedTime,
        files: [file],
      });
      continue;
    }

    if (file.mimeType.startsWith("image/")) {
      const key = extractImageGroupKey(file.name);
      const list = imageBuckets.get(key) ?? [];
      list.push(file);
      imageBuckets.set(key, list);
    }
  }

  // 접두어 기준 묶음 생성
  const singleImageBuckets: DriveBulletinFile[] = [];
  for (const [, list] of imageBuckets) {
    if (list.length >= 2) {
      const sorted = [...list].sort((a, b) =>
        a.name.localeCompare(b.name, "ko", { numeric: true })
      );
      const latestTime = [...sorted]
        .map((f) => f.modifiedTime)
        .sort()
        .reverse()[0];
      bundles.push({
        id: sorted.map((f) => f.id).join(","),
        label: stripExtension(sorted[0].name),
        kind: "images",
        modifiedTime: latestTime || sorted[0].modifiedTime,
        files: sorted,
      });
    } else if (list.length === 1) {
      singleImageBuckets.push(list[0]);
    }
  }

  // 접두어가 다르더라도 30분 이내 같은 날 업로드된 이미지 2~4장은 한 주보로 자연스럽게 묶기
  const sortedSingles = [...singleImageBuckets].sort((a, b) =>
    b.modifiedTime.localeCompare(a.modifiedTime)
  );
  const visited = new Set<string>();
  for (let i = 0; i < sortedSingles.length; i++) {
    const first = sortedSingles[i];
    if (visited.has(first.id)) continue;
    visited.add(first.id);

    const group = [first];
    const t0 = new Date(first.modifiedTime).getTime();

    for (let j = i + 1; j < sortedSingles.length; j++) {
      const cand = sortedSingles[j];
      if (visited.has(cand.id)) continue;
      const t1 = new Date(cand.modifiedTime).getTime();
      if (
        !Number.isNaN(t0) &&
        !Number.isNaN(t1) &&
        Math.abs(t0 - t1) <= 30 * 60 * 1000 &&
        group.length < 4
      ) {
        visited.add(cand.id);
        group.push(cand);
      }
    }

    const ordered = [...group].sort((a, b) =>
      a.name.localeCompare(b.name, "ko", { numeric: true })
    );
    bundles.push({
      id: ordered.map((f) => f.id).join(","),
      label: stripExtension(ordered[0].name),
      kind: "images",
      modifiedTime: first.modifiedTime,
      files: ordered,
    });
  }

  return bundles
    .sort((a, b) => b.modifiedTime.localeCompare(a.modifiedTime))
    .slice(0, keepWeeks);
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
        bundles: [],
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
        bundles: [],
      });
    }

    const escapedFolderId = folderId.replace(/'/g, "\\'");
    const q = `'${escapedFolderId}' in parents and trashed = false and (mimeType = 'application/pdf' or mimeType contains 'image/')`;

    const fetchPageSize = Math.min(100, Math.max(keepWeeks * 6, 20));
    const params = new URLSearchParams({
      q,
      orderBy: "modifiedTime desc",
      pageSize: String(fetchPageSize),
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
        bundles: [],
      });
    }

    const json = (await driveRes.json()) as { files?: DriveBulletinFile[] };
    const files = Array.isArray(json.files) ? json.files : [];
    const bundles = groupDriveFilesIntoBundles(files, keepWeeks);

    return NextResponse.json({
      ok: true,
      unconfigured: false,
      files: files.slice(0, keepWeeks),
      bundles,
    });
  } catch {
    return NextResponse.json({
      ok: false,
      unconfigured: false,
      reason: "network_error",
      message: "주보 목록을 불러오는 중 일시적인 오류가 발생했습니다.",
      files: [],
      bundles: [],
    });
  }
}
