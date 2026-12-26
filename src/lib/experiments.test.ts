import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { loadExperiments, parseExperiment } from "./experiments";

const FULL = `---
number: 1
title: 예시 도구 A
intro: 계획을 먼저 세우게 하는 도구
question: 다시 고치는 횟수가 줄까?
category: 플러그인
status: done        # 주석은 무시한다
verdict: keep
summary: 두 번 덜 고쳤다
date: 2026-01-31
model: 예시 모델
runs: 3
sample: true
source: https://example.com/a
usage_unit: "%"
before: { usage: [12.5, 11, 14], lines: [200, 190, 260], minutes: [30, 28, 41], retries: [4, 3, 4] }
after: { usage: [10, 9, 12], lines: [150, null, 170], minutes: [25, 24, 39], retries: [0, 0, 1] }
---

## 좋았던 점

- 계획이 **분명했다**

## 불편했던 점

질문이 많았다

## 설치와 사용법

설치 명령을 넣는다

## 메모

다시 해 볼 것
`;

const EMPTY = `---
number: 2
title: 예시 도구 B
intro: null
question: 코드가 줄까?
category: 플러그인
status: planned
verdict: null
summary: null
date: null
model: null
runs: 0
sample: true
source: null
usage_unit: null
before: { usage: null, lines: null, minutes: null, retries: null }
after: { usage: null, lines: null, minutes: null, retries: null }
---

## 좋았던 점

## 불편했던 점

## 메모
`;

/** FULL에서 한 곳만 바꾼다. 바꿀 곳을 못 찾으면 테스트가 잘못된 것이므로 멈춘다. */
function change(from: string, to: string): string {
  if (!FULL.includes(from)) throw new Error(`"${from}"이 없습니다`);
  return FULL.replace(from, to);
}

describe("올바른 기록 읽기", () => {
  test("다 채운 기록의 모든 값을 그대로 읽는다", () => {
    expect(parseExperiment("01-tool-a.md", FULL)).toEqual({
      slug: "01-tool-a",
      number: 1,
      title: "예시 도구 A",
      intro: "계획을 먼저 세우게 하는 도구",
      question: "다시 고치는 횟수가 줄까?",
      category: "플러그인",
      status: "done",
      verdict: "keep",
      summary: "두 번 덜 고쳤다",
      date: "2026-01-31",
      model: "예시 모델",
      runs: 3,
      sample: true,
      source: "https://example.com/a",
      usageUnit: "%",
      before: {
        usage: [12.5, 11, 14],
        lines: [200, 190, 260],
        minutes: [30, 28, 41],
        retries: [4, 3, 4],
      },
      after: {
        usage: [10, 9, 12],
        lines: [150, null, 170],
        minutes: [25, 24, 39],
        retries: [0, 0, 1],
      },
      good: "- 계획이 **분명했다**",
      bad: "질문이 많았다",
      guide: "설치 명령을 넣는다",
      memo: "다시 해 볼 것",
    });
  });

  test("빈 값은 지어내지 않고 비워 둔다", () => {
    const experiment = parseExperiment("02-tool-b.md", EMPTY);
    const nothing = { usage: [], lines: [], minutes: [], retries: [] };
    expect(experiment).toMatchObject({
      intro: null,
      verdict: null,
      summary: null,
      date: null,
      model: null,
      source: null,
      usageUnit: null,
      before: nothing,
      after: nothing,
      good: null,
      bad: null,
      guide: null,
      memo: null,
    });
  });

  test("윈도우 줄바꿈으로 저장한 파일도 똑같이 읽는다", () => {
    expect(
      parseExperiment("01-tool-a.md", FULL.replaceAll("\n", "\r\n")),
    ).toEqual(parseExperiment("01-tool-a.md", FULL));
  });

  test("설치와 사용법 제목은 없어도 된다", () => {
    const text = change("## 설치와 사용법\n\n설치 명령을 넣는다\n\n", "");
    expect(parseExperiment("01-tool-a.md", text).guide).toBeNull();
  });

  test("코드 블록 안의 ##은 제목으로 보지 않는다", () => {
    const code = "```\n## 제목 아님\n```";
    const text = change("다시 해 볼 것", code);
    expect(parseExperiment("01-tool-a.md", text).memo).toBe(code);
  });
});

describe("틀린 기록 알려 주기", () => {
  test.each([
    ["없는 상태", "status: done", "status: finished", "status: planned"],
    ["없는 판정", "verdict: keep", "verdict: good", "verdict: keep"],
    ["빈 제목", "title: 예시 도구 A", 'title: ""', "title: 글자를"],
    ["글자로 쓴 숫자", "[200,", '["200",', "before.lines: [12, 9, null]처럼"],
    ["목록이 아닌 숫자", "[25, 24, 39]", "25", "after.minutes: [12"],
    ["모자란 값", "[25, 24, 39]", "[25, 24]", "값이 2개인데 runs는 3"],
    ["남는 값", "[4, 3, 4]", "[4, 3, 4, 2]", "값이 4개인데 runs는 3"],
    ["음수", "[25,", "[-1,", "after.minutes: [12"],
    ["소수인 횟수", "runs: 3", "runs: 1.5", "runs: 0 이상의 정수"],
    ["글자로 쓴 참", "sample: true", "sample: yes", "sample: true나"],
    ["없는 날짜", "2026-01-31", "2026-02-30", "date: "],
    ["주소가 아닌 원문", "https://example.com/a", "example", "source: http"],
    ["빠진 소개", "intro: 계획을 먼저 세우게 하는 도구\n", "", "intro 항목이"],
    ["빠진 항목", "model: 예시 모델\n", "", "model 항목이 없습니다"],
    [
      "빠진 측정값",
      ", retries: [4, 3, 4]",
      "",
      "before.retries 항목이 없습니다",
    ],
    ["모르는 제목", "## 메모", "## 매모", '"## 매모"은 쓸 수 없는'],
    ["빠진 제목", "## 메모", "", '"## 메모" 제목이 없습니다'],
    ["두 번 쓴 제목", "## 메모", "## 메모\n\n## 메모", "두 번 나옵니다"],
    ["제목 앞의 글", "## 좋았던 점", "안녕\n\n## 좋았던 점", "첫 제목 앞에"],
    ["읽을 수 없는 줄", "runs: 3", 'runs: "3', "번째 줄을 읽을 수 없습니다"],
    ["정보 없음", "---\nnumber", "number", '맨 위에 "---"로'],
  ])("%s", (_name, from, to, message) => {
    const run = () => parseExperiment("01-tool-a.md", change(from, to));
    expect(run).toThrow(`- 01-tool-a.md: `);
    expect(run).toThrow(message);
  });

  test("파일 이름과 번호가 맞는지 본다", () => {
    expect(() => parseExperiment("tool-a.md", FULL)).toThrow("파일 이름은");
    expect(() => parseExperiment("02-tool-a.md", FULL)).toThrow(
      "파일 이름의 번호(02)와 다릅니다",
    );
  });

  test("기준 카드(0번)에 after 값이 있으면 알려 준다", () => {
    const text = change("number: 1", "number: 0");
    expect(() => parseExperiment("00-none.md", text)).toThrow(
      "after를 모두 null로",
    );
  });
});

describe("폴더 전체 읽기", () => {
  let directory: string;
  const save = (fileName: string, text: string) =>
    fs.writeFileSync(path.join(directory, fileName), text);

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), "labo-"));
  });
  afterEach(() => {
    fs.rmSync(directory, { recursive: true });
  });

  test("번호 순서로 읽고 마크다운이 아닌 파일은 건너뛴다", () => {
    save("10-tool-c.md", EMPTY.replace("number: 2", "number: 10"));
    save("2-tool-b.md", EMPTY);
    save("01-tool-a.md", FULL);
    save("note.txt", "메모");
    expect(loadExperiments(directory).map((item) => item.number)).toEqual([
      1, 2, 10,
    ]);
  });

  test("여러 파일의 문제를 한 번에 모두 알려 준다", () => {
    save("01-tool-a.md", FULL.replace("runs: 3", "runs: -3"));
    save("02-tool-b.md", EMPTY.replace("planned", "later"));
    expect(() => loadExperiments(directory)).toThrow(
      /01-tool-a\.md: runs[\s\S]*02-tool-b\.md: status/,
    );
  });

  test("같은 번호를 두 파일에서 쓰면 알려 준다", () => {
    save("02-tool-b.md", EMPTY);
    save("02-tool-c.md", EMPTY);
    expect(() => loadExperiments(directory)).toThrow(
      "02-tool-c.md: number 2을 02-tool-b.md에서 이미",
    );
  });
});
