"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  HeartHandshake,
  Loader2,
  Send,
  Shield,
  Trash2,
  Users,
} from "lucide-react";
import { AppShell, Badge, Button, Card } from "@/design-system";
import { getSupabaseClient } from "@/lib/supabase";
import type {
  YoramPrayerTarget,
  YoramSubmitPrayerResponse,
} from "@/lib/types";
import { MemberAuthCard, useYoramAuth } from "@/modules/auth";

interface LocalPrayerRecord {
  id: string;
  target: YoramPrayerTarget;
  content: string;
  createdAt: string;
}

const LOCAL_PRAYERS_PREFIX = "yoram-recent-prayers-v1:";

function readLocalPrayers(memberId: string): LocalPrayerRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(
      `${LOCAL_PRAYERS_PREFIX}${memberId}`
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalPrayerRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalPrayers(memberId: string, list: LocalPrayerRecord[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${LOCAL_PRAYERS_PREFIX}${memberId}`,
      JSON.stringify(list.slice(0, 20))
    );
  } catch {
    // ignore
  }
}

export interface PrayerRequestViewProps {
  groupLabel?: string;
}

export function PrayerRequestView({
  groupLabel = "목장",
}: PrayerRequestViewProps) {
  const { token, member, isAuthenticated, ready } = useYoramAuth();

  const [target, setTarget] = useState<YoramPrayerTarget>("pastor_only");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [history, setHistory] = useState<LocalPrayerRecord[]>([]);

  useEffect(() => {
    if (member?.id) {
      setHistory(readLocalPrayers(member.id));
    } else {
      setHistory([]);
    }
  }, [member?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !member) return;
    const trimmed = content.trim();
    if (!trimmed) {
      setError("기도요청 내용을 입력해 주세요.");
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("DB 연결이 설정되지 않았습니다.");
      return;
    }

    setError("");
    setSubmitting(true);
    setSubmittedNotice(false);

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "yoram_submit_prayer",
        {
          p_token: token,
          p_target: target,
          p_content: trimmed,
        }
      );

      if (rpcError) {
        setError("기도요청을 전송하지 못했습니다. 잠시 후 다시 시도해 주세요.");
        return;
      }

      const res = data as YoramSubmitPrayerResponse | null;
      if (!res?.ok) {
        setError(res?.message || "기도요청 접수에 실패했습니다.");
        return;
      }

      const nextRecord: LocalPrayerRecord = {
        id: res.id || `local-${Date.now()}`,
        target,
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      const nextList = [nextRecord, ...history].slice(0, 20);
      setHistory(nextList);
      writeLocalPrayers(member.id, nextList);

      setContent("");
      setSubmittedNotice(true);
      setTimeout(() => setSubmittedNotice(false), 4000);
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleClearHistory = () => {
    if (!member) return;
    setHistory([]);
    writeLocalPrayers(member.id, []);
  };

  const formatDateTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    return `${mm}.${dd} ${hh}:${mi}`;
  };

  return (
    <AppShell title="실시간 기도요청" backHref="/">
      {!ready ? (
        <Card className="h-44 animate-pulse bg-orange-50/50" />
      ) : !isAuthenticated || !member ? (
        <MemberAuthCard
          title="실시간 기도요청"
          description="교인 간편 인증 후 담임목사님과 담당 리더에게 기도 제목을 안전하게 전달하실 수 있습니다."
          pastel="apricot"
          tone="apricot"
        />
      ) : (
        <div className="space-y-4">
          {submittedNotice && (
            <Card pastel="mint" className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-emerald-950">
                  기도요청이 안전하게 전달되었습니다
                </p>
                <p className="text-xs text-emerald-900/80 leading-relaxed">
                  선택하신 분께 실시간으로 알림이 전송되어 함께 기도합니다.
                </p>
              </div>
            </Card>
          )}

          {/* 애프리콧 오렌지 테마 기도요청 작성 카드 */}
          <Card pastel="apricot" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-white text-orange-500 shadow-2xs flex items-center justify-center shrink-0">
                  <HeartHandshake className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-900 truncate">
                    기도 제목 남기기
                  </h2>
                  <p className="text-xs text-slate-600 truncate">
                    보내는 분: {member.name}
                    {member.group_name ? ` (${member.group_name})` : ""}
                  </p>
                </div>
              </div>
              <Badge tone="whiteSoft">비공개</Badge>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-700">
                  누구에게 전달할까요?
                </p>
                <div
                  className="space-y-2"
                  role="radiogroup"
                  aria-label="기도요청 전달 대상"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={target === "pastor_only"}
                    onClick={() => setTarget("pastor_only")}
                    className={[
                      "w-full text-left rounded-2xl border p-3.5 transition-all cursor-pointer flex items-start gap-3",
                      target === "pastor_only"
                        ? "bg-white border-orange-500 ring-2 ring-orange-400/20 shadow-2xs"
                        : "bg-white/80 border-orange-200/70 hover:bg-white",
                    ].join(" ")}
                  >
                    <span
                      className={[
                        "w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5",
                        target === "pastor_only"
                          ? "border-orange-500"
                          : "border-slate-300",
                      ].join(" ")}
                    >
                      {target === "pastor_only" && (
                        <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <Shield className="w-4 h-4 text-orange-500 shrink-0" />
                        <span>🙏 담임목사님께만</span>
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        담임목사님께만 비공개로 전달됩니다.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={target === "pastor_and_leader"}
                    onClick={() => setTarget("pastor_and_leader")}
                    className={[
                      "w-full text-left rounded-2xl border p-3.5 transition-all cursor-pointer flex items-start gap-3",
                      target === "pastor_and_leader"
                        ? "bg-white border-orange-500 ring-2 ring-orange-400/20 shadow-2xs"
                        : "bg-white/80 border-orange-200/70 hover:bg-white",
                    ].join(" ")}
                  >
                    <span
                      className={[
                        "w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5",
                        target === "pastor_and_leader"
                          ? "border-orange-500"
                          : "border-slate-300",
                      ].join(" ")}
                    >
                      {target === "pastor_and_leader" && (
                        <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-orange-500 shrink-0" />
                        <span>🤝 목사님 + {groupLabel} 리더</span>
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        담임목사님과 소속 {groupLabel} 리더에게 함께 전달됩니다.
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="prayer-content"
                    className="text-xs font-bold text-slate-700"
                  >
                    기도 제목
                  </label>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {content.length} / 2000
                  </span>
                </div>
                <textarea
                  id="prayer-content"
                  rows={5}
                  maxLength={2000}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="함께 기도해 주셨으면 하는 내용을 편안하게 적어 주세요."
                  required
                  className="w-full rounded-xl border border-orange-200/80 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-400/20 resize-none"
                />
              </div>

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200/80 px-3.5 py-2.5 text-xs text-rose-800">
                  {error}
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                tone="apricot"
                size="primary"
                fullWidth
                disabled={submitting || !content.trim()}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>기도요청 보내는 중…</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>기도요청 보내기</span>
                  </>
                )}
              </Button>
            </form>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  내가 최근 보낸 기도요청
                </h3>
                <p className="text-xs text-slate-500">
                  이 스마트폰에만 보관되는 개인 기록입니다
                </p>
              </div>
              {history.length > 0 && (
                <Button
                  variant="ghost"
                  size="compact"
                  onClick={handleClearHistory}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>비우기</span>
                </Button>
              )}
            </div>

            {history.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">
                아직 보낸 기도요청 기록이 없습니다.
              </p>
            ) : (
              <ul className="space-y-2">
                {history.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-xl bg-[#FFFDF7] border border-amber-100 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        tone={
                          item.target === "pastor_only" ? "cream" : "apricot"
                        }
                      >
                        {item.target === "pastor_only"
                          ? "담임목사님께만"
                          : `목사님 + ${groupLabel} 리더`}
                      </Badge>
                      <span className="text-xs text-slate-400 tabular-nums">
                        {formatDateTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {item.content}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
