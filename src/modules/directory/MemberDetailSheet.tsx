"use client";

import React from "react";
import {
  Cake,
  Heart,
  MessageSquare,
  PencilLine,
  Phone,
  Users,
} from "lucide-react";
import { Badge, BottomSheet, Button } from "@/design-system";
import type { YoramDirectoryRow } from "@/lib/types";
import { formatPhoneAuto, normalizePhoneDigits } from "@/lib/yoram-auth";

export interface MemberDetailSheetProps {
  member: YoramDirectoryRow | null;
  allMembers: YoramDirectoryRow[];
  currentMemberId?: string | null;
  groupLabel?: string;
  onClose: () => void;
  onSelectMember: (next: YoramDirectoryRow) => void;
  onOpenProfileRequest?: (phone: string) => void;
}

function formatBirthKorean(mmdd: string | null): string | null {
  if (!mmdd) return null;
  const parts = mmdd.split("-");
  if (parts.length !== 2) return null;
  const m = Number.parseInt(parts[0], 10);
  const d = Number.parseInt(parts[1], 10);
  if (Number.isNaN(m) || Number.isNaN(d)) return null;
  return `${m}월 ${d}일`;
}

export function MemberInitialAvatar({
  name,
  photoUrl,
  size = "md",
}: {
  name: string;
  photoUrl: string | null;
  size?: "sm" | "md" | "portrait";
}) {
  const initial = name.trim().slice(0, 1) || "성";

  if (size === "portrait") {
    return (
      <div className="w-full aspect-[3/4] rounded-2xl overflow-hidden border border-slate-200/80 bg-teal-50/70 flex items-center justify-center">
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoUrl}
            alt={`${name} 프로필 사진`}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-2xl font-bold text-teal-700/80 select-none">
            {initial}
          </span>
        )}
      </div>
    );
  }

  const dim = size === "sm" ? "w-11 h-11 rounded-xl text-sm" : "w-14 h-14 rounded-2xl text-lg";
  return (
    <div
      className={`${dim} overflow-hidden border border-slate-200/80 bg-teal-50/80 text-teal-800 font-bold flex items-center justify-center shrink-0`}
    >
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoUrl}
          alt={`${name} 프로필 사진`}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className="select-none">{initial}</span>
      )}
    </div>
  );
}

export function MemberDetailSheet({
  member,
  allMembers,
  currentMemberId,
  groupLabel = "목장",
  onClose,
  onSelectMember,
  onOpenProfileRequest,
}: MemberDetailSheetProps) {
  if (!member) return null;

  const digits = normalizePhoneDigits(member.phone);
  const displayPhone = digits ? formatPhoneAuto(digits) : "";
  const birthKorean = formatBirthKorean(member.birth_mmdd);
  const isSelf = Boolean(currentMemberId && currentMemberId === member.id);

  const familyMembers = member.family_member_ids
    .map((fid) => allMembers.find((m) => m.id === fid))
    .filter((m): m is YoramDirectoryRow => Boolean(m && m.id !== member.id));

  return (
    <BottomSheet
      open={Boolean(member)}
      onClose={onClose}
      title={`${member.name}${member.position ? ` ${member.position}` : ""}`}
      subtitle={
        member.group_name
          ? `${groupLabel} · ${member.group_name}`
          : "교인 요람 상세 정보"
      }
    >
      <div className="space-y-4">
        {/* 상단 3:4 사진 + 기본 정보 */}
        <div className="flex items-start gap-4">
          <div className="w-24 shrink-0">
            <MemberInitialAvatar
              name={member.name}
              photoUrl={member.photo_url}
              size="portrait"
            />
          </div>

          <div className="flex-1 min-w-0 space-y-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-lg font-bold text-slate-900">
                {member.name}
              </span>
              {member.position && <Badge tone="teal">{member.position}</Badge>}
              {isSelf && <Badge tone="sky">본인</Badge>}
            </div>

            {member.group_name && (
              <p className="text-xs text-slate-600 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                <span>
                  {groupLabel}: <strong className="text-slate-800">{member.group_name}</strong>
                </span>
              </p>
            )}

            {birthKorean && (
              <p className="text-xs text-slate-600 flex items-center gap-1.5 tabular-nums">
                <Cake className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                <span>생일: {birthKorean}</span>
              </p>
            )}

            {displayPhone && (
              <p className="text-sm font-semibold text-slate-800 tabular-nums pt-0.5">
                {displayPhone}
              </p>
            )}
          </div>
        </div>

        {/* 전화걸기 · 문자보내기 원클릭 버튼 */}
        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={digits ? `tel:${digits}` : undefined}
            aria-disabled={!digits}
            className={[
              "h-11 rounded-xl px-4 text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors",
              digits
                ? "bg-teal-700 text-white hover:bg-teal-800 shadow-xs"
                : "bg-slate-100 text-slate-400 pointer-events-none",
            ].join(" ")}
          >
            <Phone className="w-4 h-4 shrink-0" />
            <span>전화걸기</span>
          </a>

          <a
            href={digits ? `sms:${digits}` : undefined}
            aria-disabled={!digits}
            className={[
              "h-11 rounded-xl px-4 text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors border",
              digits
                ? "bg-teal-50 text-teal-800 border-teal-200/80 hover:bg-teal-100/80"
                : "bg-slate-50 text-slate-400 border-slate-200 pointer-events-none",
            ].join(" ")}
          >
            <MessageSquare className="w-4 h-4 shrink-0" />
            <span>문자보내기</span>
          </a>
        </div>

        {/* 사역팀 */}
        {member.team_names.length > 0 && (
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2">
            <p className="text-xs font-semibold text-slate-600">소속 사역팀</p>
            <div className="flex flex-wrap gap-1.5">
              {member.team_names.map((team) => (
                <Badge key={team} tone="slate">
                  {team}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* 가족 구성원 칩 (클릭 시 해당 가족 상세로 즉시 전환) */}
        {familyMembers.length > 0 && (
          <div className="rounded-xl bg-teal-50/50 border border-teal-200/60 p-3 space-y-2">
            <p className="text-xs font-semibold text-teal-900 flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-teal-700" />
              <span>가족 구성원 (눌러서 바로 보기)</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {familyMembers.map((fam) => (
                <button
                  key={fam.id}
                  type="button"
                  onClick={() => onSelectMember(fam)}
                  className="h-8 px-3 rounded-lg bg-white border border-teal-200/80 text-xs font-semibold text-teal-800 hover:bg-teal-50 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <span>{fam.name}</span>
                  {fam.position && (
                    <span className="text-[11px] font-normal text-slate-500">
                      {fam.position}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 본인인 경우 내 연락처 · 사진 수정 요청 */}
        {isSelf && onOpenProfileRequest && (
          <Button
            variant="outline"
            size="primary"
            fullWidth
            onClick={() => {
              onClose();
              onOpenProfileRequest(displayPhone);
            }}
          >
            <PencilLine className="w-4 h-4" />
            <span>내 연락처 · 사진 수정 요청</span>
          </Button>
        )}
      </div>
    </BottomSheet>
  );
}
