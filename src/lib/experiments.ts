import fs from "node:fs";
import path from "node:path";
import { parseDocument } from "yaml";

const STATUSES = ["planned", "running", "done"] as const;
const VERDICTS = ["keep", "sometimes", "drop"] as const;
const METRICS = ["usage", "lines", "minutes", "retries"] as const;

const SECTIONS = {
  "좋았던 점": "good",
  "불편했던 점": "bad",
  "설치와 사용법": "guide",
  메모: "memo",
} as const;

/** 도구가 없는 실험도 있어서 빼도 되는 제목이다. */
const OPTIONAL_SECTION = "설치와 사용법";

export type Status = (typeof STATUSES)[number];
export type Verdict = (typeof VERDICTS)[number];
/** 잰 순서대로 적은 값. 못 잰 회차는 null이고, 기록이 없으면 빈 목록이다. */
export type Runs = (number | null)[];
export type Metrics = Record<(typeof METRICS)[number], Runs>;

/** 값이 없는 칸은 null이다. 화면에서는 "기록 없음"으로 보여 준다. */
export type Experiment = {
  slug: string;
  number: number;
  title: string;
  intro: string | null;
  question: string;
  category: string;
  status: Status;
  verdict: Verdict | null;
  summary: string | null;
  date: string | null;
  model: string | null;
  runs: number;
  sample: boolean;
  source: string | null;
  usageUnit: string | null;
  before: Metrics;
  after: Metrics;
  good: string | null;
  bad: string | null;
  guide: string | null;
  memo: string | null;
};

/** 어느 파일의 무엇이 틀렸는지 한 줄에 하나씩 담는다. */
export class ExperimentFormatError extends Error {
  constructor(readonly problems: string[]) {
    super(`실험 기록의 형식이 틀렸습니다.\n${problems.join("\n")}`);
    this.name = "ExperimentFormatError";
  }
}

type Fields = Record<string, unknown>;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function isWebUrl(value: string): boolean {
  return /^https?:\/\//.test(value) && URL.canParse(value);
}

/** 본문을 "## 제목"마다 나눈다. 코드 블록 안의 ##은 제목으로 보지 않는다. */
function readSections(body: string, report: (problem: string) => void) {
  const found = new Map<string, string[]>();
  let current: string[] | null = null;
  let inCode = false;

  for (const line of body.split("\n")) {
    if (/^\s*```/.test(line)) inCode = !inCode;
    const heading = inCode ? null : line.match(/^##\s+(.+?)\s*$/);
    if (heading) {
      const name = heading[1];
      if (!Object.hasOwn(SECTIONS, name)) {
        report(`본문: "## ${name}"은 쓸 수 없는 제목입니다`);
      } else if (found.has(name)) {
        report(`본문: "## ${name}" 제목이 두 번 나옵니다`);
      }
      current = [];
      found.set(name, current);
    } else if (current) {
      current.push(line);
    } else if (line.trim() !== "") {
      report(`본문: 첫 제목 앞에 글이 있습니다 ("${line.trim()}")`);
    }
  }

  const sections: Record<
    (typeof SECTIONS)[keyof typeof SECTIONS],
    string | null
  > = {
    good: null,
    bad: null,
    guide: null,
    memo: null,
  };
  for (const [name, key] of Object.entries(SECTIONS)) {
    const lines = found.get(name);
    if (!lines && name !== OPTIONAL_SECTION)
      report(`본문: "## ${name}" 제목이 없습니다`);
    sections[key] = lines?.join("\n").trim() || null;
  }
  return sections;
}

/** 마크다운 파일 하나를 읽어 카드 하나로 바꾼다. */
export function parseExperiment(fileName: string, text: string): Experiment {
  const problems: string[] = [];
  const report = (problem: string) => {
    problems.push(`- ${fileName}: ${problem}`);
  };

  const name = fileName.match(/^(\d+)-[a-z0-9-]+\.md$/);
  if (!name) {
    report('파일 이름은 "01-superpowers.md"처럼 써야 합니다');
  }

  const parts = text
    .replace(/\r\n/g, "\n")
    .match(/^---\n([\s\S]*?)\n---[ \t]*(?:\n([\s\S]*))?$/);
  if (!parts) {
    report('맨 위에 "---"로 감싼 정보가 없습니다');
    throw new ExperimentFormatError(problems);
  }

  const document = parseDocument(parts[1]);
  if (document.errors.length > 0) {
    for (const error of document.errors) {
      // 첫 줄의 "---" 때문에 파일에서는 한 줄 아래에 있다.
      const line = (error.linePos?.[0].line ?? 0) + 1;
      report(`${line}번째 줄을 읽을 수 없습니다 (${error.code})`);
    }
    throw new ExperimentFormatError(problems);
  }
  const fields: unknown = document.toJS();
  if (!isFields(fields)) {
    report('"---" 사이에는 "이름: 값"을 써야 합니다');
    throw new ExperimentFormatError(problems);
  }

  /** 값을 꺼내 검사한다. 틀리면 문제를 적고 fallback으로 계속해서 한 번에 모두 알려 준다. */
  function read<T>(
    source: Fields,
    key: string,
    label: string,
    expected: string,
    isValid: (value: unknown) => boolean,
    fallback: T,
  ): T {
    if (!Object.hasOwn(source, key)) {
      report(`${label} 항목이 없습니다`);
      return fallback;
    }
    const value = source[key];
    if (isValid(value)) return value as T;
    report(
      `${label}: ${expected} 써야 합니다 (지금 값: ${JSON.stringify(value)})`,
    );
    return fallback;
  }

  const isText = (value: unknown) =>
    typeof value === "string" && value.trim() !== "";
  const isCount = (value: unknown) =>
    Number.isInteger(value) && Number(value) >= 0;
  const orNull = (check: (value: unknown) => boolean) => (value: unknown) =>
    value === null || check(value);

  const requiredText = (key: string) =>
    read<string>(fields, key, key, "글자를", isText, "");
  const optionalText = (key: string) =>
    read<string | null>(
      fields,
      key,
      key,
      "글자나 null을",
      orNull(isText),
      null,
    );

  const isMeasured = orNull(
    (value) => Number.isFinite(value) && Number(value) >= 0,
  );
  // runs가 틀렸으면 null로 두고 개수는 비교하지 않는다.
  const runs = read<number | null>(
    fields,
    "runs",
    "runs",
    "0 이상의 정수를",
    isCount,
    null,
  );

  function readMetrics(group: "before" | "after"): Metrics {
    const metrics: Metrics = {
      usage: [],
      lines: [],
      minutes: [],
      retries: [],
    };
    const values = read<Fields | null>(
      fields as Fields,
      group,
      group,
      "{ usage, lines, minutes, retries }를",
      isFields,
      null,
    );
    if (!values) return metrics;
    for (const key of METRICS) {
      const label = `${group}.${key}`;
      const measured = read<Runs | null>(
        values,
        key,
        label,
        "[12, 9, null]처럼 0 이상의 숫자 목록이나 null을",
        orNull((value) => Array.isArray(value) && value.every(isMeasured)),
        null,
      );
      if (!measured) continue;
      if (runs !== null && measured.length !== runs) {
        report(
          `${label}: 값이 ${measured.length}개인데 runs는 ${runs}입니다. 못 잰 회차는 null로 적습니다`,
        );
      }
      metrics[key] = measured;
    }
    return metrics;
  }

  const experiment: Experiment = {
    slug: fileName.replace(/\.md$/, ""),
    number: read<number>(
      fields,
      "number",
      "number",
      "0 이상의 정수를",
      isCount,
      -1,
    ),
    title: requiredText("title"),
    intro: optionalText("intro"),
    question: requiredText("question"),
    category: requiredText("category"),
    status: read<Status>(
      fields,
      "status",
      "status",
      `${STATUSES.join(", ")} 중 하나를`,
      (value) => STATUSES.includes(value as Status),
      "planned",
    ),
    verdict: read<Verdict | null>(
      fields,
      "verdict",
      "verdict",
      `${VERDICTS.join(", ")}, null 중 하나를`,
      orNull((value) => VERDICTS.includes(value as Verdict)),
      null,
    ),
    summary: optionalText("summary"),
    date: read<string | null>(
      fields,
      "date",
      "date",
      '"2026-01-31" 같은 실제 날짜나 null을',
      orNull((value) => typeof value === "string" && isRealDate(value)),
      null,
    ),
    model: optionalText("model"),
    runs: runs ?? 0,
    sample: read<boolean>(
      fields,
      "sample",
      "sample",
      "true나 false를",
      (value) => typeof value === "boolean",
      false,
    ),
    source: read<string | null>(
      fields,
      "source",
      "source",
      "http로 시작하는 주소나 null을",
      orNull((value) => typeof value === "string" && isWebUrl(value)),
      null,
    ),
    usageUnit: optionalText("usage_unit"),
    before: readMetrics("before"),
    after: readMetrics("after"),
    ...readSections(parts[2] ?? "", report),
  };

  if (name && experiment.number >= 0 && Number(name[1]) !== experiment.number) {
    report(
      `number(${experiment.number})가 파일 이름의 번호(${name[1]})와 다릅니다`,
    );
  }
  if (
    experiment.number === 0 &&
    METRICS.some((key) => experiment.after[key].length > 0)
  ) {
    report("number가 0인 기준 카드는 after를 모두 null로 둬야 합니다");
  }

  if (problems.length > 0) throw new ExperimentFormatError(problems);
  return experiment;
}

const EXPERIMENTS_DIR = path.join(process.cwd(), "content", "experiments");

/** 폴더의 모든 실험 기록을 번호 순서로 읽는다. 문제가 있으면 모아서 한 번에 알려 준다. */
export function loadExperiments(directory = EXPERIMENTS_DIR): Experiment[] {
  const problems: string[] = [];
  const experiments: Experiment[] = [];
  const fileByNumber = new Map<number, string>();

  const fileNames = fs
    .readdirSync(directory)
    .filter((fileName) => fileName.endsWith(".md"))
    .sort();

  for (const fileName of fileNames) {
    try {
      const text = fs.readFileSync(path.join(directory, fileName), "utf8");
      const experiment = parseExperiment(fileName, text);
      const sameNumber = fileByNumber.get(experiment.number);
      if (sameNumber) {
        problems.push(
          `- ${fileName}: number ${experiment.number}을 ${sameNumber}에서 이미 쓰고 있습니다`,
        );
      }
      fileByNumber.set(experiment.number, fileName);
      experiments.push(experiment);
    } catch (error) {
      if (!(error instanceof ExperimentFormatError)) throw error;
      problems.push(...error.problems);
    }
  }

  if (problems.length > 0) throw new ExperimentFormatError(problems);
  return experiments.sort((a, b) => a.number - b.number);
}
