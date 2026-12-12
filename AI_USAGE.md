# AI usage log

## Tools used

- OpenAI Codex for workspace inspection, architecture planning, and Phase 1/2 implementation.
- Web research to check current framework release information and Gemini/Neon plan details.

## Main instructions

- Build Docquery incrementally as a TypeScript Next.js App Router frontend and TypeScript Express backend.
- Keep the implementation understandable, secure, and within a 48-hour MVP scope.
- Do not invent working features or AI behavior; verify claims against implemented code.

## Incorrect advice or generated code

During Phase 2, the first migration-runner draft used `import.meta.url` to locate SQL files while the server TypeScript project compiles as CommonJS. TypeScript caught this with TS1470 during typechecking. The runner now resolves the migration directory from the server workspace's current working directory, matching how the npm workspace script runs. The typecheck then passed.

When starting the API from its npm workspace, `dotenv/config` looked for `server/.env`, while setup instructions place `.env` at the repository root. The API failed before listening because `DATABASE_URL` and `JWT_SECRET` were missing. Startup now loads the root `.env` using a path derived from the server module location, then dynamically imports the app so environment validation runs afterward. Starting the dev API confirmed the fix: `/api/health` returns `200`; database readiness is still unavailable until PostgreSQL is configured.

During the follow-up login diagnosis, the API returned a generic 500 when PostgreSQL refused the localhost connection. The database error was confirmed as `ECONNREFUSED`; the API now maps common connection failures to a non-sensitive 503 message directing the developer to check PostgreSQL and `DATABASE_URL`.

When the user first configured `DATABASE_URL` and we ran the migration, it still reported both database and JWT variables missing. The migration entrypoint was resolving `.env` relative to `server/src/db` with one too few parent-directory segments, unlike the API entrypoint at `server/src`. I corrected the migration path to resolve to the repository root. An initial retry then reached PostgreSQL but was rejected with SQLSTATE `28P01`; no schema changes were applied at that point. After the user corrected the connection details, the migration applied successfully. I verified readiness, registration, login, the HTTP-only session cookie, authenticated session and document-list routes, logout, and rejection after logout. The disposable test account was deleted afterward.

During Phase 3, Codex implemented PDF extraction, page-local overlapping chunks, Gemini embedding batches, private file storage, owner-scoped document APIs, version-safe replacement, and deletion cleanup. Google GenAI/PDF.js APIs and Gemini model configuration were checked against their published documentation. The project owner does not yet have a Gemini API key, so I did not substitute fake vectors or claim that live embedding works. The embedding service returns a clear configuration error until the owner adds a key locally. TypeScript checks and production builds passed; API upload/embedding and end-to-end document scenarios remain to be exercised with a key and a real PDF.

During Phase 4, Codex implemented owner-filtered vector retrieval, query embeddings, JSON-constrained answer generation with validated source IDs, persisted conversations, and the responsive chat UI. Gemini generation model availability was checked against [Google's model documentation](https://ai.google.dev/gemini-api/docs/models). At that time the chat API and conversation ownership paths were exercised without a model key, so real embedding, answer-generation, citation, and abstention behavior remained unverified. The Phase 5 entry below records later live verification with synthetic documents.

During Phase 5, Codex added deterministic tests for page-local chunking and page attribution. The tests use synthetic text inputs only; they do not simulate Gemini or establish model answer quality. No new incorrect generated code or advice has been identified in this phase so far.

The first live embedding request then failed because the Gemini Developer API does not accept the `autoTruncate` option used in the SDK request (the option is available only in Vertex AI mode). The API error identified the unsupported field; I removed it from both document and query embedding requests. Live document and query embeddings then succeeded; the application still bounds chunk and question input length.

Live answer generation once returned a Gemini 503 stating that the model was experiencing high demand. I added bounded retries for transient generation 5xx responses and server-side status/type diagnostics that do not log model payloads or document text. The final live run then verified successful document processing, a grounded answer with a source citation, abstention with no citations, cross-user access rejection, replacement with version 2 and no old text in production retrieval, and deletion of the PDF, document metadata, chunks, and related conversation data. The temporary test accounts and documents were removed. The server uses a root/workspace-aware `.env` loader so source and compiled entrypoints find the same configuration.

After the owner reported Gemini quota errors, I checked Google's current rate-limit and pricing documentation. I changed the default generation model to `gemini-3.1-flash-lite`, an efficient model listed on the free tier, and changed embedding handling to avoid retrying 429 quota failures. The selected model and clearer quota guidance are now in the root `.env`, `.env.example`, and API responses. Free-tier limits remain account/project-specific and cannot be removed in application code; model calls with a paid-tier project may incur charges. No live call was made after this model switch because the active project had already returned quota exhaustion.

During the responsive frontend pass, Codex adjusted navigation wrapping, mobile chat-history sizing, touch target heights, long-message wrapping, and dynamic viewport sizing, and corrected the landing-page copy to match the implemented features. Typecheck and production build passed. A browser-based visual check at physical device widths was not available during this pass.

During the dashboard styling pass, Codex updated the workspace header, welcome panel, real document status metrics, and recent-document list while retaining the existing API data and actions. Client typecheck and production build passed; no browser screenshot test was available.

During the authentication-page styling pass, Codex refreshed the shared login/register layout for desktop and mobile, added an accessible show/hide password control, and clarified field and submit states without changing the authentication API. Client typecheck and production build passed; no browser screenshot test was available.

During the chat and workspace-header pass, the first shared-component imports used `.js` extensions, which TypeScript accepted but Next.js Turbopack could not resolve. The production build exposed the mismatch; changing the client imports to extensionless paths fixed it. The client typecheck and production build then passed.

In the account-menu follow-up, Codex moved the signed-in email and sign-out action into a user-icon dropdown shared by all workspace pages. The menu closes on outside click and Escape. A later polish added a higher stacking layer while open and short transitions that respect reduced-motion preferences. Client typecheck and production build passed; no browser interaction test was available.

For the chat-history follow-up, Codex added a delete control beside each saved conversation and an authenticated, user-scoped DELETE API endpoint. The database's existing conversation-to-message foreign key cascades deletion to its messages. Deleting the currently open chat returns the interface to a new conversation. Typecheck and production build passed; no live endpoint integration test was run.

For the document-management follow-up, Codex added client-side name search and sorting by newest, oldest, and alphabetical filename, plus a no-results state. This uses the already loaded document list and does not change API or database behavior. Client typecheck passed.
