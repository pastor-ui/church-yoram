"use client";

import React, { useRef } from "react";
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
import { useMemberPhoto } from "./use-member-photo";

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

const AVATAR_COLORS = [
  "bg-[#ffe3a0] text-[#7a5200]",
  "bg-[#cbe6de] text-[#0b5f58]",
  "bg-[#cde4ef] text-[#1f5b75]",
  "bg-[#fbd5ca] text-[#8f3420]",
];

const AVATAR_SIZES = {
  md: "w-14 h-14 rounded-full text-xl",
  lg: "w-21 h-21 rounded-full text-3xl",
  xl: "w-24 h-24 rounded-full text-4xl",
  /** 사진첩: 칸의 위쪽을 가득 채웁니다 */
  album: "w-full aspect-[9/10] text-3xl",
  portrait: "w-full aspect-[3/4] rounded-2xl text-3xl",
};

/** 사진이 없거나 아직 받는 중이면 이름 첫 글자를 보여 줍니다 (같은 사람은 늘 같은 색) */
export function MemberInitialAvatar({
  id,
  name,
  hasPhoto,
  size = "md",
}: {
  id: string;
  name: string;
  hasPhoto: boolean;
  size?: keyof typeof AVATAR_SIZES;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const photoUrl = useMemberPhoto(ref, id, hasPhoto);
  const colorIndex =
    [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) %
    AVATAR_COLORS.length;
  return (
    <span
      ref={ref}
      className={`${AVATAR_SIZES[size]} ${AVATAR_COLORS[colorIndex]} overflow-hidden font-bold flex items-center justify-center shrink-0`}
    >
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoUrl}
          alt=""
          loading="lazy"
          decoding="async"
          // 세로 사진은 얼굴이 위쪽에 있어, 조금 위를 기준으로 잘라야 얼굴이 가운데 옵니다
          className="w-full h-full object-cover object-[50%_20%]"
        />
      ) : (
        <span aria-hidden="true">{name.trim().slice(0, 1) || "성"}</span>
      )}
    </span>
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
              key={member.id}
              id={member.id}
              name={member.name}
              hasPhoto={member.has_photo}
              size="portrait"
            />
          </div>

          <div className="flex-1 min-w-0 space-y-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xl font-bold">{member.name}</span>
              {member.position && <Badge tone="theme">{member.position}</Badge>}
              {isSelf && <Badge tone="sun">본인</Badge>}
            </div>

            {member.group_name && (
              <p className="text-sm text-sub flex items-center gap-1.5">
                <Users className="w-4 h-4 text-primary shrink-0" />
                <span>
                  {groupLabel}:{" "}
                  <strong className="text-deep">{member.group_name}</strong>
                </span>
              </p>
            )}

            {birthKorean && (
              <p className="text-sm text-sub flex items-center gap-1.5 tabular-nums">
                <Cake className="w-4 h-4 text-primary shrink-0" />
                <span>
                  생일: {member.birth_is_lunar && "음력 "}
                  {birthKorean}
                </span>
              </p>
            )}

            {displayPhone && (
              <p className="text-lg font-bold tabular-nums pt-0.5">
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
              "min-h-13 rounded-2xl px-4 py-2 text-base font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.97] transition-transform",
              digits
                ? "bg-primary text-white"
                : "bg-ground text-sub pointer-events-none",
            ].join(" ")}
          >
            <Phone className="w-5 h-5 shrink-0" />
            <span>전화걸기</span>
          </a>

          <a
            href={digits ? `sms:${digits}` : undefined}
            aria-disabled={!digits}
            className={[
              "min-h-13 rounded-2xl px-4 py-2 text-base font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.97] transition-transform",
              digits
                ? "bg-ground text-deep"
                : "bg-ground text-sub pointer-events-none",
            ].join(" ")}
          >
            <MessageSquare className="w-5 h-5 shrink-0" />
            <span>문자보내기</span>
          </a>
        </div>

        {member.team_names.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-sub">소속 사역팀</p>
            <div className="flex flex-wrap gap-1.5">
              {member.team_names.map((team) => (
                <Badge key={team} tone="sun">
                  {team}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {familyMembers.length > 0 && (
          <div className="rounded-[18px] bg-ground p-3.5 space-y-2">
            <p className="text-sm font-semibold text-sub flex items-center gap-1.5">
              <Heart className="w-4 h-4 text-primary" />
              <span>가족</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {familyMembers.map((fam) => (
                <button
                  key={fam.id}
                  type="button"
                  onClick={() => onSelectMember(fam)}
                  className="min-h-11 px-3.5 py-1 rounded-[14px] bg-white text-base font-bold inline-flex items-center gap-1 whitespace-nowrap active:scale-[0.97] transition-transform"
                >
                  <span>{fam.name}</span>
                  {fam.position && (
                    <span className="font-normal text-sub">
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
