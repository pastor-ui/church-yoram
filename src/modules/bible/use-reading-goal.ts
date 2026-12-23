"use client";

import { useCallback, useEffect, useState } from "react";
import { READING_GOALS, type ReadingGoal } from "./reading-plan";

const STORAGE_KEY = "yoram-bible-goal";

function isReadingGoal(value: unknown): value is ReadingGoal {
  return typeof value === "string" && value in READING_GOALS;
}

/**
 * 올해 작정한 범위. 읽은 장은 서버에 장마다 저장되므로,
 * 이 폰에는 "어디까지 읽기로 했는지"만 기억합니다. (연도가 바뀌면 다시 고름)
 */
export function useReadingGoal(year: number) {
  const [goal, setGoalState] = useState<ReadingGoal | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let savedGoal: ReadingGoal | null = null;
    try {
      const [savedYear, saved] = (
        window.localStorage.getItem(STORAGE_KEY) ?? ""
      ).split(":");
      if (savedYear === String(year) && isReadingGoal(saved)) savedGoal = saved;
    } catch {
      // 저장소를 못 쓰면 매번 고르게 둡니다
    }
    setGoalState(savedGoal);
    setLoaded(true);
  }, [year]);

  const setGoal = useCallback(
    (next: ReadingGoal) => {
      setGoalState(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, `${year}:${next}`);
      } catch {
        // ignore
      }
    },
    [year]
  );

  return { goal, setGoal, loaded };
}
