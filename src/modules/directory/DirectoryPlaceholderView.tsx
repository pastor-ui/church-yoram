"use client";

import React from "react";
import Link from "next/link";
import { Cake, Lock, ShieldCheck, Users } from "lucide-react";
import { AppShell, Badge, Button, Card } from "@/design-system";

export function DirectoryPlaceholderView() {
  const currentMonth = new Date().getMonth() + 1;

  return (
    <AppShell title="교인 요람" backHref="/">
      <div className="space-y-4">
        {/* 교인 인증 안내 히어로 */}
        <Card className="bg-gradient-to-br from-teal-50/70 via-white to-white border-teal-200/70 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  교인 간편 인증 전용
                </h2>
                <p className="text-xs text-slate-500">
                  3단계 인증 기능 연동 예정
                </p>
              </div>
            </div>
            <Badge tone="teal">
              <Lock className="w-3 h-3" />
              <span>인증 필요</span>
            </Badge>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            성도님들의 소중한 연락처와 가족 정보 보호를 위해, 등록된 교인만{" "}
            <strong className="text-slate-800">
              이름 · 휴대폰 번호 · 생년월일 6자리
            </strong>{" "}
            간편 인증 후 열람할 수 있도록 준비 중입니다.
          </p>

          <div className="rounded-xl bg-white border border-slate-200/80 p-3 space-y-1.5 text-xs text-slate-600">
            <div className="flex items-center gap-1.5 font-semibold text-teal-800">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>개인정보 안전 보호 원칙</span>
            </div>
            <ul className="list-disc pl-4 space-y-1 leading-relaxed">
              <li>요람 공개에 동의한 출석·새가족 성도만 표시됩니다.</li>
              <li>주민등록번호, 주소, 목회노트, 재정 정보는 원천 차단됩니다.</li>
              <li>한 번 인증하면 스마트폰에서 90일간 자동 유지됩니다.</li>
            </ul>
          </div>

          <Link href="/settings" className="block">
            <Button variant="secondary" size="primary" fullWidth>
              <span>내정보 · 인증 안내 확인하기</span>
            </Button>
          </Link>
        </Card>

        {/* 이번 달 생일 성도 3~4명 1줄 컴팩트 자리 */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cake className="w-4 h-4 text-sky-700" />
              <h3 className="text-sm font-bold text-slate-900">
                이번 달 생일 성도 ({currentMonth}월)
              </h3>
            </div>
            <Badge tone="sky">3단계 연동</Badge>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="rounded-xl bg-slate-50 border border-dashed border-slate-200 px-2 py-3 text-center space-y-1"
              >
                <p className="text-xs font-semibold text-slate-400">성도명</p>
                <p className="text-[11px] text-slate-400 tabular-nums">
                  {currentMonth}월 -일
                </p>
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-500 text-center">
            교인 인증 완료 후 이번 달 생일 성도 명단이 일자순으로 표시됩니다.
          </p>
        </Card>
      </div>
    </AppShell>
  );
}
