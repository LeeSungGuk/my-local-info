import { isMeaningfulFactValue } from "@/lib/detail-facts";
import { fillMessage } from "@/lib/i18n-messages";

export interface DetailFactSource {
  label: string;
  url: string;
  checkedAt: string;
}

export interface DetailFact {
  label: string;
  value: string | null | undefined;
  // 수집 값 대신 공식 누리집 값을 보일 때 그 출처
  source?: DetailFactSource;
}

// 외국어판 출처 메모 글자. "{source} 기준, {date} 확인"과 새 창 안내
export interface FactSourceText {
  sourceNote: string;
  newWindow: string;
}

export default function DetailFacts({
  facts,
  variant = "list",
  className = "",
  sourceText,
}: {
  facts: DetailFact[];
  variant?: "key" | "list";
  className?: string;
  sourceText?: FactSourceText;
}) {
  const visibleFacts = facts.filter((fact): fact is DetailFact & { value: string } =>
    isMeaningfulFactValue(fact.value)
  );

  if (visibleFacts.length === 0) {
    return null;
  }

  const isKey = variant === "key";

  return (
    <dl
      className={`grid gap-x-8 ${isKey ? "gap-y-4 sm:grid-cols-3" : "gap-y-5 sm:grid-cols-2"} ${className}`}
    >
      {visibleFacts.map((fact) => (
        <div key={fact.label} className="min-w-0 border-t border-slate-200 pt-3">
          <dt className="text-xs font-semibold text-slate-500">{fact.label}</dt>
          <dd
            className={`mt-1 whitespace-pre-line leading-relaxed text-slate-900 ${
              isKey ? "text-base font-bold" : "text-sm font-medium"
            }`}
          >
            {fact.value}
            {fact.source ? (
              sourceText ? (
                <LocalizedFactSourceNote source={fact.source} text={sourceText} />
              ) : (
                <FactSourceNote source={fact.source} />
              )
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function FactSourceNote({ source }: { source: DetailFactSource }) {
  return (
    <span data-change-ignore className="mt-1 block text-xs font-normal leading-5 text-slate-500">
      <a
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-2 hover:text-sky-700"
      >
        {source.label}
        <span className="sr-only">(새 창)</span>
      </a>{" "}
      기준, {source.checkedAt} 확인
    </span>
  );
}

function LocalizedFactSourceNote({ source, text }: { source: DetailFactSource; text: FactSourceText }) {
  return (
    <span data-change-ignore className="mt-1 block text-xs font-normal leading-5 text-slate-500">
      {fillMessage(text.sourceNote, {
        source: (
          <a
            key="source"
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-sky-700"
          >
            {source.label}
            <span className="sr-only">{text.newWindow}</span>
          </a>
        ),
        date: source.checkedAt,
      })}
    </span>
  );
}
