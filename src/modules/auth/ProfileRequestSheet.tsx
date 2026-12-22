"use client";

import React, { useRef, useState } from "react";
import { Camera, CheckCircle2, Loader2, Send, Trash2 } from "lucide-react";
import { BottomSheet, Button } from "@/design-system";
import { getSupabaseClient } from "@/lib/supabase";
import { formatPhoneAuto } from "@/lib/yoram-auth";
import type { YoramSubmitProfileRequestResponse } from "@/lib/types";
import { useYoramAuth } from "./YoramAuthContext";

/** 브라우저에서 프로필 사진을 300px 이하 웹용 JPEG Data URL로 자동 압축 */
async function compressProfilePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxEdge = 300;
      const ratio = Math.min(1, maxEdge / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * ratio));
      const h = Math.max(1, Math.round(img.height * ratio));

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("이미지 처리를 시작하지 못했습니다."));
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      resolve(dataUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("사진 파일을 읽지 못했습니다."));
    };
    img.src = url;
  });
}

export interface ProfileRequestSheetProps {
  open: boolean;
  onClose: () => void;
  currentPhone?: string;
}

export function ProfileRequestSheet({
  open,
  onClose,
  currentPhone = "",
}: ProfileRequestSheetProps) {
  const { token, member } = useYoramAuth();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [phone, setPhone] = useState(currentPhone);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const handleClose = () => {
    setError("");
    setDone(false);
    setPhotoDataUrl(null);
    setNote("");
    onClose();
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("사진 파일(JPG, PNG 등)만 선택할 수 있습니다.");
      return;
    }
    setError("");
    setCompressing(true);
    try {
      const compressed = await compressProfilePhoto(file);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "사진 압축에 실패했습니다."
      );
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError("교인 인증이 필요합니다.");
      return;
    }
    if (!phone.trim() && !photoDataUrl && !note.trim()) {
      setError("변경할 휴대폰 번호, 사진 또는 메모 중 하나 이상을 입력해 주세요.");
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("DB 연결이 설정되지 않았습니다.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const { data, error: rpcError } = await supabase.rpc(
        "yoram_submit_profile_request",
        {
          p_token: token,
          p_phone: phone.trim() || null,
          p_photo_url: photoDataUrl || null,
          p_note: note.trim(),
        }
      );

      if (rpcError) {
        setError("수정 요청을 전송하지 못했습니다. 잠시 후 다시 시도해 주세요.");
        return;
      }

      const res = data as YoramSubmitProfileRequestResponse | null;
      if (!res?.ok) {
        setError(res?.message || "수정 요청 처리에 실패했습니다.");
        return;
      }

      setDone(true);
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={handleClose}
      title="내 연락처 · 사진 수정 요청"
      subtitle={
        member
          ? `${member.name} 성도님의 정보 변경을 교회 관리자에게 요청합니다.`
          : "변경된 연락처나 새 사진을 관리자에게 전달합니다."
      }
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handlePhotoSelect(e)}
      />

      {done ? (
        <div className="py-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900">
              수정 요청이 접수되었습니다
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              교회 관리자(담임목사) 확인 및 승인 후
              <br />
              모바일 요람에 자동으로 반영됩니다.
            </p>
          </div>
          <Button
            variant="primary"
            size="primary"
            fullWidth
            onClick={handleClose}
          >
            확인
          </Button>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {/* 새 프로필 사진 */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700">
              새 프로필 사진 (선택 · 300px 자동 최적화)
            </span>
            <div className="flex items-center gap-3">
              <div className="w-16 h-20 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                {photoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photoDataUrl}
                    alt="새 프로필 사진 미리보기"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Camera className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <div className="flex-1 space-y-1.5">
                <Button
                  variant="secondary"
                  size="secondary"
                  onClick={() => fileRef.current?.click()}
                  disabled={compressing}
                >
                  {compressing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                  <span>{photoDataUrl ? "사진 다시 선택" : "사진 고르기"}</span>
                </Button>
                {photoDataUrl && (
                  <Button
                    variant="ghost"
                    size="compact"
                    onClick={() => setPhotoDataUrl(null)}
                    className="text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>사진 취소</span>
                  </Button>
                )}
                <p className="text-[11px] text-slate-500">
                  얼굴이 잘 나온 3:4 세로 사진을 권장합니다.
                </p>
              </div>
            </div>
          </div>

          {/* 새 휴대폰 번호 */}
          <div className="space-y-1">
            <label
              htmlFor="profile-req-phone"
              className="block text-xs font-semibold text-slate-700"
            >
              변경된 휴대폰 번호 (선택)
            </label>
            <input
              id="profile-req-phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(formatPhoneAuto(e.target.value))}
              placeholder="010-0000-0000"
              className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 tabular-nums focus:outline-none focus:border-teal-600"
            />
          </div>

          {/* 메모 */}
          <div className="space-y-1">
            <label
              htmlFor="profile-req-note"
              className="block text-xs font-semibold text-slate-700"
            >
              전달 메모 (선택)
            </label>
            <textarea
              id="profile-req-note"
              rows={3}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="예) 번호가 바뀌었습니다. / 새 사진으로 교체 부탁드립니다."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 resize-none"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200/80 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-[11px] text-slate-500 leading-relaxed">
            제출하신 정보는 관리자 승인 후 요람에 안전하게 반영됩니다.
          </div>

          <Button
            type="submit"
            variant="primary"
            size="primary"
            fullWidth
            disabled={submitting || compressing}
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>전송 중…</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>수정 요청 보내기</span>
              </>
            )}
          </Button>
        </form>
      )}
    </BottomSheet>
  );
}
