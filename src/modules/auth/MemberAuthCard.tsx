"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import {
  BottomSheet,
  Button,
  Card,
} from "@/design-system";
import { demo } from "@/lib/demo";
import {
  fetchPasswordRequired,
  formatPhoneAuto,
  normalizeBirth6,
} from "@/lib/yoram-auth";
import { useYoramAuth } from "./YoramAuthContext";

interface MemberAuthFormProps {
  onSuccess?: () => void;
}

export function MemberAuthForm({
  onSuccess,
}: MemberAuthFormProps) {
  const { login } = useYoramAuth();
  const [name, setName] = useState(demo?.signIn.name ?? "");
  const [phone, setPhone] = useState(demo?.signIn.phone ?? "");
  const [birth6, setBirth6] = useState(demo?.signIn.birth6 ?? "");
  /** 교회에서 암호를 정해 두었을 때만 칸을 보여 줍니다 */
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [password, setPassword] = useState(demo?.signIn.password ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void fetchPasswordRequired().then((required) => {
      if (active && required) setPasswordRequired(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);

    try {
      const res = await login({
        name,
        phone,
        birth6,
        password: passwordRequired ? password : undefined,
      });
      if (!res.ok) {
        if (res.passwordRequired) setPasswordRequired(true);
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
      {demo && (
        <p className="rounded-xl bg-cream text-ink px-3.5 py-2.5 text-sm font-semibold">
          체험용으로 지어낸 교인 정보를 채워 두었습니다. 아래 단추만 누르시면
          됩니다.
        </p>
      )}

      <div className="space-y-1">
        <label
          htmlFor="yoram-auth-name"
          className="block text-sm font-bold text-deep"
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
          className="w-full min-h-11 rounded-xl border border-line bg-white px-3.5 py-2 text-sm text-deep placeholder:text-sub/70 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
        />
      </div>

      <div className="space-y-1">
        <label
          htmlFor="yoram-auth-phone"
          className="block text-sm font-bold text-deep"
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
          className="w-full min-h-11 rounded-xl border border-line bg-white px-3.5 py-2 text-sm text-deep placeholder:text-sub/70 tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
        />
      </div>

      <div className="space-y-1">
        <label
          htmlFor="yoram-auth-birth6"
          className="block text-sm font-bold text-deep"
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
          className="w-full min-h-11 rounded-xl border border-line bg-white px-3.5 py-2 text-sm text-deep placeholder:text-sub/70 tracking-widest tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
        />
      </div>

      {passwordRequired && (
        <div className="space-y-1">
          <label
            htmlFor="yoram-auth-password"
            className="block text-sm font-bold text-deep"
          >
            교회 암호
          </label>
          <input
            id="yoram-auth-password"
            type="text"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="교회에서 알려 드린 암호"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            aria-describedby="yoram-auth-password-hint"
            className="w-full min-h-11 rounded-xl border border-line bg-white px-3.5 py-2 text-sm text-deep placeholder:text-sub/70 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
          />
          <p
            id="yoram-auth-password-hint"
            className="text-sm text-sub leading-snug break-keep"
          >
            처음 한 번만 적으시면 됩니다.
          </p>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-danger-soft border border-danger-line/40 px-3.5 py-2.5 flex items-start gap-2 text-sm text-danger leading-relaxed">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-danger" />
          <span>{error}</span>
        </div>
      )}

      <Button
        type="submit"
        variant="primary"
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

      <p className="text-sm text-sub text-center leading-relaxed break-keep">
        한 번 인증하면 이 스마트폰에서 계속 유지됩니다. 1년 동안 한 번도 열지 않았을 때만 다시 인증합니다.
      </p>
    </form>
  );
}

export interface MemberAuthCardProps {
  title?: string;
  description?: string;
  onSuccess?: () => void;
}

export function MemberAuthCard({
  title = "교인 간편 인증이 필요합니다",
  description = "교적에 등록된 이름·휴대폰 번호·생년월일 6자리로 안전하게 본인 확인을 진행해 주세요.",
  onSuccess,
}: MemberAuthCardProps) {
  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-xl font-bold leading-snug">{title}</h2>
        <p className="mt-1 text-base text-sub leading-snug">{description}</p>
      </div>

      <MemberAuthForm onSuccess={onSuccess} />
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
