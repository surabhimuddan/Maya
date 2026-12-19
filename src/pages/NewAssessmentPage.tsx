import { ArrowLeft, FileText, Loader2, Upload, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ErrorState, LoadingState, PageHeader } from "../components/ui";
import { config } from "../config";
import { validateMaterialFile } from "../lib/files";
import { useAsync } from "../hooks/useAsync";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useApi } from "../services/ApiContext";
import { describeError, isApiRequestError } from "../services/errors";
import type { Difficulty, Material, Mode } from "../types/api";

const COUNTS = [4, 6, 8];

type UploadState =
  | { kind: "idle" }
  | { kind: "invalid"; message: string }
  | { kind: "uploading"; filename: string }
  | { kind: "material"; material: Material; pollUnsupported?: boolean }
  | { kind: "error"; filename: string; error: unknown };

export function NewAssessmentPage() {
  useDocumentTitle("New assessment");
  const api = useApi();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const topics = useAsync(() => api.listTopics(), [api]);

  const [chosenTopicId, setTopicId] = useState<string>(params.get("topic") ?? "");
  // Default to the first topic once loaded (binary search is first in demo data).
  const topicId = chosenTopicId || (topics.status === "success" ? (topics.data[0]?.id ?? "") : "");
  const [mode, setMode] = useState<Mode>(params.get("mode") === "practice" ? "practice" : "diagnostic");
  const [difficulty, setDifficulty] = useState<Difficulty>("intermediate");
  const [count, setCount] = useState(6);
  const [topicError, setTopicError] = useState<string | null>(null);
  const [upload, setUpload] = useState<UploadState>({ kind: "idle" });
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<unknown>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // Poll material processing when the backend supports GET /materials/{id}.
  useEffect(() => {
    if (upload.kind !== "material" || upload.material.status !== "processing" || upload.pollUnsupported) return;
    const id = upload.material.id;
    const timer = setTimeout(async () => {
      try {
        const m = await api.getMaterial(id);
        setUpload({ kind: "material", material: m });
      } catch (err) {
        if (isApiRequestError(err) && [404, 405, 501].includes(err.status)) {
          setUpload({ kind: "material", material: upload.material, pollUnsupported: true });
        } else {
          setUpload({ kind: "material", material: upload.material });
        }
      }
    }, 3000);
    return () => clearTimeout(timer);
  }, [api, upload]);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function onFile(file: File | undefined) {
    if (!file) return;
    const invalid = validateMaterialFile(file);
    if (invalid) {
      setUpload({ kind: "invalid", message: invalid });
      return;
    }
    setUpload({ kind: "uploading", filename: file.name });
    try {
      const material = await api.uploadMaterial(file, topicId || undefined);
      setUpload({ kind: "material", material });
    } catch (error) {
      setUpload({ kind: "error", filename: file.name, error });
    }
  }

  function clearFile() {
    setUpload({ kind: "idle" });
    if (fileInput.current) fileInput.current.value = "";
  }

  const materialBlocking =
    upload.kind === "uploading" || (upload.kind === "material" && upload.material.status !== "ready");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (generating) return;
    if (!topicId) {
      setTopicError("Choose a topic to continue.");
      return;
    }
    if (materialBlocking) return;
    setGenError(null);
    setGenerating(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const session = await api.createAssessment(
        {
          topic_id: topicId,
          mode,
          difficulty,
          question_count: count,
          ...(upload.kind === "material" && upload.material.status === "ready" ? { material_id: upload.material.id } : {}),
        },
        controller.signal,
      );
      if (!controller.signal.aborted) navigate(`/assessments/${session.id}`);
    } catch (err) {
      if (!controller.signal.aborted) setGenError(err);
    } finally {
      setGenerating(false);
      abortRef.current = null;
    }
  }

  function cancel() {
    abortRef.current?.abort();
    setGenerating(false);
  }

  if (topics.status === "loading") return <LoadingState label="Loading topics…" />;
  if (topics.status === "error")
    return (
      <>
        <PageHeader title="New assessment" />
        <ErrorState error={topics.error} onRetry={topics.reload} />
      </>
    );

  const bySubject = topics.data.reduce<Record<string, typeof topics.data>>((acc, t) => {
    (acc[t.subject] ??= []).push(t);
    return acc;
  }, {});

  return (
    <>
      <Link to="/" className="btn-ghost no-print mb-4 -ml-3">
        <ArrowLeft className="size-4" aria-hidden /> Back to dashboard
      </Link>
      <PageHeader title="New assessment" description="Pick a topic. Sensible defaults are set for everything else." />

      <form onSubmit={onSubmit} className="flex max-w-3xl flex-col gap-6" noValidate aria-busy={generating}>
        <fieldset className="card" aria-describedby={topicError ? "topic-error" : undefined}>
          <legend className="sr-only">Topic</legend>
          <p className="mb-3 font-semibold" aria-hidden>
            Topic
          </p>
          {Object.entries(bySubject).map(([subject, list]) => (
            <div key={subject} className="mb-2">
              <p className="eyebrow mb-2">{subject}</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {list.map((t) => (
                  <label
                    key={t.id}
                    className={`flex cursor-pointer flex-col rounded-xl border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent-300 ${
                      topicId === t.id ? "border-accent-500 bg-accent-50" : "border-line hover:border-line-strong"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="topic"
                        value={t.id}
                        checked={topicId === t.id}
                        onChange={() => {
                          setTopicId(t.id);
                          setTopicError(null);
                        }}
                        className="accent-accent-600"
                      />
                      <span className="font-medium">{t.name}</span>
                    </span>
                    <span className="mt-1 text-sm text-ink-soft">{t.description}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
          {topicError && (
            <p id="topic-error" className="mt-2 text-sm font-medium text-bad">
              {topicError}
            </p>
          )}
        </fieldset>

        <fieldset className="card">
          <legend className="sr-only">Mode</legend>
          <p className="mb-3 font-semibold" aria-hidden>
            Mode
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["diagnostic", "Diagnostic", "No feedback until the end, so the report reflects what you can do independently."],
                ["practice", "Practice", api.kind === "mock" ? "See an explanation after each answer is recorded." : "Get feedback after each answer and practise at an adjustable difficulty."],
              ] as const
            ).map(([value, label, hint]) => (
              <label
                key={value}
                className={`flex cursor-pointer flex-col rounded-xl border p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent-300 ${
                  mode === value ? "border-accent-500 bg-accent-50" : "border-line hover:border-line-strong"
                }`}
              >
                <span className="flex items-center gap-2">
                  <input type="radio" name="mode" value={value} checked={mode === value} onChange={() => setMode(value)} className="accent-accent-600" />
                  <span className="font-medium">{label}</span>
                </span>
                <span className="mt-1 text-sm text-ink-soft">{hint}</span>
              </label>
            ))}
          </div>

          <details className="mt-5">
            <summary className="cursor-pointer text-sm font-medium text-accent-700">More options (difficulty, length)</summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="difficulty" className="field-label">
                  Difficulty
                </label>
                <select id="difficulty" className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label htmlFor="count" className="field-label">
                  Number of questions
                </label>
                <select id="count" className="input" value={count} onChange={(e) => setCount(Number(e.target.value))}>
                  {COUNTS.map((c) => (
                    <option key={c} value={c}>
                      {c} questions
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </details>
        </fieldset>

        <section className="card" aria-labelledby="material-title">
          <h2 id="material-title" className="font-semibold">
            Learning material <span className="font-normal text-ink-faint">(optional)</span>
          </h2>
          <p className="mt-1 text-sm text-ink-soft">Base questions on your own notes or slides. PDF or .txt, up to {Math.round(config.maxUploadBytes / 1024 / 1024)} MB.</p>
          {!api.capabilities.materialUpload ? (
            <p className="mt-3 rounded-xl bg-canvas p-3 text-sm text-ink-soft" role="note">
              Uploads need the backend and are not available in demo mode. Assessments use the built-in question bank.
            </p>
          ) : (
            <div className="mt-3">
              <label htmlFor="material" className="btn-secondary cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent-300">
                <Upload className="size-4" aria-hidden /> Choose file
                <input
                  id="material"
                  ref={fileInput}
                  type="file"
                  accept=".pdf,.txt,application/pdf,text/plain"
                  className="sr-only"
                  onChange={(e) => onFile(e.target.files?.[0])}
                  disabled={upload.kind === "uploading" || generating}
                />
              </label>
              <div aria-live="polite" className="mt-3 text-sm">
                {upload.kind === "invalid" && <p className="font-medium text-bad">{upload.message}</p>}
                {upload.kind === "uploading" && (
                  <p className="flex items-center gap-2 text-ink-soft">
                    <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> Uploading {upload.filename}…
                  </p>
                )}
                {upload.kind === "error" && (
                  <div className="text-bad">
                    <p className="font-medium">Upload of {upload.filename} failed.</p>
                    <p>{describeError(upload.error).message}</p>
                  </div>
                )}
                {upload.kind === "material" && (
                  <div className="flex items-start justify-between gap-3 rounded-xl border border-line p-3">
                    <div className="flex gap-2">
                      <FileText className="mt-0.5 size-4 shrink-0 text-accent-500" aria-hidden />
                      <div>
                        <p className="font-medium">{upload.material.filename}</p>
                        <p className="text-ink-soft">
                          {upload.material.status === "ready" && "Ready — questions will use this material."}
                          {upload.material.status === "processing" &&
                            (upload.pollUnsupported
                              ? "Processing. Status updates are not available yet, so generation stays disabled until the material is ready. Remove the file to continue without it."
                              : "Processing… generation is disabled until it is ready.")}
                          {upload.material.status === "failed" && "Processing failed. Remove the file or try another."}
                        </p>
                      </div>
                    </div>
                    <button type="button" className="btn-ghost px-2 py-1" onClick={clearFile} aria-label={`Remove ${upload.material.filename}`}>
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {genError ? <ErrorState error={genError} onRetry={() => setGenError(null)} compact /> : null}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary px-6" disabled={generating || materialBlocking}>
            {generating && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
            {generating ? "Preparing questions…" : genError ? "Try again" : "Start assessment"}
          </button>
          {generating && (
            <button type="button" className="btn-ghost" onClick={cancel}>
              Cancel
            </button>
          )}
          <span role="status" aria-live="polite" className="text-sm text-ink-soft">
            {generating ? "Preparing your assessment. This can take a few seconds." : ""}
          </span>
        </div>
      </form>
    </>
  );
}
