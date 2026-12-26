import Link from "next/link";
import { Field } from "@/components/field";
import { SampleBadge } from "@/components/sample-badge";
import { type Experiment, loadExperiments } from "@/lib/experiments";
import { VERDICT_LABELS } from "@/lib/labels";

function ExperimentCard({ experiment }: { experiment: Experiment }) {
  const { slug, number, title, category, intro } = experiment;
  const { question, summary, verdict, sample } = experiment;
  return (
    <li className="relative rounded-lg border border-gray-300 p-5 hover:border-gray-600">
      <div className="flex items-center justify-between text-sm text-gray-600">
        <span>
          실험 {number} · {category}
        </span>
        {sample && <SampleBadge />}
      </div>
      <h2 className="mt-1 text-xl font-bold">
        {/* after:inset-0 덕분에 카드 어디를 눌러도 열린다. */}
        <Link
          href={`/experiments/${slug}`}
          className="after:absolute after:inset-0"
        >
          {title}
        </Link>
      </h2>
      <dl className="mt-4 space-y-3">
        <Field label="한 줄 소개" value={intro} />
        <Field label="확인할 것" value={question} />
        <Field label="한 줄 결론" value={summary} />
        <Field label="판정" value={verdict && VERDICT_LABELS[verdict]} />
      </dl>
    </li>
  );
}

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl break-keep px-4 py-10">
      <h1 className="text-3xl font-bold">Labo</h1>
      <p className="mt-2 text-gray-600">
        클로드 코드 도구를 직접 써보고 결과를 기록하는 곳
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {loadExperiments().map((experiment) => (
          <ExperimentCard key={experiment.slug} experiment={experiment} />
        ))}
      </ul>
    </main>
  );
}
