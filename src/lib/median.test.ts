import { expect, test } from "vitest";
import { median } from "./median";

test.each([
  ["홀수 개는 가운데 값", [40, 6, 18], 18],
  ["짝수 개는 가운데 두 값의 평균", [10, 40, 20, 30], 25],
  ["글자가 아니라 숫자 크기로 줄 세운다", [100, 9, 20], 20],
  ["못 잰 회차는 0으로 치지 않고 뺀다", [6, null, 18], 12],
  ["진짜 0은 값으로 센다", [0, 0, 5], 0],
  ["잰 값이 없으면 null", [null, null], null],
  ["빈 목록도 null", [], null],
])("%s", (_name, runs, expected) => {
  expect(median(runs)).toBe(expected);
});

test("원래 순서를 바꾸지 않는다", () => {
  const runs = [40, 6, 18];
  median(runs);
  expect(runs).toEqual([40, 6, 18]);
});
