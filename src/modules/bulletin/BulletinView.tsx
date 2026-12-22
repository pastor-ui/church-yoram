"use client";

import React, { useEffect, useState } from "react";
import { Calendar, FileText, FolderOpen, Loader2, RefreshCw } from "lucide-react";
import { AppShell, Badge, Button, Card } from "@/design-system";
import type { YoramBootstrapData, YoramBulletin } from "@/lib/types";
import { keepIfSame, useFreshConfig } from "@/lib/use-fresh-config";
import { fetchDirectBulletins } from "@/lib/yoram-config";
import type { DriveBulletinBundle } from "@/app/api/bulletin/drive/route";
import {
  BulletinCanvasViewer,
  type BulletinViewerSource,
} from "./BulletinCanvasViewer";

export interface BulletinViewProps {
  config: YoramBootstrapData;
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

export function BulletinView({
  config,
  directBulletins: initialBulletins,
}: BulletinViewProps) {
  const { settings } = useFreshConfig(config);
  const isDriveMode = settings.bulletin_source === "google_drive";

  const [driveLoading, setDriveLoading] = useState(isDriveMode);
  const [driveBundles, setDriveBundles] = useState<DriveBulletinBundle[]>([]);
  const [driveGuide, setDriveGuide] = useState<{
    unconfigured: boolean;
    message: string;
  } | null>(null);
  const [selectedDriveBundleId, setSelectedDriveBundleId] = useState<string>("");

  const [directBulletins, setDirectBulletins] = useState(initialBulletins);
  // 직접 고르기 전에는 항상 가장 최근 주보를 보여 줍니다.
  const [pickedDirectId, setPickedDirectId] = useState("");
  const activeDirectBulletin =
    directBulletins.find((b) => b.id === pickedDirectId) ?? directBulletins[0];

  const fetchDriveList = async () => {
    setDriveLoading(true);
    setDriveGuide(null);
    try {
      const res = await fetch("/api/bulletin/drive", { cache: "no-store" });
      const data = (await res.json()) as {
        ok?: boolean;
        unconfigured?: boolean;
        message?: string;
        bundles?: DriveBulletinBundle[];
      };

      if (!data.ok) {
        setDriveBundles([]);
        setDriveGuide({
          unconfigured: Boolean(data.unconfigured),
          message:
            data.message ||
            "교회 설정 > 요람 앱 관리에서 주보 폴더를 연결해 주세요.",
        });
        return;
      }

      const list = Array.isArray(data.bundles) ? data.bundles : [];
      setDriveBundles(list);
      if (list.length > 0) {
        setSelectedDriveBundleId(list[0].id);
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

  // 방금 올린 주보도 바로 보이도록 화면을 연 뒤 목록을 한 번 더 확인
  useEffect(() => {
    if (isDriveMode) return;
    let active = true;
    void fetchDirectBulletins(settings.bulletin_keep_weeks).then((list) => {
      if (active && list) setDirectBulletins((prev) => keepIfSame(prev, list));
    });
    return () => {
      active = false;
    };
  }, [isDriveMode, settings.bulletin_keep_weeks]);

  const activeDriveBundle = driveBundles.find(
    (b) => b.id === selectedDriveBundleId
  );

  let viewerSource: BulletinViewerSource | null = null;
  if (isDriveMode && activeDriveBundle) {
    if (activeDriveBundle.kind === "pdf") {
      viewerSource = {
        kind: "pdf",
        url: `/api/bulletin/drive/file?id=${encodeURIComponent(activeDriveBundle.files[0].id)}`,
      };
    } else {
      viewerSource = {
        kind: "images",
        urls: activeDriveBundle.files.map(
          (f) => `/api/bulletin/drive/file?id=${encodeURIComponent(f.id)}`
        ),
      };
    }
  } else if (!isDriveMode && activeDirectBulletin) {
    const urls = activeDirectBulletin.page_urls;
    if (urls.length === 1 && /\.pdf($|\?)/i.test(urls[0])) {
      viewerSource = { kind: "pdf", url: urls[0] };
    } else {
      viewerSource = {
        kind: "images",
        urls,
      };
    }
  }

  return (
    <AppShell title="이번주 주보" backHref="/">
      <div className="space-y-3.5">
        {/* 상단 주보 선택 바 (소프트 라벤더 테마) */}
        <Card pastel="lavender" slim className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-white text-violet-600 shadow-2xs flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </span>
              <span className="text-sm font-bold text-slate-900 truncate">
                최근 주보 선택
              </span>
            </div>
            <Badge tone="whiteSoft">
              {settings.bulletin_split_mode === "fold3_booklet"
                ? "3면 책자순"
                : settings.bulletin_split_mode === "split2"
                  ? "2면 분할"
                  : isDriveMode
                    ? "드라이브"
                    : "직접 업로드"}
            </Badge>
          </div>

          {isDriveMode ? (
            driveBundles.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {driveBundles.map((bundle, idx) => {
                  const active = bundle.id === selectedDriveBundleId;
                  return (
                    <button
                      key={bundle.id}
                      type="button"
                      onClick={() => setSelectedDriveBundleId(bundle.id)}
                      className={[
                        "min-h-8 px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer",
                        active
                          ? "bg-violet-600 text-white border-violet-600 shadow-xs"
                          : "bg-white/90 text-slate-700 border-violet-200/70 hover:bg-white",
                      ].join(" ")}
                    >
                      {idx === 0 ? "최신 · " : ""}
                      {bundle.label}
                    </button>
                  );
                })}
              </div>
            )
          ) : directBulletins.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {directBulletins.map((item, idx) => {
                const active = item.id === activeDirectBulletin?.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPickedDirectId(item.id)}
                    className={[
                      "min-h-8 px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer tabular-nums",
                      active
                        ? "bg-violet-600 text-white border-violet-600 shadow-xs"
                        : "bg-white/90 text-slate-700 border-violet-200/70 hover:bg-white",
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

        {isDriveMode && driveLoading ? (
          <Card className="py-14 flex flex-col items-center justify-center gap-2.5 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-violet-600" />
            <p className="text-xs font-medium">
              구글 드라이브에서 최근 주보를 확인하는 중입니다…
            </p>
          </Card>
        ) : isDriveMode && driveGuide ? (
          <Card pastel="lavender" className="py-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-white text-violet-600 mx-auto flex items-center justify-center shadow-2xs">
              <FolderOpen className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-slate-900">
                주보 폴더 연결이 필요합니다
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed max-w-[300px] mx-auto">
                {driveGuide.message}
              </p>
            </div>
            {!driveGuide.unconfigured && (
              <Button
                variant="primary"
                tone="lavender"
                size="secondary"
                onClick={() => void fetchDriveList()}
              >
                <RefreshCw className="w-4 h-4" />
                <span>다시 불러오기</span>
              </Button>
            )}
          </Card>
        ) : !viewerSource ? (
          <Card pastel="lavender" className="py-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-white text-violet-500 mx-auto flex items-center justify-center shadow-2xs">
              <Calendar className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-slate-900">
                등록된 주보가 아직 없습니다
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed max-w-[290px] mx-auto">
                {isDriveMode
                  ? "연결된 구글 드라이브 폴더에 PDF 또는 이미지 주보를 올려 주시면 자동으로 표시됩니다."
                  : "관리자 화면의 요람 앱 관리에서 이번 주 주보 이미지를 등록해 주세요."}
              </p>
            </div>
          </Card>
        ) : (
          <BulletinCanvasViewer
            source={viewerSource}
            defaultSplitMode={settings.bulletin_split_mode}
            defaultCoverSheet={settings.bulletin_cover_sheet}
            templateOverlay={settings.bulletin_template_overlay}
          />
        )}
      </div>
    </AppShell>
  );
}
