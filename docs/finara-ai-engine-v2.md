# Finara AI Engine V2

Reviewed `main` at `135e75c3cb5384d1b895d7f74bec7b64af8d4f0f`. The existing bounded history window and session scoping were retained. The existing chat layout and card components render the new server-generated results and historical cards.

## Phase 1 — Reliability

| Original finding | Verified behavior and change |
| --- | --- |
| 1–5. Unverified success, partial recording, duplicates, count-only card gate and unchecked arguments | The old route streamed model text and checked card credits by tool name. It ran writes individually and could retry a write after producing a false claim. The new route stages Zod-validated operations, checks the intended count and independently checks explicit rupiah amounts where unambiguous. A single PostgreSQL transaction commits the batch and its operation receipts. The backend verifies returned IDs and values and generates cards. |
| 6–11. Active rows, deletion, historical budgets, debt matching, read errors and missing rows | The old chat handlers missed active-row filters, used hard deletes and matched debts by wildcard. Reads now check database errors. Transaction and asset deletes are soft deletes with affected-row verification. Settlement targets one active debt by ID. Budget usage comes from the requested calendar month, and the ordinary spending total excludes classified transfers, asset purchases and debt principal. |
| 12–15. Net worth, goal deposits and dates | Filtered assets report their subtotal. The unfiltered calculation subtracts unsettled debts. Deposits use a locked database increment. Date defaults, month keys and relative periods use WIB. Weekly totals use seven inclusive dates. |
| 16–19. SSE, tool limit and persistence | The client decodes UTF-8 across fragments and handles text, navigation, mutation, warning, error and completion. The planner allows six rounds, 24 calls and 20 writes. History is stored as a pair using IDs derived from the authenticated turn. History write failures surface independently of committed operations. |
| 20. OCR | Preserved OCR line breaks make it possible to identify subtotal, discounts, tax and grand total. The receipt must reconcile before the server creates a pending expense. Explicit confirmation records one total and checks for an active receipt with the same normalized OCR fingerprint. |

The review also found a read-modify-write race in manual goal deposits, a manual asset update that could commit without its value log, and a manual budget query that could show zero spending after a read failure. Chat and manual CRUD now use the same write service for transactions, budgets, goals, debts and assets, including atomic asset log updates. The budget API uses the same checked historical read as chat.

## Phase 2 — Hybrid execution

DeepSeek proposes typed tools and returns a JSON envelope with the intents, expected write count and reply. The planner distinguishes actual changes from hypothetical scenarios, negations, corrections, data questions and advice. Lookup tools are separate from the write service. The route uses an injectable provider and read boundary, with Supabase adapters for financial persistence and reads.

The client supplies a stable retry token. The service binds it to the authenticated user, session and input fingerprint. PostgreSQL serializes retries and commits an outcome containing database-generated operation IDs alongside the rows. Replaying the token returns the recorded outcome. Separate tokens preserve legitimate repeated transactions. Manual API clients can pass an `Idempotency-Key` UUID.

SSE starts during planning with a heartbeat. User-visible text is buffered until the response passes validation. Verified cards then stream as separate events. A mixed write-and-read request can fetch refreshed cards after the write commits. Financial history stays under the existing session key.

The provider remains DeepSeek. `DEEPSEEK_MODEL` defaults to the supported `deepseek-flash` identifier after the legacy `deepseek-chat` retirement. [DeepSeek model documentation](https://api-docs.deepseek.com/quick_start/pricing/)

## Phase 3 — Context and correction

Transaction lookups support literal description, exact amount, category, type and inclusive date bounds across all sessions for the authenticated user. Entity corrections use current database IDs. Ambiguous search results require a narrower match or an explicit ID. Pending deletions, debt settlements, receipt imports and undo requests expire after 20 minutes and require a confirmation in the originating session. A target changed since the preview fails verification. Users can undo a transaction operation from the session's operation history if the row still matches its recorded after-state.

The short context window retains recent turns and tolerates incomplete legacy tool pairs. It retains entity IDs from historical cards as lookup hints and strips their financial values and previous OCR text before sending context to DeepSeek. An explicit category preference matches the same description and transaction type. Legacy rows and saved cards remain readable.

## Phase 4 — Financial intelligence

The read service calculates period-over-period spending, per-category changes, savings rate, net cash flow, actual budget usage and time to a savings target. The monthly comparison uses the same elapsed calendar days where available. An anomaly is flagged when a category at least doubles against the prior matched period and increases by at least Rp50,000. Recurrence looks for three recent matching description, category and amount entries spaced 25–35 days apart.

Finara records classified transfers, asset purchases and debt principal in the transaction list. Transfers affect neither spending nor net cash flow. Asset purchases and debt principal affect cash flow separately from ordinary spending. Existing rows default to ordinary and retain their previous totals. Category suggestions come from DeepSeek and the app's existing category lists, with explicit preferences applied by the backend.

## Migration and limits

- Apply `supabase/migrations/005_chat_engine.sql` to a disposable or staging Supabase project before deploying the app. `supabase/schema.sql` includes the same changes for fresh environments. The migration adds transaction movement and receipt fields, a scoped operation ledger, category preferences and authenticated RPCs. It requires the existing schema through migration 004, including chat session and tool-history fields. No production migration or data operation was performed.
- Operation receipts preserve the row state needed for replay and undo. Chat deletion hides the conversation and cancels pending confirmation. The operation ledger is retained for financial consistency. The migration does not create a ledger retention job.
- Undo covers individual transaction creates, edits and deletes from the originating session. Other domains continue to use their existing manual correction workflows.
- Language tests use scripted DeepSeek tool responses. Complex phrasing, unfamiliar OCR layouts and actual hosted provider behavior still need staging evaluation. The independent amount check only applies to amounts it can identify unambiguously. OCR fingerprints detect matching normalized text, and a materially different scan of the same receipt may require manual review.
- Financial reads stop with an error beyond the bounded scan size. A read-and-write request can commit successfully and report a separate error if its subsequent read fails.

## Verification

- `npm test` runs the planner and SSE fixtures and a disposable PGlite PostgreSQL integration test. The database test loads the baseline schema, applies the migration and exercises the same SQL RPC used in production with synthetic users.
- Coverage includes Indonesian shorthand, quantity totals, mixed income and expenses, missing or mismatched items, dates, corrections, ambiguous deletion, negation, hypotheticals, history truncation, receipt reconciliation, SSE fragmentation, rollback, retry replay, scoped confirmation, soft deletion, undo and unauthenticated access.
- Run `npm run typecheck`, `npm run lint` and `npm run build` alongside the tests. The test runner requires a Node.js version with native TypeScript stripping, such as Node 22.18 or newer.

Local verification passed with Node 26.15.1 and Next.js 16.2.9. All 16 automated tests passed, type checking and lint completed without findings, and the production build succeeded with placeholder Supabase configuration. A local production-server smoke test returned HTTP 200 for the landing page, HTTP 400 for malformed chat input, and HTTP 401 for anonymous chat and transaction API requests.
