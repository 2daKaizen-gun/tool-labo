import { NO_RECORD } from "@/lib/labels";

/** 이름과 값 한 쌍. 값이 없으면 "기록 없음"으로 보여 준다. */
export function Field({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div>
      <dt className="text-sm text-gray-600">{label}</dt>
      <dd className={value === null ? "text-gray-500" : undefined}>
        {value ?? NO_RECORD}
      </dd>
    </div>
  );
}
