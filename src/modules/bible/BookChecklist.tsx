"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button, Card } from "@/design-system";
import {
  BIBLE_BOOKS,
  buildBibleReadingUrl,
  getBookChapterKeys,
  type BibleTestament,
} from "./bible-books";

export interface BookChecklistProps {
  testament: BibleTestament;
  checkedKeys: ReadonlySet<string>;
  onToggle: (keys: string[], checked: boolean) => void;
  readingUrlTemplate: string;
  audioUrl: string;
}

const LINK_CLASS =
  "min-h-11 rounded-[14px] bg-ground px-4 text-sm font-bold inline-flex items-center active:scale-[0.97] transition-transform";

/** 책별 · 장별 체크 (읽기표와 상관없이 읽은 장을 직접 표시) */
export function BookChecklist({
  testament,
  checkedKeys,
  onToggle,
  readingUrlTemplate,
  audioUrl,
}: BookChecklistProps) {
  const [openBook, setOpenBook] = useState("");

  return (
    <Card noPadding className="overflow-hidden divide-y divide-line">
      {BIBLE_BOOKS.filter((b) => b.testament === testament).map((book) => {
        const keys = getBookChapterKeys(book);
        const doneCount = keys.filter((k) => checkedKeys.has(k)).length;
        const allDone = doneCount === book.chapters;
        const isOpen = openBook === book.code;
        const Chevron = isOpen ? ChevronUp : ChevronDown;

        return (
          <div key={book.code}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenBook(isOpen ? "" : book.code)}
              className="w-full min-h-14 px-[18px] py-2 flex items-center gap-2.5 text-left active:bg-ground"
            >
              <span className="flex-1 min-w-0 text-lg font-bold">
                {book.name}
              </span>
              <span
                className={`text-sm font-semibold rounded-full px-2.5 py-1 ${allDone ? "bg-sun text-ink" : "text-sub"}`}
              >
                {doneCount}/{book.chapters}장
              </span>
              <Chevron className="w-5 h-5 text-sub shrink-0" />
            </button>

            {isOpen && (
              <div className="px-3.5 pb-4 space-y-3">
                <div className="flex flex-wrap gap-2">
                  <a
                    href={buildBibleReadingUrl(
                      readingUrlTemplate,
                      book.bskoreaCode,
                      1
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${book.name} 성경읽기`}
                    className={LINK_CLASS}
                  >
                    읽기
                  </a>
                  <a
                    href={audioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="성경듣기"
                    className={LINK_CLASS}
                  >
                    듣기
                  </a>
                  <Button
                    variant={allDone ? "secondary" : "primary"}
                    size="secondary"
                    className="ml-auto"
                    onClick={() => onToggle(keys, !allDone)}
                  >
                    {allDone ? "전체 해제" : "이 책 모두 읽음"}
                  </Button>
                </div>

                <div className="grid grid-cols-6 gap-1.5">
                  {keys.map((key, i) => {
                    const checked = checkedKeys.has(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={checked}
                        aria-label={`${book.name} ${i + 1}장`}
                        onClick={() => onToggle([key], !checked)}
                        className={`min-h-12 rounded-[14px] text-base font-bold active:scale-95 transition-transform ${
                          checked ? "bg-sun text-ink" : "bg-ground"
                        }`}
                      >
                        {i + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </Card>
  );
}
