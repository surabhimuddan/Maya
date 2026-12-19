# Phase 2 — Adaptive practice and evidence-based misconceptions

This release adds no dependencies, database migrations, external API calls, paid services or environment variables. Existing sessions and results remain readable. It is a local feature update; production deployment requires normal source review and deployment checks.

## Assessment length

The backend accepts 1–8 questions for each built-in topic (Stacks, Recursion, Binary Search), fixing the existing frontend 4/6/8 choices. Eight templates span recall, comprehension, application and transfer. The initial five template behaviors are retained. Delayed checks remain fixed-difficulty.

## Adaptive practice

The chosen difficulty is the starting level. After each accepted practice answer, an incorrect answer lowers the next question by one level, a correct answer with at least 75% confidence raises it by one, and a correct lower-confidence answer keeps the current level. Levels are bounded to beginner/intermediate/advanced. The next unseen template preserves its dimension; numerical difficulty is generated anew. Conceptual recall prompts may not change across levels. Diagnostics and delayed assessments are never adapted, so correctness is not indirectly revealed and fixed-level comparisons remain possible.

The server stores the updated question list inside the same transaction as the answer. An identical retry will not adapt a second time. Legacy sessions without metadata remain fixed. The `practice_difficulty` session response property is optional and displayed in practice only.

## Misconceptions

A private mapping of specific distractors or numeric errors identifies tentative concepts (FIFO vs. LIFO, recursion termination, omitting a base call, binary-search ordering and off-by-one bounds). The engine emits a possible misconception only after at least two distinct incorrect responses match the same pattern. Single misses, unknown answers and correct answers do not trigger a claim. This is a hand-authored heuristic, not AI or a validated psychometric model. Evidence exposes readable multiple-choice answers instead of internal option IDs in newly completed reports. Generic practice recommendations still use the missed dimension, prioritized by repeated errors then confidence.

## Verification

Run `python -m unittest discover -s tests -v` in `backend`; the FastAPI-specific test needs the existing `requirements.txt` packages. Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` from the frontend root with dependencies present. Test eight questions, the next difficulty, fixed diagnostics, retry persistence, and repeated evidence. No migrations are needed.
