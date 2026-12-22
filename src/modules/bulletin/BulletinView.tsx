"use client";

import React, { useEffect, useState } from "react";
import { Calendar, FileText, FolderOpen, Loader2, RefreshCw } from "lucide-react";
import { AppShell, Badge, Button, Card } from "@/design-system";
import type { YoramBulletin, YoramPublicSettings } from "@/lib/types";
import {
  BulletinCanvasViewer,
  type BulletinViewerSource,
} from "./BulletinCanvasViewer";

interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
}

export interface BulletinViewProps {
  settings: YoramPublicSettings;
  directBulletins: YoramBulletin[];
}

function formatShortDate(isoOrDate: string): string {
  if (!isoOrDate) return "";
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}.${m}.${day}`;
}

function cleanFileLabel(name: string): string {
  return name.replace(/\.(pdf|png|jpe?g|webp)$/i, "");
}

export function BulletinView({
  settings,
  directBulletins,
}: BulletinViewProps) {
  const isDriveMode = settings.bulletin_source === "google_drive";

  // Google Drive 모드 상태
  const [driveLoading, setDriveLoading] = useState(isDriveMode);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveGuide, setDriveGuide] = useState<{
    unconfigured: boolean;
    message: string;
  } | null>(null);
  const [selectedDriveId, setSelectedDriveId] = useState<string>("");

  // 직접 업로드 모드 상태
  const [selectedDirectId, setSelectedDirectId] = useState<string>(
    directBulletins[0]?.id || ""
  );

  const fetchDriveList = async () => {
    setDriveLoading(true);
    setDriveGuide(null);
    try {
      const res = await fetch("/api/bulletin/drive", { cache: "no-store" });
      const data = (await res.json()) as {
        ok?: boolean;
        unconfigured?: boolean;
        message?: string;
        files?: DriveFileItem[];
      };

      if (!data.ok) {
        setDriveFiles([]);
        setDriveGuide({
          unconfigured: Boolean(data.unconfigured),
          message:
            data.message ||
            "교회 설정 > 요람 앱 관리에서 주보 폴더를 연결해 주세요.",
        });
        return;
      }

      const list = Array.isArray(data.files) ? data.files : [];
      setDriveFiles(list);
      if (list.length > 0) {
        setSelectedDriveId(list[0].id);
      }
    } catch {
      setDriveGuide({
        unconfigured: false,
        message: "구글 드라이브 주보 목록을 불러오지 못했습니다.",
      });
    } finally {
      setDriveLoading(false);
    }
  };

  useEffect(() => {
    if (isDriveMode) {
      void fetchDriveList();
    }
  }, [isDriveMode]);

  const activeDriveFile = driveFiles.find((f) => f.id === selectedDriveId);
  const activeDirectBulletin = directBulletins.find(
    (b) => b.id === selectedDirectId
  );

  let viewerSource: BulletinViewerSource | null = null;
  if (isDriveMode && activeDriveFile) {
    const fileUrl = `/api/bulletin/drive/file?id=${encodeURIComponent(activeDriveFile.id)}`;
    viewerSource =
      activeDriveFile.mimeType === "application/pdf"
        ? { kind: "pdf", url: fileUrl }
        : { kind: "images", urls: [fileUrl] };
  } else if (!isDriveMode && activeDirectBulletin) {
    viewerSource = {
      kind: "images",
      urls: activeDirectBulletin.page_urls,
    };
  }

  return (
    <AppShell title="이번주 주보" backHref="/">
      <div className="space-y-3.5">
        {/* 상단 주보 선택 바 */}
        <Card slim className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-teal-700 shrink-0" />
              <span className="text-xs font-bold text-slate-800 truncate">
                최근 주보 선택
              </span>
            </div>
            <Badge tone="teal">
              {isDriveMode ? "구글 드라이브 연동" : "직접 업로드"}
            </Badge>
          </div>

          {isDriveMode ? (
            driveFiles.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {driveFiles.map((file, idx) => {
                  const active = file.id === selectedDriveId;
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => setSelectedDriveId(file.id)}
                      className={[
                        "h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer shrink-0",
                        active
                          ? "bg-teal-700 text-white border-teal-700"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100",
                      ].join(" ")}
                    >
                      {idx === 0 ? "최신 · " : ""}
                      {cleanFileLabel(file.name)}
                    </button>
                  );
                })}
              </div>
            )
          ) : directBulletins.length > 0 ? (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {directBulletins.map((item, idx) => {
                const active = item.id === selectedDirectId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedDirectId(item.id)}
                    className={[
                      "h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer shrink-0 tabular-nums",
                      active
                        ? "bg-teal-700 text-white border-teal-700"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100",
                    ].join(" ")}
                  >
                    {idx === 0 ? "최신 · " : ""}
                    {item.title || formatShortDate(item.bulletin_date)}
                  </button>
                );
              })}
            </div>
          ) : null}
        </Card>

        {/* 본문 상태 분기 */}
        {isDriveMode && driveLoading ? (
          <Card className="py-14 flex flex-col items-center justify-center gap-2.5 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-teal-700" />
            <p className="text-xs font-medium">
              구글 드라이브에서 최근 주보를 확인하는 중입니다…
            </p>
          </Card>
        ) : isDriveMode && driveGuide ? (
          <Card className="py-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 mx-auto flex items-center justify-center">
              <FolderOpen className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-sm font-bold text-slate-900">
                주보 폴더 연결이 필요합니다
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed max-w-[300px] mx-auto">
                {driveGuide.message}
              </p>
            </div>
            {!driveGuide.unconfigured && (
              <Button
                variant="outline"
                size="secondary"
                onClick={() => void fetchDriveList()}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>다시 불러오기</span>
              </Button>
            )}
          </Card>
        ) : !viewerSource ? (
          <Card className="py-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 mx-auto flex items-center justify-center">
              <Calendar className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900">
                등록된 주보가 아직 없습니다
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed max-w-[290px] mx-auto">
                {isDriveMode
                  ? "연결된 구글 드라이브 폴더에 PDF 또는 이미지 주보를 올려 주시면 자동으로 표시됩니다."
                  : "관리자 화면의 요람 앱 관리에서 이번 주 주보 이미지를 등록해 주세요."}
              </p>
            </div>
          </Card>
        ) : (
          <BulletinCanvasViewer
            source={viewerSource}
            defaultSplitSpread={settings.bulletin_split_spread}
          />
        )}
      </div>
    </AppShell>
  );
}
