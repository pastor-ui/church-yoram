"use client";

import React from "react";
import {
  BookCheck,
  BookOpen,
  ExternalLink,
  Headphones,
  Lock,
} from "lucide-react";
import { AppShell, Badge, Card } from "@/design-system";
import {
  DEFAULT_BIBLE_AUDIO_URL,
  DEFAULT_BIBLE_READING_URL_TEMPLATE,
  sanitizeExternalUrl,
  type YoramPublicSettings,
} from "@/lib/types";

export interface BiblePlaceholderViewProps {
  settings: YoramPublicSettings;
}

export function BiblePlaceholderView({ settings }: BiblePlaceholderViewProps) {
  // 기본 창세기 1장 링크 조합 (비로그인 상태에서도 '성경읽기' 즉시 열람 가능)
  const rawReadingUrl = (
    settings.bible_reading_url_template || DEFAULT_BIBLE_READING_URL_TEMPLATE
  )
    .replace("{book}", "gen")
    .replace("{chap}", "1");

  const readingUrl =
    sanitizeExternalUrl(rawReadingUrl) ||
    "https://www.bskorea.or.kr/bible/korbibReadpage.php?version=GAE&book=gen&chap=1";
  const audioUrl =
    sanitizeExternalUrl(settings.bible_audio_url) || DEFAULT_BIBLE_AUDIO_URL;

  return (
    <AppShell title="성경읽기 체크" backHref="/">
      <div className="space-y-4">
        {/* 비로그인 상태에서도 바로 쓰는 공식 성경읽기 · 성경듣기 버튼 */}
        <Card className="bg-gradient-to-br from-teal-50/75 via-white to-white border-teal-200/70 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  오늘의 말씀 바로가기
                </h2>
                <p className="text-xs text-slate-500">
                  로그인 없이 바로 읽고 들으실 수 있습니다
                </p>
              </div>
            </div>
            <Badge tone="teal">즉시 이용</Badge>
          </div>

          {/* 버튼명 규칙 엄수: '성경읽기' · '성경듣기' */}
          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={readingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 rounded-xl px-4 text-sm font-semibold bg-teal-700 text-white hover:bg-teal-800 active:scale-[0.99] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow-xs transition-all"
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>성경읽기</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
            </a>

            <a
              href={audioUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 rounded-xl px-4 text-sm font-semibold bg-teal-50 text-teal-800 border border-teal-200/80 hover:bg-teal-100/80 active:scale-[0.99] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all"
            >
              <Headphones className="w-4 h-4 shrink-0" />
              <span>성경듣기</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-75 shrink-0" />
            </a>
          </div>
        </Card>

        {/* 3단계 연동 예정: 66권 1,189장 개인 진도 체크 */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookCheck className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-bold text-slate-900">
                성경 1독 진도 체크 ({settings.bible_plan_year}년)
              </h3>
            </div>
            <Badge tone="slate">
              <Lock className="w-3 h-3" />
              <span>3단계 연동</span>
            </Badge>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">전체 66권 1,189장</span>
              <span className="font-bold text-teal-700 tabular-nums">0%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
              <div className="h-full w-0 bg-teal-700 rounded-full" />
            </div>
            <p className="text-xs text-slate-500 leading-relaxed pt-1">
              3단계 교인 인증이 열리면 매일 읽은 장을 터치 한 번으로 기록하고,
              스마트폰을 바꿔도 내 성경읽기 진도가 안전하게 이어집니다.
            </p>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
