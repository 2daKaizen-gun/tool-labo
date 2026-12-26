import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import Markdown from "react-markdown";
import { Field } from "@/components/field";
import { SampleBadge } from "@/components/sample-badge";
import {
  type Experiment,
  loadExperiments,
  type Metrics,
  type Runs,
} from "@/lib/experiments";
import { NO_RECORD, VERDICT_LABELS } from "@/lib/labels";
import { median } from "@/lib/median";

type Props = PageProps<"/experiments/[slug]">;

export function generateStaticParams() {
  return loadExperiments().map(({ slug }) => ({ slug }));
}

async function findExperiment(params: Props["params"]): Promise<Experiment> {
  const { slug } = await params;
  return loadExperiments().find((item) => item.slug === slug) ?? notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title, question } = await findExperiment(params);
  return { title: `${title} | Labo`, description: question };
}

function show(value: number | null): string {
  return value?.toLocaleString("ko-KR") ?? NO_RECORD;
}

/** 중간값을 크게, 잰 값 전부를 그 아래에 작게 보여 준다. */
function MeasuredCell({ runs }: { runs: Runs }) {
  const middle = median(runs);
  return (
    <td
      className={`py-2 pl-3 text-right align-top ${middle === null ? "text-gray-500" : ""}`}
    >
      {show(middle)}
      {middle !== null && runs.length > 1 && (
        <div className="text-sm text-gray-600">{runs.map(show).join(", ")}</div>
      )}
    </td>
  );
}

function MetricsTable({ experiment }: { experiment: Experiment }) {
  const { number, before, after, usageUnit } = experiment;
  const rows: [keyof Metrics, string][] = [
    ["usage", usageUnit ? `사용량 (${usageUnit})` : "사용량"],
    ["lines", "바뀐 줄 수 (줄)"],
    ["minutes", "걸린 시간 (분)"],
    ["retries", "다시 부탁한 횟수 (번)"],
  ];
  const columns: [string, Metrics][] =
    number === 0
      ? [["기준값", before]]
      : [
          ["도구 없이", before],
          ["도구 켜고", after],
        ];

  return (
    <table className="w-full text-left">
      <thead>
        <tr className="border-b border-gray-400 text-sm text-gray-600">
          <th scope="col" className="py-2 pr-3 font-normal">
            잰 것
          </th>
          {columns.map(([label]) => (
            <th key={label} scope="col" className="py-2 pl-3 text-right">
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([key, label]) => (
          <tr key={key} className="border-b border-gray-200">
            <th scope="row" className="py-2 pr-3 align-top font-normal">
              {label}
            </th>
            {columns.map(([column, metrics]) => (
              <MeasuredCell key={column} runs={metrics[key]} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Notes({ text }: { text: string | null }) {
  if (text === null) return <p className="text-gray-500">{NO_RECORD}</p>;
  return (
    <div className="space-y-3 [&_a]:underline [&_h3]:font-bold [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:overflow-x-auto [&_pre]:bg-gray-100 [&_pre]:p-3 [&_ul]:list-disc [&_ul]:pl-5">
      <Markdown>{text}</Markdown>
    </div>
  );
}

export default async function ExperimentPage({ params }: Props) {
  const experiment = await findExperiment(params);
  const { number, title, category, intro, question } = experiment;
  const { summary, verdict, sample, source } = experiment;

  return (
    <main className="mx-auto max-w-3xl break-keep px-4 py-10 wrap-anywhere">
      <Link href="/" className="text-gray-600 underline">
        목록으로
      </Link>
      <div className="mt-8 flex items-center gap-2 text-sm text-gray-600">
        <span>
          실험 {number} · {category}
        </span>
        {sample && <SampleBadge />}
      </div>
      <h1 className="mt-1 text-3xl font-bold">{title}</h1>
      <dl className="mt-6 space-y-3">
        <Field label="한 줄 소개" value={intro} />
        <Field label="확인할 것" value={question} />
        <Field label="한 줄 결론" value={summary} />
        <Field label="판정" value={verdict && VERDICT_LABELS[verdict]} />
      </dl>

      <Section title={number === 0 ? "기준값" : "전후 비교"}>
        {experiment.runs > 1 && (
          <p className="mb-2 text-sm text-gray-600">
            큰 숫자는 중간값이고, 아래는 잰 순서대로 적은 값이다.
          </p>
        )}
        <MetricsTable experiment={experiment} />
      </Section>
      <Section title="좋았던 점">
        <Notes text={experiment.good} />
      </Section>
      <Section title="불편했던 점">
        <Notes text={experiment.bad} />
      </Section>
      {number !== 0 && (
        <Section title="설치와 사용법">
          <Notes text={experiment.guide} />
        </Section>
      )}
      <Section title="메모">
        <Notes text={experiment.memo} />
      </Section>
      <Section title="조건">
        <dl className="space-y-3">
          <Field label="날짜" value={experiment.date} />
          <Field label="클로드 모델" value={experiment.model} />
          <Field label="해 본 횟수" value={`${experiment.runs}번`} />
        </dl>
      </Section>
      <Section title="원문">
        {source ? (
          <a href={source} className="underline">
            {source}
          </a>
        ) : (
          <p className="text-gray-500">{NO_RECORD}</p>
        )}
      </Section>
    </main>
  );
}
