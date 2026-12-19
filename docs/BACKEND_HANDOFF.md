# Backend v1 integration
Preserve Claude's FRONTEND_HANDOFF.md separately. Set VITE_USE_MOCKS=false and VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1 with Vite on localhost or 127.0.0.1 port 5173. Leave the local demo token unset. Use the types in API_CONTRACT.md. See fixture.json for a synthetic API transcript.

- Topic IDs are stacks, recursion and binary-search. Choose 1–5 questions. Use 4 or 5 for transfer coverage.
- Submit option IDs as strings or exact integer strings for text and code tracing. Code is never run. Keep confidence unset until chosen. Display options by text and preserve the mapping for evidence review.
- Resume via GET assessment. Null current_question with in_progress means ready to complete. Retry identical answers unchanged. A conflict returns 409. Read error.message. Diagnostic feedback is absent until completion.
- Practice accepts recommendation_id from the same topic. History and reassessments are arrays. A due start resumes its child. Dashboard includes all completed attempts, including practice.
- Disable uploads and material generation (501). There is no live login. History filters are client-side. The local runner has no Swagger UI. FastAPI exposes /docs. No frontend was available for integration testing.
