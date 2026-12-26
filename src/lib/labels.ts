import type { Verdict } from "./experiments";

export const NO_RECORD = "기록 없음";

export const VERDICT_LABELS: Record<Verdict, string> = {
  keep: "계속 씀",
  sometimes: "가끔 씀",
  drop: "버림",
};
