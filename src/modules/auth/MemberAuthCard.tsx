"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import {
  Badge,
  BottomSheet,
  Button,
  Card,
  type ButtonTone,
  type PastelCardTheme,
} from "@/design-system";
import { formatPhoneAuto, normalizeBirth6 } from "@/lib/yoram-auth";
import { useYoramAuth } from "./YoramAuthContext";

interface MemberAuthFormProps {
  tone?: ButtonTone;
  onSuccess?: () => void;
}

export function MemberAuthForm({
  tone = "sunshine",
  onSuccess,
}: MemberAuthFormProps) {
  const { login } = useYoramAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [birth6, setBirth6] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);

    try {
      const res = await login({ name, phone, birth6 });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      onSuccess?.();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
      <div className="space-y-1">
        <label
          htmlFor="yoram-auth-name"
          className="block text-xs font-bold text-slate-700"
        >
          성함
        </label>
        <input
          id="yoram-auth-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="교적에 등록된 이름 (예: 홍길동)"
          autoComplete="name"
          required
          className="w-full min-h-11 rounded-xl border border-amber-200/80 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-400/20"
        />
      </div>

      <div className="space-y-1">
        <label
          htmlFor="yoram-auth-phone"
          className="block text-xs font-bold text-slate-700"
        >
          휴대폰 번호
        </label>
        <input
          id="yoram-auth-phone"
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(formatPhoneAuto(e.target.value))}
          placeholder="010-0000-0000 (하이픈 없이 가능)"
          autoComplete="tel"
          required
          className="w-full min-h-11 rounded-xl border border-amber-200/80 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 tabular-nums focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-400/20"
        />
      </div>

      <div className="space-y-1">
        <label
          htmlFor="yoram-auth-birth6"
          className="block text-xs font-bold text-slate-700"
        >
          생년월일 6자리 (YYMMDD)
        </label>
        <input
          id="yoram-auth-birth6"
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={birth6}
          onChange={(e) => setBirth6(normalizeBirth6(e.target.value))}
          placeholder="예: 850315"
          required
          className="w-full min-h-11 rounded-xl border border-amber-200/80 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 tracking-widest tabular-nums focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-400/20"
        />
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200/80 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-800 leading-relaxed">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      <Button
        type="submit"
        variant="primary"
        tone={tone}
        size="primary"
        fullWidth
        disabled={submitting}
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>교인 정보 확인 중…</span>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-4 h-4" />
            <span>교인 간편 인증하기</span>
          </>
        )}
      </Button>

      <p className="text-xs text-slate-500 text-center leading-relaxed break-keep">
        한 번 인증하면 이 스마트폰에서 90일간 자동 유지됩니다.
      </p>
    </form>
  );
}

export interface MemberAuthCardProps {
  title?: string;
  description?: string;
  pastel?: PastelCardTheme;
  tone?: ButtonTone;
  onSuccess?: () => void;
}

export function MemberAuthCard({
  title = "교인 간편 인증이 필요합니다",
  description = "교적에 등록된 이름·휴대폰 번호·생년월일 6자리로 안전하게 본인 확인을 진행해 주세요.",
  pastel = "sunshine",
  tone = "sunshine",
  onSuccess,
}: MemberAuthCardProps) {
  return (
    <Card pastel={pastel} className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-white text-orange-500 shadow-2xs flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 leading-snug break-keep">
              {title}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed break-keep">
              {description}
            </p>
          </div>
        </div>
        <Badge tone="whiteSoft">교인 전용</Badge>
      </div>

      <MemberAuthForm tone={tone} onSuccess={onSuccess} />
    </Card>
  );
}

export function MemberAuthSheet({
  open,
  onClose,
  title = "교인 간편 인증",
  subtitle = "등록된 성도 본인 확인 후 안전하게 이용하실 수 있습니다.",
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
}) {
  return (
    <BottomSheet open={open} onClose={onClose} title={title} subtitle={subtitle}>
      <MemberAuthForm onSuccess={onClose} />
    </BottomSheet>
  );
}
