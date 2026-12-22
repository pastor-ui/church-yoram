import { NextResponse } from "next/server";
import { loadYoramConfig } from "@/lib/yoram-config";
import { extractGoogleDriveFolderId } from "@/lib/types";
import {
  listDriveFolderBulletins,
  type DriveBulletinFile,
} from "@/lib/drive-bulletin";

export type { DriveBulletinFile };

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

function extractImageGroupKey(filename: string): string {
  const base = stripExtension(filename);
  const cleaned = base
    .replace(
      /[\s_-]*(겉지|속지|앞면|뒷면|표지|내지|outer|inner|cover|inside)$/i,
      ""
    )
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

    const listRes = await listDriveFolderBulletins(folderId, apiKey, keepWeeks);
    if (!listRes.ok) {
      return NextResponse.json({
        ok: false,
        unconfigured: false,
        reason: listRes.reason || "drive_api_error",
        message:
          listRes.message ||
          "구글 드라이브 주보 폴더에 접근하지 못했습니다. 공유 설정과 API 키를 확인해 주세요.",
        files: [],
        bundles: [],
      });
    }

    const bundles = groupDriveFilesIntoBundles(listRes.files, keepWeeks);

    return NextResponse.json({
      ok: true,
      unconfigured: false,
      files: listRes.files.slice(0, keepWeeks),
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
