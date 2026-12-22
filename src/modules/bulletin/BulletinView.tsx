"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Calendar, FolderOpen, Loader2, RefreshCw } from "lucide-react";
import { AppShell, Button, Card } from "@/design-system";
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

/** 주보 화면에는 최근 두 주만 보여 줍니다. */
const RECENT_BULLETIN_COUNT = 2;

/** "2026-12-20", "1220주보" 처럼 날짜로 된 이름은 "12월 20일"로 보여 줍니다. */
function shortBulletinLabel(label: string): string {
  const date = label
    .trim()
    .match(/^(?:(?:20)?\d{2}[-._ ]?)?(\d{2})[-._ ]?(\d{2})\s*(?:주보)?$/);
  const month = Number(date?.[1]);
  const day = Number(date?.[2]);
  return month >= 1 && month <= 12 && day >= 1 && day <= 31
    ? `${month}월 ${day}일`
    : label;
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

      const list = (data.bundles ?? []).slice(0, RECENT_BULLETIN_COUNT);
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

  const choices = isDriveMode
    ? driveBundles.map((bundle) => ({
        id: bundle.id,
        label: bundle.label,
        active: bundle.id === selectedDriveBundleId,
        onPick: () => setSelectedDriveBundleId(bundle.id),
      }))
    : directBulletins.slice(0, RECENT_BULLETIN_COUNT).map((item) => ({
        id: item.id,
        label: item.title || item.bulletin_date,
        active: item.id === activeDirectBulletin?.id,
        onPick: () => setPickedDirectId(item.id),
      }));

  // 화면이 다시 그려질 때마다 주보를 처음부터 다시 받지 않도록 기억해 둡니다
  const viewerSource = useMemo((): BulletinViewerSource | null => {
    if (isDriveMode) {
      if (!activeDriveBundle) return null;
      const urls = activeDriveBundle.files.map(
        (f) => `/api/bulletin/drive/file?id=${encodeURIComponent(f.id)}`
      );
      return activeDriveBundle.kind === "pdf"
        ? { kind: "pdf", url: urls[0] }
        : { kind: "images", urls };
    }
    if (!activeDirectBulletin) return null;
    const urls = activeDirectBulletin.page_urls;
    return urls.length === 1 && /\.pdf($|\?)/i.test(urls[0])
      ? { kind: "pdf", url: urls[0] }
      : { kind: "images", urls };
  }, [isDriveMode, activeDriveBundle, activeDirectBulletin]);

  return (
    <AppShell title="이번주 주보" backHref="/">
      <div className="space-y-3.5">
        {choices.length > 1 && (
          <div
            role="group"
            aria-label="주보 날짜 고르기"
            className="grid grid-cols-2 gap-2"
          >
            {choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                onClick={choice.onPick}
                aria-pressed={choice.active}
                className={`min-h-12 px-3 py-1 rounded-full text-base font-bold active:scale-[0.96] transition-transform ${choice.active ? "bg-primary text-white" : "bg-white text-deep"}`}
              >
                {shortBulletinLabel(choice.label)}
              </button>
            ))}
          </div>
        )}

        {isDriveMode && driveLoading ? (
          <Card className="py-14 flex flex-col items-center justify-center gap-2.5 text-sub">
            <Loader2 className="w-7 h-7 animate-spin text-primary" />
            <p className="text-sm font-medium">
              주보를 불러오는 중입니다…
            </p>
          </Card>
        ) : isDriveMode && driveGuide ? (
          <Card className="py-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-ground text-primary mx-auto flex items-center justify-center">
              <FolderOpen className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-deep">
                주보 폴더 연결이 필요합니다
              </h2>
              <p className="text-sm text-sub leading-relaxed max-w-[300px] mx-auto">
                {driveGuide.message}
              </p>
            </div>
            {!driveGuide.unconfigured && (
              <Button
                variant="primary"
                size="secondary"
                onClick={() => void fetchDriveList()}
              >
                <RefreshCw className="w-4 h-4" />
                <span>다시 불러오기</span>
              </Button>
            )}
          </Card>
        ) : !viewerSource ? (
          <Card className="py-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-ground text-primary mx-auto flex items-center justify-center">
              <Calendar className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-deep">
                등록된 주보가 아직 없습니다
              </h2>
              <p className="text-sm text-sub leading-relaxed max-w-[290px] mx-auto">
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
