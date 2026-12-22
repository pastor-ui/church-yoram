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
      <div className="w-full aspect-[3/4] rounded-2xl overflow-hidden border border-emerald-200/60 bg-emerald-50/80 flex items-center justify-center">
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoUrl}
            alt={`${name} 프로필 사진`}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-xl font-bold text-emerald-700/80 select-none">
            {initial}
          </span>
        )}
      </div>
    );
  }

  const dim =
    size === "sm"
      ? "w-11 h-11 rounded-xl text-base"
      : "w-14 h-14 rounded-2xl text-lg";
  return (
    <div
      className={`${dim} overflow-hidden border border-emerald-200/70 bg-emerald-50 text-emerald-700 font-bold flex items-center justify-center shrink-0`}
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
              <span className="text-lg font-extrabold text-slate-900">
                {member.name}
              </span>
              {member.position && <Badge tone="mint">{member.position}</Badge>}
              {isSelf && <Badge tone="sky">본인</Badge>}
            </div>

            {member.group_name && (
              <p className="text-xs text-slate-600 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {groupLabel}:{" "}
                  <strong className="text-slate-800">{member.group_name}</strong>
                </span>
              </p>
            )}

            {birthKorean && (
              <p className="text-xs text-slate-600 flex items-center gap-1.5 tabular-nums">
                <Cake className="w-4 h-4 text-pink-500 shrink-0" />
                <span>생일: {birthKorean}</span>
              </p>
            )}

            {displayPhone && (
              <p className="text-sm font-bold text-slate-800 tabular-nums pt-0.5">
                {displayPhone}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={digits ? `tel:${digits}` : undefined}
            aria-disabled={!digits}
            className={[
              "min-h-11 rounded-xl px-4 py-2 text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors",
              digits
                ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs"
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
              "min-h-11 rounded-xl px-4 py-2 text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors border",
              digits
                ? "bg-sky-50 text-sky-800 border-sky-200/80 hover:bg-sky-100/80"
                : "bg-slate-50 text-slate-400 border-slate-200 pointer-events-none",
            ].join(" ")}
          >
            <MessageSquare className="w-4 h-4 shrink-0" />
            <span>문자보내기</span>
          </a>
        </div>

        {member.team_names.length > 0 && (
          <div className="rounded-xl bg-white border border-amber-100 p-3 space-y-2">
            <p className="text-xs font-semibold text-slate-600">소속 사역팀</p>
            <div className="flex flex-wrap gap-1.5">
              {member.team_names.map((team) => (
                <Badge key={team} tone="cream">
                  {team}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {familyMembers.length > 0 && (
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/60 p-3 space-y-2">
            <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
              <Heart className="w-4 h-4 text-emerald-600" />
              <span>가족 구성원 (눌러서 바로 보기)</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {familyMembers.map((fam) => (
                <button
                  key={fam.id}
                  type="button"
                  onClick={() => onSelectMember(fam)}
                  className="min-h-9 px-3 py-1 rounded-xl bg-white border border-emerald-200/80 text-xs font-bold text-emerald-900 hover:bg-emerald-50 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <span>{fam.name}</span>
                  {fam.position && (
                    <span className="font-normal text-slate-500">
                      {fam.position}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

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
