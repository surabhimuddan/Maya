import { ArrowRight, CheckCircle2, Loader2, Lock, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { CodeBlock } from "../components/CodeBlock";
import { InlineCode } from "../components/InlineCode";
import { ConfidenceInput } from "../components/ConfidenceInput";
import { Badge, CorrectnessBadge, ErrorState, LoadingState } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { DIMENSION_LABEL, MODE_LABEL } from "../lib/format";
import { useApi } from "../services/ApiContext";
import { describeError, isApiRequestError } from "../services/errors";
import type { AnswerRequest, AnswerResponse, AssessmentSession, PracticeFeedback, Question } from "../types/api";

type Phase =
  | { kind: "editing"; error?: string; errorField?: string }
  | { kind: "submitting" }
  /** Outcome unknown (network/5xx/429): inputs stay locked; retry sends the identical request. */
  | { kind: "retryable"; message: string }
  | { kind: "feedback"; feedback: PracticeFeedback; next: AssessmentSession };

interface Draft {
  answer: string;
  confidence: number | null;
}

const draftKey = (assessmentId: string, questionId: string) => `illusion.draft.${assessmentId}.${questionId}`;

function loadDraft(assessmentId: string, questionId: string): Draft {
  try {
    const raw = sessionStorage.getItem(draftKey(assessmentId, questionId));
    if (raw) {
      const d = JSON.parse(raw) as Draft;
      return { answer: typeof d.answer === "string" ? d.answer : "", confidence: typeof d.confidence === "number" ? d.confidence : null };
    }
  } catch {
    /* ignore */
  }
  return { answer: "", confidence: null };
}

function saveDraft(assessmentId: string, questionId: string, draft: Draft) {
  try {
    sessionStorage.setItem(draftKey(assessmentId, questionId), JSON.stringify(draft));
  } catch {
    /* ignore */
  }
}

function clearDraft(assessmentId: string, questionId: string) {
  try {
    sessionStorage.removeItem(draftKey(assessmentId, questionId));
  } catch {
    /* ignore */
  }
}

export function AssessmentWorkspacePage() {
  const { assessmentId = "" } = useParams();
  const api = useApi();
  const loaded = useAsync(() => api.getAssessment(assessmentId), [api, assessmentId]);
  const topics = useAsync(() => api.listTopics(), [api]);
  // Latest session returned by the server after a submission (overrides the initial load).
  const [updated, setUpdated] = useState<AssessmentSession | null>(null);
  const session = updated && updated.id === assessmentId ? updated : loaded.status === "success" ? loaded.data : null;

  const topicName = topics.status === "success" ? topics.data.find((t) => t.id === session?.topic_id)?.name : undefined;
  useDocumentTitle(topicName ? `${topicName} assessment` : "Assessment");

  if (loaded.status === "error") return <ErrorState error={loaded.error} onRetry={loaded.reload} />;
  if (!session) return <LoadingState label="Loading assessment…" />;
  if (session.status === "completed") return <Navigate to={`/assessments/${session.id}/results`} replace />;

  return <Workspace key={session.id} session={session} setSession={setUpdated} topicName={topicName} />;
}

function Workspace({
  session,
  setSession,
  topicName,
}: {
  session: AssessmentSession;
  setSession: (s: AssessmentSession) => void;
  topicName?: string;
}) {
  const api = useApi();
  const navigate = useNavigate();
  const question = session.current_question;
  const [notice, setNotice] = useState<string>("");
  const [warning, setWarning] = useState<string>("");
  const [showingFeedback, setShowingFeedback] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteError] = useState<unknown>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const advance = useCallback(
    (next: AssessmentSession) => {
      setShowingFeedback(false);
      setSession(next);
      requestAnimationFrame(() => headingRef.current?.focus());
    },
    [setSession],
  );

  async function finish() {
    if (completing) return;
    setCompleting(true);
    setCompleteError(null);
    try {
      await api.completeAssessment(session.id);
      navigate(`/assessments/${session.id}/results`);
    } catch (err) {
      setCompleteError(err);
      setCompleting(false);
    }
  }

  const progress = session.total_questions ? Math.round((session.answered_count / session.total_questions) * 100) : 0;
  const position = Math.min(session.answered_count + 1, session.total_questions);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium">{topicName ?? "Assessment"}</span>
          <Badge tone={session.mode === "diagnostic" ? "accent" : "neutral"}>{MODE_LABEL[session.mode]}</Badge>
            {session.mode === "practice" && session.practice_difficulty && (
              <Badge tone="neutral">Adaptive · {session.practice_difficulty}</Badge>
            )}
        </div>
        <Link to="/" className="text-sm font-medium text-ink-soft hover:text-ink hover:underline">
          Save and exit
        </Link>
      </div>

      <div className="mb-6">
        <div className="mb-1.5 flex justify-between text-sm text-ink-soft">
          <span>{question ? `Question ${showingFeedback ? session.answered_count : position} of ${session.total_questions}` : "All questions answered"}</span>
          <span className="tabular-nums">{session.answered_count} answered</span>
        </div>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-label="Assessment progress"
          aria-valuemin={0}
          aria-valuemax={session.total_questions}
          aria-valuenow={session.answered_count}
        >
          <div className="h-full rounded-full bg-accent-500 transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {notice}
      </p>
      {warning && (
        <p role="alert" className="mb-4 rounded-xl border border-warn/30 bg-warn-bg p-3 text-sm text-warn">
          {warning}
        </p>
      )}

      {question ? (
        <QuestionForm
          key={question.id}
          session={session}
          question={question}
          headingRef={headingRef}
          onRecorded={(res) => {
            setWarning("");
            if (session.mode === "practice" && res.feedback) {
              setNotice("Answer recorded. Feedback is shown below.");
              setShowingFeedback(true);
              setSession({ ...session, answered_count: res.session.answered_count });
              return "show_feedback";
            }
            setNotice(`Answer recorded. ${res.session.answered_count} of ${res.session.total_questions} answered.`);
            advance(res.session);
            return "advanced";
          }}
          onContinue={advance}
          onResynced={(fresh, message) => {
            setWarning(message);
            advance(fresh);
          }}
        />
      ) : (
        <section className="card text-center" aria-labelledby="done-title">
          <CheckCircle2 className="mx-auto size-10 text-accent-500" aria-hidden />
          <h1 id="done-title" ref={headingRef} tabIndex={-1} className="mt-3 text-xl font-semibold focus:outline-none">
            All {session.total_questions} answers recorded
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">
            Finish to see your report: how your confidence compared with your accuracy, what the evidence suggests, and what to practise next.
          </p>
          {completeError ? (
            <div className="mt-4 text-left">
              <ErrorState error={completeError} onRetry={finish} compact />
            </div>
          ) : null}
          <button type="button" className="btn-primary mt-5 px-6" onClick={finish} disabled={completing}>
            {completing && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
            {completing ? "Preparing report…" : "Finish and see report"}
          </button>
        </section>
      )}
    </div>
  );
}

/** One question. Keyed by question id, so state resets (and drafts restore) per question. */
function QuestionForm({
  session,
  question,
  headingRef,
  onRecorded,
  onContinue,
  onResynced,
}: {
  session: AssessmentSession;
  question: Question;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onRecorded: (res: AnswerResponse) => "show_feedback" | "advanced";
  onContinue: (next: AssessmentSession) => void;
  onResynced: (fresh: AssessmentSession, message: string) => void;
}) {
  const api = useApi();
  const [initial] = useState(() => loadDraft(session.id, question.id));
  const [answer, setAnswer] = useState(initial.answer);
  const [confidence, setConfidence] = useState<number | null>(initial.confidence);
  const [phase, setPhase] = useState<Phase>({ kind: "editing" });
  const inFlight = useRef(false);
  const lastRequest = useRef<AnswerRequest | null>(null);

  // Keep an unsent draft across refreshes (answers only become final when recorded).
  useEffect(() => {
    if (phase.kind === "editing") saveDraft(session.id, question.id, { answer, confidence });
  }, [session.id, question.id, answer, confidence, phase.kind]);

  const locked = phase.kind !== "editing";

  const send = useCallback(
    async (req: AnswerRequest) => {
      if (inFlight.current) return; // prevents double submission (double click / Enter)
      inFlight.current = true;
      lastRequest.current = req;
      setPhase({ kind: "submitting" });
      try {
        const res = await api.submitAnswer(session.id, req);
        clearDraft(session.id, req.question_id);
        if (onRecorded(res) === "show_feedback" && res.feedback) {
          setPhase({ kind: "feedback", feedback: res.feedback, next: res.session });
        }
      } catch (err) {
        if (isApiRequestError(err) && err.status === 409) {
          // Conflict: the server already holds a different state. Re-sync rather than guess.
          try {
            const fresh = await api.getAssessment(session.id);
            clearDraft(session.id, req.question_id);
            onResynced(
              fresh,
              err.code === "answer_conflict"
                ? "An answer to that question had already been recorded, so it was kept. Accepted answers cannot be changed."
                : `${err.message} The assessment has been refreshed.`,
            );
          } catch (refreshErr) {
            setPhase({ kind: "retryable", message: describeError(refreshErr).message });
          }
        } else if (isApiRequestError(err) && (err.status === 400 || err.status === 422)) {
          setPhase({ kind: "editing", error: err.message, errorField: err.field });
        } else if (isApiRequestError(err) && err.status === 401) {
          setPhase({ kind: "retryable", message: "Your session has ended. Sign in again, then retry — your answer is kept on this device." });
        } else {
          setPhase({ kind: "retryable", message: describeError(err).message });
        }
      } finally {
        inFlight.current = false;
      }
    },
    [api, session.id, onRecorded, onResynced],
  );

  function onSubmit(e?: FormEvent) {
    e?.preventDefault();
    if (locked) return;
    if (!answer.trim()) {
      setPhase({ kind: "editing", error: question.kind === "mcq" ? "Choose an option." : "Enter an answer.", errorField: "answer" });
      return;
    }
    if (confidence === null) {
      setPhase({ kind: "editing", error: "Set your confidence before submitting.", errorField: "confidence" });
      return;
    }
    void send({ question_id: question.id, answer: question.kind === "mcq" ? answer : answer.replace(/\s+$/, ""), confidence });
  }

  return (
    <form onSubmit={onSubmit} className="card flex flex-col gap-5" noValidate aria-busy={phase.kind === "submitting"}>
      <QuestionView question={question} headingRef={headingRef} />
      <AnswerInput
        question={question}
        value={answer}
        onChange={(v) => {
          setAnswer(v);
          if (phase.kind === "editing" && phase.errorField === "answer") setPhase({ kind: "editing" });
        }}
        disabled={locked}
        error={phase.kind === "editing" && phase.errorField === "answer" ? phase.error : undefined}
        onSubmitShortcut={() => onSubmit()}
      />
      <ConfidenceInput
        value={confidence}
        onChange={(v) => {
          setConfidence(v);
          if (phase.kind === "editing" && phase.errorField === "confidence") setPhase({ kind: "editing" });
        }}
        disabled={locked}
        error={phase.kind === "editing" && phase.errorField === "confidence" ? phase.error : undefined}
      />

      {phase.kind === "editing" && phase.error && phase.errorField !== "answer" && phase.errorField !== "confidence" && (
        <p className="text-sm font-medium text-bad" role="alert">
          {phase.error}
        </p>
      )}

      {phase.kind === "retryable" && (
        <div role="alert" className="rounded-xl border border-warn/30 bg-warn-bg p-4 text-sm">
          <p className="font-medium text-warn">Your answer could not be confirmed</p>
          <p className="mt-1">{phase.message}</p>
          <p className="mt-1 text-ink-soft">Your answer and confidence are locked so the retry sends exactly the same response.</p>
          <button type="button" className="btn-secondary mt-3" onClick={() => lastRequest.current && void send(lastRequest.current)}>
            <RefreshCw className="size-4" aria-hidden /> Retry submission
          </button>
        </div>
      )}

      {phase.kind === "feedback" ? (
        <FeedbackPanel feedback={phase.feedback} onContinue={() => onContinue(phase.next)} last={phase.next.current_question === null} />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="flex items-center gap-1.5 text-xs text-ink-faint">
            <Lock className="size-3.5" aria-hidden /> Answers are locked once recorded.
            {session.mode === "diagnostic" && " Results appear after you finish."}
          </p>
          <button type="submit" className="btn-primary px-6" disabled={locked || !answer.trim() || confidence === null}>
            {phase.kind === "submitting" && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
            {phase.kind === "submitting" ? "Recording…" : "Submit answer"}
          </button>
        </div>
      )}
    </form>
  );
}

function QuestionView({ question, headingRef }: { question: Question; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  return (
    <div>
      {question.dimension && <p className="eyebrow mb-2">{DIMENSION_LABEL[question.dimension]}</p>}
      <h1 ref={headingRef} tabIndex={-1} className="text-lg leading-relaxed font-medium focus:outline-none sm:text-xl">
        <InlineCode text={question.prompt} />
      </h1>
      {question.code_snippet && (
        <div className="mt-4">
          <CodeBlock code={question.code_snippet} language={question.language} />
        </div>
      )}
    </div>
  );
}

function AnswerInput({
  question,
  value,
  onChange,
  disabled,
  error,
  onSubmitShortcut,
}: {
  question: Question;
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
  error?: string;
  onSubmitShortcut: () => void;
}) {
  const errId = `answer-error-${question.id}`;
  const errorEl = error ? (
    <p id={errId} className="mt-2 text-sm font-medium text-bad">
      {error}
    </p>
  ) : null;

  if (question.kind === "mcq") {
    return (
      <fieldset disabled={disabled} aria-describedby={error ? errId : undefined}>
        <legend className="mb-2 text-sm font-medium text-ink-soft">Choose one answer</legend>
        <div className="flex flex-col gap-2">
          {question.options?.map((o, i) => (
            <label
              key={o.id}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent-300 has-[:disabled]:cursor-not-allowed ${
                value === o.id ? "border-accent-500 bg-accent-50" : "border-line hover:border-line-strong"
              }`}
            >
              <input
                type="radio"
                name={`q-${question.id}`}
                value={o.id}
                checked={value === o.id}
                onChange={() => onChange(o.id)}
                className="mt-1 accent-accent-600"
              />
              <span>
                <span className="mr-1.5 font-medium text-ink-faint">{String.fromCharCode(65 + i)}.</span>
                <InlineCode text={o.text} />
              </span>
            </label>
          ))}
        </div>
        {errorEl}
      </fieldset>
    );
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      onSubmitShortcut();
    }
  };

  if (question.kind === "code") {
    return (
      <div>
        <label htmlFor={`answer-${question.id}`} className="field-label">
          Your code {question.language && <span className="font-normal text-ink-faint">({question.language} suggested)</span>}
        </label>
        <textarea
          id={`answer-${question.id}`}
          className="input min-h-48 font-mono text-[13px] leading-relaxed"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          disabled={disabled}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-describedby={`code-help-${question.id}${error ? ` ${errId}` : ""}`}
          placeholder="Write your solution here"
        />
        <p id={`code-help-${question.id}`} className="mt-1.5 text-xs text-ink-faint">
          Sent as text for evaluation — never run in your browser. Ctrl/⌘ + Enter submits.
        </p>
        {errorEl}
      </div>
    );
  }

  return (
    <div>
      <label htmlFor={`answer-${question.id}`} className="field-label">
        Your answer
      </label>
      <input
        id={`answer-${question.id}`}
        className="input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        autoComplete="off"
        aria-describedby={error ? errId : undefined}
      />
      {errorEl}
    </div>
  );
}

function FeedbackPanel({ feedback, onContinue, last }: { feedback: PracticeFeedback; onContinue: () => void; last: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div ref={ref} tabIndex={-1} className="rounded-xl border border-line bg-canvas p-4 focus:outline-none" aria-labelledby="fb-title">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="fb-title" className="font-semibold">
          Feedback
        </h2>
        <CorrectnessBadge correct={feedback.correct} />
      </div>
      <p className="mt-2 text-sm">{feedback.explanation}</p>
      {feedback.expected_answer && feedback.correct !== true && (
        <p className="mt-2 text-sm">
          <span className="font-medium">Expected answer: </span>
          {feedback.expected_answer}
        </p>
      )}
      <button type="button" className="btn-primary mt-4" onClick={onContinue}>
        {last ? "Continue to finish" : "Next question"} <ArrowRight className="size-4" aria-hidden />
      </button>
    </div>
  );
}
