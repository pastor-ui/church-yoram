import React from "react";
import { Check } from "lucide-react";
import { READING_GOALS, type ReadingGoal } from "./reading-plan";

const GOAL_KEYS: ReadingGoal[] = ["ALL", "OT", "NT"];

export interface GoalOptionsProps {
  selected: ReadingGoal | null;
  onSelect: (goal: ReadingGoal) => void;
}

/** 올해 읽을 범위 고르기 (처음 열 때, 작정을 바꿀 때) */
export function GoalOptions({ selected, onSelect }: GoalOptionsProps) {
  return (
    <div className="space-y-2.5">
      {GOAL_KEYS.map((key) => {
        const goal = READING_GOALS[key];
        const active = selected === key;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(key)}
            className={[
              "w-full min-h-20 rounded-[18px] px-[18px] py-3 flex items-center gap-3 text-left active:scale-[0.97] transition-transform",
              active ? "bg-sun text-ink" : "bg-ground text-deep",
            ].join(" ")}
          >
            <span className="flex-1 min-w-0">
              <span className="block text-xl font-bold">{goal.label}</span>
              <span className="block text-sm">
                {goal.totalChapters.toLocaleString()}장 · {goal.pace}
              </span>
            </span>
            {active && <Check className="w-6 h-6 shrink-0" strokeWidth={3} />}
          </button>
        );
      })}
      <p className="pt-1 text-sm text-sub leading-relaxed">
        신약만 고르면 토요일과 주일은 쉬거나 밀린 말씀을 읽습니다. 읽을 범위는
        언제든지 바꿀 수 있고, 이미 읽은 기록은 그대로 남습니다.
      </p>
    </div>
  );
}
