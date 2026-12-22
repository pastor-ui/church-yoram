"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Download,
  Lock,
  LogOut,
  PencilLine,
  ShieldCheck,
  Smartphone,
  Type,
  UserCircle,
  Users,
} from "lucide-react";
import {
  AppShell,
  Badge,
  BottomSheet,
  Button,
  Card,
  useFontScale,
} from "@/design-system";
import {
  MemberAuthSheet,
  ProfileRequestSheet,
  useYoramAuth,
} from "@/modules/auth";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface SettingsViewProps {
  churchName: string;
  groupLabel: string;
  isFallback: boolean;
}

export function SettingsView({
  churchName,
  groupLabel,
  isFallback,
}: SettingsViewProps) {
  const { mode, setMode } = useFontScale();
  const { member, isAuthenticated, logout } = useYoramAuth();

  const [guideTab, setGuideTab] = useState<"android" | "ios">("android");
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installedMsg, setInstalledMsg] = useState("");
  const [authSheetOpen, setAuthSheetOpen] = useState(false);
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      setGuideTab("ios");
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstalledMsg("홈 화면에 요람 앱이 추가되었습니다.");
    }
    setDeferredPrompt(null);
  };

  return (
    <AppShell title="내정보 · 앱 설정" backHref="/">
      <div className="space-y-4">
        {/* 1. 교인 인증 상태 영역 (이름 + 직분 + 소속 소그룹 친절 표시) */}
        <Card pastel="cream" className="space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                {isAuthenticated ? (
                  <ShieldCheck className="w-5 h-5" />
                ) : (
                  <UserCircle className="w-5 h-5" />
                )}
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-extrabold text-slate-900 truncate">
                  {isAuthenticated && member
                    ? member.name
                    : `${churchName} 성도`}
                </h2>
                {isAuthenticated && member ? (
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    {member.position && (
                      <Badge tone="lavender">{member.position}</Badge>
                    )}
                    {member.group_name ? (
                      <Badge tone="mint">
                        <Users className="w-3 h-3" />
                        <span>
                          {groupLabel}: {member.group_name}
                        </span>
                      </Badge>
                    ) : (
                      <span className="text-xs text-slate-600">
                        교인 인증 완료
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 mt-0.5">
                    공개 모드 이용 중
                  </p>
                )}
              </div>
            </div>

            {isAuthenticated ? (
              <Badge tone="mint">인증됨</Badge>
            ) : (
              <Badge tone="whiteSoft">
                <Lock className="w-3 h-3" />
                <span>미인증</span>
              </Badge>
            )}
          </div>

          {isAuthenticated ? (
            <div className="space-y-2 pt-1">
              <Button
                variant="primary"
                tone="lavender"
                size="primary"
                fullWidth
                onClick={() => setProfileSheetOpen(true)}
              >
                <PencilLine className="w-4 h-4" />
                <span>내 연락처 · 사진 수정 요청</span>
              </Button>
              <Button
                variant="outline"
                size="secondary"
                fullWidth
                onClick={() => setLogoutConfirmOpen(true)}
              >
                <LogOut className="w-4 h-4" />
                <span>교인 인증 해제</span>
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed break-keep">
                이름 · 휴대폰 번호 · 생년월일 6자리로 한 번만 인증하시면 교인
                요람, 이번 달 생일, 성경읽기 기록 저장, 실시간 기도요청을 모두
                이용하실 수 있습니다.
              </p>
              <Button
                variant="primary"
                tone="lavender"
                size="primary"
                fullWidth
                onClick={() => setAuthSheetOpen(true)}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>교인 간편 인증하기</span>
              </Button>
            </div>
          )}
        </Card>

        {/* 2. 1단계 상향된 2단 글자 크기 전역 모드 */}
        <Card className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-amber-50 text-orange-500 flex items-center justify-center shrink-0">
              <Type className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                글자 크기 설정
              </h3>
              <p className="text-xs text-slate-600">
                모든 페이지에 즉시 반영되고 자동 저장됩니다
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={mode === "normal" ? "primary" : "outline"}
              tone="sunshine"
              size="primary"
              fullWidth
              onClick={() => setMode("normal")}
              aria-pressed={mode === "normal"}
            >
              {mode === "normal" && <Check className="w-4 h-4" />}
              <span>기본 글씨</span>
            </Button>
            <Button
              variant={mode === "large" ? "primary" : "outline"}
              tone="sunshine"
              size="primary"
              fullWidth
              onClick={() => setMode("large")}
              aria-pressed={mode === "large"}
            >
              {mode === "large" && <Check className="w-4 h-4" />}
              <span>더 큰 글씨</span>
            </Button>
          </div>

          <div className="rounded-xl bg-amber-50/60 border border-amber-200/60 px-3.5 py-2.5 text-sm text-slate-700 leading-relaxed break-keep">
            미리보기: &ldquo;주의 말씀은 내 발에 등이요 내 길에 빛이니이다&rdquo;
            (시편 119:105)
          </div>
        </Card>

        {/* 3. 스마트폰 홈 화면 앱 설치 안내 (갤럭시 / 아이폰) */}
        <Card className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                홈 화면에 앱처럼 설치하기
              </h3>
              <p className="text-xs text-slate-600">
                바탕화면 아이콘으로 주보와 요람을 한 번에 열어요
              </p>
            </div>
          </div>

          {deferredPrompt && (
            <Button
              variant="primary"
              tone="sky"
              size="primary"
              fullWidth
              onClick={() => void handleInstallApp()}
            >
              <Download className="w-4 h-4" />
              <span>지금 바로 홈 화면에 추가</span>
            </Button>
          )}

          {installedMsg && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200/70 px-3 py-2 text-xs font-medium text-emerald-800">
              {installedMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-amber-50/90 p-1">
            <button
              type="button"
              onClick={() => setGuideTab("android")}
              className={[
                "min-h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap",
                guideTab === "android"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900",
              ].join(" ")}
            >
              갤럭시 (안드로이드)
            </button>
            <button
              type="button"
              onClick={() => setGuideTab("ios")}
              className={[
                "min-h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap",
                guideTab === "ios"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900",
              ].join(" ")}
            >
              아이폰 (Safari)
            </button>
          </div>

          {guideTab === "android" ? (
            <ol className="rounded-xl bg-[#FFFDF7] border border-amber-100 p-3.5 list-decimal pl-7 space-y-1.5 text-xs text-slate-700 leading-relaxed break-keep">
              <li>
                <strong>크롬(Chrome)</strong> 또는{" "}
                <strong>삼성 인터넷</strong> 브라우저에서 이 페이지를 열어
                주세요.
              </li>
              <li>
                화면 오른쪽 위(또는 아래)의{" "}
                <strong>메뉴 버튼(⋮ 또는 ≡)</strong>을 누르세요.
              </li>
              <li>
                <strong>&ldquo;홈 화면에 추가&rdquo;</strong> 또는{" "}
                <strong>&ldquo;앱 설치&rdquo;</strong>를 눌러 추가하면 끝입니다.
              </li>
            </ol>
          ) : (
            <ol className="rounded-xl bg-[#FFFDF7] border border-amber-100 p-3.5 list-decimal pl-7 space-y-1.5 text-xs text-slate-700 leading-relaxed break-keep">
              <li>
                아이폰 기본 브라우저인 <strong>Safari(사파리)</strong>에서 이
                페이지를 열어 주세요.
              </li>
              <li>
                화면 아래 가운데의 <strong>공유 버튼(□↑)</strong>을 누르세요.
              </li>
              <li>
                아래로 살짝 내려 <strong>&ldquo;홈 화면에 추가&rdquo;</strong>를
                선택한 뒤 오른쪽 위 <strong>&ldquo;추가&rdquo;</strong>를
                누르세요.
              </li>
            </ol>
          )}
        </Card>

        <div className="text-center pt-1 pb-2">
          <p className="text-xs text-slate-400">
            {churchName} 모바일 요람 ·{" "}
            {isFallback ? "미리보기 모드 (DB 연결 대기)" : "실시간 연동 중"}
          </p>
        </div>
      </div>

      <MemberAuthSheet
        open={authSheetOpen}
        onClose={() => setAuthSheetOpen(false)}
      />

      <ProfileRequestSheet
        open={profileSheetOpen}
        onClose={() => setProfileSheetOpen(false)}
      />

      <BottomSheet
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        title="교인 인증을 해제할까요?"
        subtitle="해제하면 이 기기에 저장된 요람 캐시가 지워지며, 언제든 다시 인증할 수 있습니다."
      >
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="primary"
            fullWidth
            onClick={() => setLogoutConfirmOpen(false)}
          >
            취소
          </Button>
          <Button
            variant="danger"
            size="primary"
            fullWidth
            onClick={() => {
              logout();
              setLogoutConfirmOpen(false);
            }}
          >
            인증 해제
          </Button>
        </div>
      </BottomSheet>
    </AppShell>
  );
}
