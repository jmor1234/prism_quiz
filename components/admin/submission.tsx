"use client";

import {
  Calendar,
  ChevronRight,
  Download,
  FileDown,
  Loader2,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import { Response } from "@/components/ai-elements/response";
import { cn } from "@/lib/utils";
import { getVariant } from "@/lib/quiz/variants";
import { isOtherValue, getOtherText } from "@/lib/quiz/otherOption";
import type {
  QuestionConfig,
  YesNoWithFollowUp,
  YesNoWithText,
} from "@/lib/quiz/types";
import {
  adminDetailClass,
  adminLabelClass,
  adminPanelClass,
  adminRowClass,
} from "./admin-ui";

// One quiz submission as the admin pages show it: the row, and what it
// opens to (answers, the assessment, and what the visitor did afterwards).
// Shared by the condition quizzes and the partner assessment.

export interface EngagementEvent {
  type: "pdf_download" | "booking_click" | "agent_opened";
  source: "assessment" | "agent";
  timestamp: string;
}

export interface SerializedMessage {
  role: "user" | "assistant";
  text: string;
}

export interface EngagementRecord {
  quizId: string;
  events: EngagementEvent[];
  conversation: SerializedMessage[] | null;
  summary: string | null;
  updatedAt: string;
}

export interface QuizEntry {
  id: string;
  createdAt: string;
  variant: string;
  name: string;
  email?: string;
  /** Partner attribution; absent on older records. */
  source?: string;
  answers: Record<string, unknown>;
  report: string | null;
  engagement: EngagementRecord | null;
}

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatDate(isoString: string): string {
  return dateFormatter.format(new Date(isoString));
}

const badgeClass =
  "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium";
export const badgeTones = {
  pdf: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  booking: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  chat: "bg-purple-500/10 text-purple-700 dark:text-purple-400",
};

export function Badge({
  tone,
  children,
}: {
  tone: keyof typeof badgeTones;
  children: React.ReactNode;
}) {
  return <span className={cn(badgeClass, badgeTones[tone])}>{children}</span>;
}

// ----------------------------------------------------------------------------
// Answers
// ----------------------------------------------------------------------------

const answerLine =
  "flex items-baseline justify-between gap-4 border-b border-border/50 py-2 last:border-0";

function YesNoIndicator({
  value,
  label,
}: {
  value: boolean | "unsure";
  label: string;
}) {
  const display = value === "unsure" ? "Unsure" : value ? "Yes" : "No";
  const color =
    value === "unsure"
      ? "text-amber-600 dark:text-amber-400"
      : value
        ? "text-emerald-600 dark:text-emerald-400"
        : "text-red-500 dark:text-red-400";
  return (
    <div className={answerLine}>
      <span className="text-sm text-foreground/80">{label}</span>
      <span className={cn("text-sm font-semibold", color)}>{display}</span>
    </div>
  );
}

function SliderValue({ level, max = 10 }: { level: number; max?: number }) {
  const safeLevel = level ?? 0;
  const ratio = safeLevel / max;
  const color =
    ratio <= 0.3
      ? "text-amber-600 dark:text-amber-400"
      : ratio <= 0.6
        ? "text-yellow-600 dark:text-yellow-400"
        : "text-emerald-600 dark:text-emerald-400";

  return (
    <div className="flex items-baseline gap-1">
      <span className={cn("text-3xl font-semibold tabular-nums", color)}>
        {safeLevel}
      </span>
      <span className="text-sm font-medium text-muted-foreground">/{max}</span>
    </div>
  );
}

function AnswerField({
  question,
  value,
}: {
  question: QuestionConfig;
  value: unknown;
}) {
  const label = question.promptLabel ?? question.question;

  switch (question.type) {
    case "slider":
      return (
        <div>
          <span className={cn(adminLabelClass, "mb-1 block")}>{label}</span>
          <SliderValue level={value as number} max={question.max} />
        </div>
      );

    case "yes_no": {
      if (question.conditionalFollowUp) {
        // The value is { answer, followUp }, or a bare boolean or "unsure"
        // on older records and on answers changed away from Yes.
        const compound =
          typeof value === "boolean" || value === "unsure"
            ? { answer: value, followUp: [] }
            : (value as YesNoWithFollowUp | undefined);
        const a = compound?.answer;
        const followUp = compound?.followUp ?? [];
        return (
          <div className="border-b border-border/50 last:border-0">
            <div className="[&>div]:border-0">
              <YesNoIndicator
                label={label}
                value={a === "unsure" ? "unsure" : a === true}
              />
            </div>
            {a === true && followUp.length > 0 && (
              <p className="pb-2 pl-3 text-xs text-muted-foreground">
                {followUp
                  .map(
                    (v) =>
                      question.conditionalFollowUp!.options.find(
                        (o) => o.value === v
                      )?.label ?? v
                  )
                  .join(", ")}
              </p>
            )}
          </div>
        );
      }
      return (
        <YesNoIndicator
          label={label}
          value={value === "unsure" ? "unsure" : (value as boolean)}
        />
      );
    }

    case "multi_select": {
      const selected = (value ?? []) as string[];
      return (
        <div className={answerLine}>
          <span className="shrink-0 text-sm text-foreground/80">{label}</span>
          <span className="text-right text-sm font-medium">
            {selected.length > 0
              ? selected
                  .map((v) =>
                    isOtherValue(v)
                      ? `Other: ${getOtherText(v)}`
                      : (question.options.find((o) => o.value === v)?.label ?? v)
                  )
                  .join(", ")
              : "None"}
          </span>
        </div>
      );
    }

    case "single_select": {
      const displayValue =
        typeof value === "string" && isOtherValue(value)
          ? `Other: ${getOtherText(value)}`
          : (question.options.find((o) => o.value === value)?.label ??
            String(value ?? ""));
      return (
        <div className={answerLine}>
          <span className="shrink-0 text-sm text-foreground/80">{label}</span>
          <span className="text-right text-sm font-medium">{displayValue}</span>
        </div>
      );
    }

    case "free_text":
      return (
        <div>
          <span className={cn(adminLabelClass, "mb-1.5 block")}>{label}</span>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {String(value ?? "")}
          </p>
        </div>
      );

    case "yes_no_with_text": {
      const compound = value as YesNoWithText | undefined;
      const a = compound?.answer;
      const text = (compound?.text ?? "").trim();
      // As in the quiz, the text counts on Yes or Unsure, not on No.
      const showText = (a === true || a === "unsure") && text;
      return (
        <div>
          <div className="[&>div]:border-0">
            <YesNoIndicator
              label={label}
              value={a === "unsure" ? "unsure" : a === true}
            />
          </div>
          {showText && (
            <p className="whitespace-pre-wrap pb-1 pl-3 text-sm leading-relaxed text-foreground/80">
              {text}
            </p>
          )}
        </div>
      );
    }
  }
}

function QuizAnswers({
  variant,
  answers,
}: {
  variant: string;
  answers: Record<string, unknown>;
}) {
  const config = getVariant(variant);

  // A variant that no longer exists: show what was stored as it is.
  if (!config) {
    return (
      <section className="space-y-3">
        <h4 className={adminLabelClass}>Quiz answers</h4>
        <p className="text-xs italic text-muted-foreground">
          Unknown variant &ldquo;{variant}&rdquo;, showing raw answers
        </p>
        {Object.entries(answers).map(([key, val]) => (
          <div key={key} className="flex gap-2 text-sm">
            <span className="font-medium text-muted-foreground">{key}:</span>
            <span>
              {typeof val === "object" ? JSON.stringify(val) : String(val)}
            </span>
          </div>
        ))}
      </section>
    );
  }

  const ofType = (...types: QuestionConfig["type"][]) =>
    config.questions.filter((q) => types.includes(q.type));
  const sliders = ofType("slider");
  const yesNos = ofType("yes_no");
  const selects = ofType("multi_select", "single_select");
  const yesNoTexts = ofType("yes_no_with_text");
  const freeTexts = ofType("free_text");
  const field = (q: QuestionConfig) => (
    <AnswerField key={q.id} question={q} value={answers[q.id]} />
  );
  const midpoint = Math.ceil(yesNos.length / 2);

  return (
    <section className="space-y-6">
      <h4 className={adminLabelClass}>Quiz answers</h4>

      {(sliders.length > 0 || yesNos.length > 0) && (
        <div
          className={cn(
            "grid grid-cols-1 gap-x-10 gap-y-4",
            sliders.length > 0
              ? "md:grid-cols-[150px_1fr_1fr]"
              : "md:grid-cols-2"
          )}
        >
          {sliders.length > 0 && (
            <div className="space-y-4">{sliders.map(field)}</div>
          )}
          {yesNos.length > 0 && <div>{yesNos.slice(0, midpoint).map(field)}</div>}
          {yesNos.length > 1 && <div>{yesNos.slice(midpoint).map(field)}</div>}
        </div>
      )}

      {selects.length > 0 && <div>{selects.map(field)}</div>}

      {yesNoTexts.length > 0 && (
        <div className="grid grid-cols-1 gap-x-10 gap-y-4 sm:grid-cols-2">
          {yesNoTexts.map(field)}
        </div>
      )}

      {freeTexts.length > 0 && (
        <div className="grid grid-cols-1 gap-x-10 gap-y-6 sm:grid-cols-2">
          {freeTexts.map(field)}
        </div>
      )}
    </section>
  );
}

// ----------------------------------------------------------------------------
// Engagement
// ----------------------------------------------------------------------------

const EVENT_LABELS: Record<string, string> = {
  pdf_download: "PDF downloaded",
  booking_click: "Booking link clicked",
  agent_opened: "Chat opened",
};

function EngagementBadges({
  engagement,
}: {
  engagement: EngagementRecord | null;
}) {
  if (!engagement) return null;
  const booked = (source: string) =>
    engagement.events.some(
      (e) => e.type === "booking_click" && e.source === source
    );
  const messageCount = engagement.conversation?.length ?? 0;

  return (
    <span className="hidden items-center gap-1.5 md:flex">
      {engagement.events.some((e) => e.type === "pdf_download") && (
        <Badge tone="pdf">
          <FileDown className="size-3" aria-hidden="true" />
          PDF
        </Badge>
      )}
      {booked("assessment") && (
        <Badge tone="booking">
          <Calendar className="size-3" aria-hidden="true" />
          Booking clicked
        </Badge>
      )}
      {booked("agent") && (
        <Badge tone="booking">
          <Calendar className="size-3" aria-hidden="true" />
          Booking clicked in chat
        </Badge>
      )}
      {messageCount > 0 && (
        <Badge tone="chat">
          <MessageSquare className="size-3" aria-hidden="true" />
          {messageCount} msgs
        </Badge>
      )}
    </span>
  );
}

/** A summary of a conversation, with the button that writes or rewrites it. */
export function ConversationSummary({
  summary,
  onGenerate,
  generating,
}: {
  summary: string | null;
  onGenerate: () => void;
  generating: boolean;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <h5 className={adminLabelClass}>Summary</h5>
        <button
          type="button"
          onClick={onGenerate}
          disabled={generating}
          className="inline-flex h-7 items-center gap-1.5 rounded-full border border-input px-3 text-xs font-medium transition-colors hover:border-gold disabled:opacity-60"
        >
          {generating ? (
            <Loader2 className="size-3 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="size-3 text-gold-ink" aria-hidden="true" />
          )}
          {generating ? "Writing…" : summary ? "Rewrite" : "Write a summary"}
        </button>
      </div>
      {summary && (
        <div className={adminPanelClass}>
          <Response variant="report">{summary}</Response>
        </div>
      )}
    </div>
  );
}

/** A conversation as it happened: visitor on the right, agent on the left. */
export function Transcript({ messages }: { messages: SerializedMessage[] }) {
  return (
    <div className="space-y-3">
      <h5 className={adminLabelClass}>
        Conversation · {messages.length} messages
      </h5>
      <div className="max-h-[640px] space-y-5 overflow-y-auto rounded-xl bg-background p-5">
        {messages.map((msg, i) =>
          msg.role === "user" ? (
            <p
              key={i}
              className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl bg-secondary px-4 py-2 text-sm leading-relaxed"
            >
              {msg.text}
            </p>
          ) : (
            <div key={i} className="text-sm">
              <Response>{msg.text}</Response>
            </div>
          )
        )}
      </div>
    </div>
  );
}

function Engagement({
  engagement,
  onGenerateSummary,
  isSummarizing,
}: {
  engagement: EngagementRecord | null;
  onGenerateSummary: () => void;
  isSummarizing: boolean;
}) {
  if (!engagement) return null;
  const conversation = engagement.conversation ?? [];
  if (engagement.events.length === 0 && conversation.length === 0) return null;

  return (
    <section className="space-y-5">
      <h4 className={adminLabelClass}>Engagement</h4>

      {engagement.events.length > 0 && (
        <ul className="space-y-1.5">
          {engagement.events.map((event, i) => (
            <li key={i} className="flex items-baseline gap-3 text-sm">
              <span className="w-44 shrink-0 tabular-nums text-muted-foreground">
                {formatDate(event.timestamp)}
              </span>
              <span>{EVENT_LABELS[event.type] ?? event.type}</span>
              {event.source !== "assessment" && (
                <span className="text-muted-foreground">in chat</span>
              )}
            </li>
          ))}
        </ul>
      )}

      {conversation.length > 0 && (
        <>
          <ConversationSummary
            summary={engagement.summary}
            onGenerate={onGenerateSummary}
            generating={isSummarizing}
          />
          <Transcript messages={conversation} />
        </>
      )}
    </section>
  );
}

// ----------------------------------------------------------------------------
// Row
// ----------------------------------------------------------------------------

export function SubmissionRow({
  entry,
  showVariant,
  isExpanded,
  onToggle,
  onDownload,
  isDownloading,
  onGenerateSummary,
  isSummarizing,
}: {
  entry: QuizEntry;
  /** Name the quiz on the row; off where every row is the same quiz. */
  showVariant?: boolean;
  isExpanded: boolean;
  onToggle: () => void;
  onDownload: () => void;
  isDownloading: boolean;
  onGenerateSummary: () => void;
  isSummarizing: boolean;
}) {
  const variantName = getVariant(entry.variant)?.name ?? entry.variant;

  return (
    <div>
      <div className="relative">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isExpanded}
          className={cn(
            adminRowClass,
            "pr-16 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold"
          )}
        >
          <ChevronRight
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
              isExpanded && "rotate-90"
            )}
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1 truncate text-[15px]">
            <span
              className={entry.name ? "font-medium" : "text-muted-foreground"}
            >
              {entry.name || "Anonymous"}
            </span>
            {entry.email && (
              <span className="ml-2.5 text-sm text-muted-foreground">
                {entry.email}
              </span>
            )}
            {showVariant && (
              <span className="ml-2.5 text-sm text-muted-foreground">
                {variantName.replace(/ Assessment$/, "")}
              </span>
            )}
          </span>
          {entry.source && (
            <span
              title="Partner source"
              className="shrink-0 rounded-full bg-gold/15 px-2.5 py-0.5 text-xs font-medium text-gold-ink"
            >
              {entry.source}
            </span>
          )}
          <EngagementBadges engagement={entry.engagement} />
          <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
            {formatDate(entry.createdAt)}
          </span>
          <span className="hidden shrink-0 font-mono text-xs text-muted-foreground lg:inline">
            {entry.id.slice(0, 8)}
          </span>
        </button>
        <button
          type="button"
          onClick={onDownload}
          disabled={isDownloading}
          aria-label={`Download ${entry.name || "this"} assessment as a PDF`}
          title="Download PDF"
          className="absolute right-3 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-gold-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-60"
        >
          {isDownloading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {isExpanded && (
        <div className={adminDetailClass}>
          <QuizAnswers variant={entry.variant} answers={entry.answers} />

          <section className="space-y-3">
            <h4 className={adminLabelClass}>Assessment</h4>
            {entry.report ? (
              <div className={adminPanelClass}>
                <Response variant="report">{entry.report}</Response>
              </div>
            ) : (
              <p className="text-sm italic text-muted-foreground">
                No assessment generated
              </p>
            )}
          </section>

          <Engagement
            engagement={entry.engagement}
            onGenerateSummary={onGenerateSummary}
            isSummarizing={isSummarizing}
          />
        </div>
      )}
    </div>
  );
}
