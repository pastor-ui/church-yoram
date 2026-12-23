"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronRight, Loader2, RotateCcw } from "lucide-react";
import { BottomSheet, Button } from "@/design-system";
import { demo } from "@/lib/demo";
import { saveVerseCard } from "@/lib/verse-idb";
import {
  loadSampleCard,
  SAMPLE_CARDS,
  sampleThumbnail,
} from "@/modules/verse-card/sample-cards";

/** 체험용 요람 맨 위에 붙는 띠와 안내 창 */
export function DemoBar() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!demo) return null;
  const kit = demo;
  const facts = [
    "이름, 사진, 주보, 계좌는 모두 지어낸 것입니다.",
    "누르고 적은 내용은 이 휴대폰에만 남습니다. 다른 사람에게 보이지 않습니다.",
    `처음에는 교인 인증을 마친 ${kit.signIn.name} 권사님의 화면으로 열립니다.`,
  ];

  /** 끝나면 홈을 새로 열어 모든 화면에 반영합니다. */
  const runThenGoHome = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await work();
      window.location.replace("/");
    } catch {
      setBusy(false);
      setError("바꾸지 못했습니다. 크롬이나 사파리로 열어 다시 해 주세요.");
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full max-w-[480px] mx-auto min-h-11 bg-cream text-ink px-4 py-1.5 flex items-center gap-2 text-left text-sm font-semibold active:brightness-95"
      >
        <span className="flex-1 leading-snug">
          체험용 요람 · 지어낸 자료
        </span>
        <span className="inline-flex items-center whitespace-nowrap">
          안내
          <ChevronRight className="w-4 h-4" />
        </span>
      </button>

      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="체험용 요람입니다"
      >
        <div className="space-y-6">
          <ul className="list-disc pl-5 space-y-1.5 text-base leading-relaxed">
            {facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>

          <section>
            <h3 className="text-base font-bold">말씀카드 바꿔 보기</h3>
            <p className="text-sm text-sub">
              담은 카드의 색을 따라 요람 전체의 색이 바뀝니다.
            </p>
            <div className="mt-2.5 grid grid-cols-4 items-start gap-2">
              {SAMPLE_CARDS.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runThenGoHome(async () =>
                      saveVerseCard({
                        imageBlob: await loadSampleCard(card),
                        source: "sample",
                      })
                    )
                  }
                  className="text-center text-xs font-semibold active:scale-[0.97] transition-transform disabled:opacity-50"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={sampleThumbnail(card)}
                    alt=""
                    className="w-full aspect-[3/4] rounded-[14px] object-cover object-[50%_36%]"
                  />
                  <span className="mt-1 block">{card.reference}</span>
                </button>
              ))}
            </div>
          </section>

          {error && (
            <p role="alert" className="text-sm font-semibold text-danger">
              {error}
            </p>
          )}

          <div className="space-y-2.5">
            <Link
              href="/group-care"
              onClick={() => setOpen(false)}
              className="min-h-13 rounded-2xl bg-primary text-white px-4 text-base font-bold flex items-center justify-center active:scale-[0.97] transition-transform"
            >
              목장 리더 화면 보기
            </Link>
            <Button
              variant="secondary"
              fullWidth
              disabled={busy}
              onClick={() => void runThenGoHome(kit.reset)}
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RotateCcw className="w-4 h-4" />
              )}
              처음 상태로 되돌리기
            </Button>
          </div>
        </div>
      </BottomSheet>
    </>
  );
}
