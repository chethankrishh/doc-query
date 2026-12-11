# Docquery

Docquery is a document question-answering MVP. Users can upload PDFs, ask natural-language questions, and receive answers grounded in retrieved passages with source page citations.

The project is built incrementally for a 48-hour take-home assignment. It includes authentication, private PDF indexing, owner-scoped vector retrieval, and grounded chat. Synthetic-document scenarios have verified live Gemini processing, citations, abstention, ownership isolation, replacement, and deletion. Gemini still requires a valid API key, and the active project may hit free-tier quotas; see [AI_USAGE.md](AI_USAGE.md) for exactly what was verified.

## Technology stack

- **Frontend:** Next.js App Router, React, TypeScript, Tailwind CSS.
- **Backend:** Node.js, Express 5, TypeScript, REST APIs.
- **Database:** PostgreSQL with pgvector for metadata, chunks, and vector similarity search.
- **PDF extraction:** `pdfjs-dist`, extracting text one page at a time; basic column gaps are represented with separators. Complex tables and scanned PDFs may need OCR or manual correction.
- **AI:** Gemini API `gemini-embedding-001` embeddings at 768 dimensions and `gemini-3.1-flash-lite` for answers by default. Google currently lists both as available on its Free tier, but free usage still has project- and model-specific rate/token/daily limits. Check the active project's quota in AI Studio; selecting a free-tier model does not bypass exhausted limits or guarantee zero billing if the project is configured for paid usage ([pricing](https://ai.google.dev/gemini-api/docs/pricing), [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)).
- **File storage:** private server-side local storage in `server/storage/uploads` by default. Multi-instance deployment needs private object storage and durable volume configuration.

## Architecture

The `client/` and `server/` folders are separate npm workspaces. The browser calls REST endpoints in Express; API secrets and file storage remain on the server. Express routes delegate to controllers and services. Database access and retrieval are scoped to the authenticated user. The frontend does not connect directly to PostgreSQL or Gemini.

## Requirements

- Node.js 22.18 or newer (the current server runtime is Node.js 26).
- npm.
- PostgreSQL with the `vector` extension. The database role must be allowed to create the extension during the initial migration.
- A Gemini API key for document embedding and answer generation. Without one, PDF processing is reported as failed and chat asks return a configuration error until `GEMINI_API_KEY` is configured and the server is restarted.

## Setup

1. Copy `.env.example` to `.env` and set `DATABASE_URL` and a new random `JWT_SECRET` (at least 32 characters). Set `GEMINI_API_KEY` from Google AI Studio for real embedding and generation calls; never commit `.env`.
2. Copy `client/.env.example` to `client/.env.local` for the browser API URL.
3. Install dependencies from the repository root:

   ```bash
   npm install
   ```

4. Apply the database migration:

   ```bash
   npm run db:migrate
   ```

5. Start both applications:

   ```bash
   npm run dev
   ```

The frontend runs at `http://localhost:3000`; the API health route runs at `http://localhost:4000/api/health`. `/api/health/ready` checks database connectivity.

The development setup uses separate ports on `localhost`, which share the HTTP-only session cookie. For deployment, serve the frontend and API on the same host (typically with `/api` reverse-proxied to Express) so the browser cookie is visible to the Next.js route proxy as well as the API. Set `CLIENT_ORIGIN` to the browser application's exact origin.

Run either workspace separately with `npm run dev:client` or `npm run dev:server`. Run TypeScript checks with `npm run typecheck` and production builds with `npm run build` after installing dependencies. The API can start while PostgreSQL is unavailable so its liveness endpoint remains available; readiness and data endpoints still require the database.

Run the backend's chunking checks with `npm run test:server`. They use Node's built-in test runner and cover page attribution, page boundaries, overlap, and blank-page handling; they do not replace integration checks against PostgreSQL or live Gemini calls.

## Environment variables

| Variable | Used by | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Server | PostgreSQL connection string. |
| `JWT_SECRET` | Server | Random signing secret, at least 32 characters. |
| `JWT_EXPIRES_IN_SECONDS` | Server | Session duration; defaults to 86,400 seconds. |
| `CLIENT_ORIGIN` | Server | Exact allowed browser origin; defaults to `http://localhost:3000`. |
| `PORT` | Server | Express port; defaults to `4000`. |
| `GEMINI_API_KEY` | Server | Secret key used for embeddings and answer generation. Leave blank until available. |
| `GEMINI_EMBEDDING_MODEL` | Server | Embedding model; defaults to `gemini-embedding-001`. |
| `GEMINI_GENERATION_MODEL` | Server | Answer model; defaults to `gemini-3.1-flash-lite`. |
| `UPLOAD_DIR` | Server | Private local PDF directory; defaults to `./storage/uploads` relative to `server/`. |
| `MAX_UPLOAD_SIZE_MB` | Server | Per-file upload cap; defaults to `20` MB and allows up to `50`. |
| `NEXT_PUBLIC_API_URL` | Client | Express API base URL; defaults to `http://localhost:4000/api`. |

The root `.env.example` and `client/.env.example` list the supported settings. Keep actual keys and connection strings in ignored local environment files.

## RAG pipeline

1. Accept and validate a PDF upload.
2. Extract text by page and retain page and document metadata.
3. Split page text into overlapping, meaningful chunks.
4. Generate one embedding per chunk and persist it with its document and page references.
5. Embed a user's question and retrieve up to six most similar chunks from only that user's selected, ready documents and current document versions.
6. Send the question and bounded passages to Gemini with instructions to treat passages as untrusted evidence and abstain when they do not support an answer.
7. Validate the model's JSON answer and source IDs against the retrieved chunks, then return cited document names and page numbers. An empty or unverifiable citation set becomes a clear not-found response or safe error.

The full document is not sent with every question. Replaced document versions become active in one database transaction after extraction and embedding succeed; old chunks are deleted in that transaction and old files are removed through a durable cleanup outbox. Deletion cascades through chunks and metadata and queues the private file for removal. Failed replacements leave the previous version intact.

## Database design

- `users`: normalized unique email, bcrypt password hash, timestamps.
- `documents`: owner, display name, private storage key, file size, page count, processing status, active version, model and error metadata.
- `document_chunks`: owner and document foreign keys, version, page number, chunk order, text, and 768-dimensional embedding vector. An HNSW cosine index supports similarity retrieval.
- `document_file_deletions`: transactional cleanup outbox so database deletion/replacement can commit before retryable filesystem cleanup.
- `conversations` and `messages`: owner-scoped chat history and citation data. History access is filtered by owner; deleting a document removes conversations that selected it.

The migration runner applies sorted SQL files once and records them in `schema_migrations`. Foreign keys and deletion cascades remove related metadata. Every document read, replacement, deletion, conversation read, and retrieval query checks the authenticated owner; chunk rows carry the same owner ID and a composite foreign key. Retrieval also requires the active ready version.

## Security and privacy decisions

- Passwords are hashed with bcryptjs (bcrypt-compatible); the API issues short-lived JWTs in HTTP-only, same-site cookies and marks them secure in production.
- The Next.js proxy uses cookie presence only for an early page redirect. Express verifies JWT signature, algorithm, issuer, audience, and expiry on every protected API request.
- Login and registration share an IP rate limit. Password length is limited to bcrypt's 72-byte input limit.
- Chat generation is rate limited per authenticated user to 30 requests per 15 minutes.
- Gemini 429 quota responses are not automatically retried, avoiding repeated requests against an exhausted free-tier limit. Transient 5xx service errors still receive bounded retries.
- Unsafe auth/API requests must carry the configured frontend `Origin`, adding CSRF protection to the same-site cookie and credentialed CORS policy.
- Protected routes and ownership checks are enforced in Express and repeated in document list, retrieval, and deletion queries.
- Upload validation checks size, extension, MIME type, and PDF signature; files use server-generated names outside the public directory. Files stay in memory only up to the configured upload cap during synchronous processing.
- Secrets are server-only environment variables. Only explicitly public values use the `NEXT_PUBLIC_` prefix.
- Uploaded text is untrusted data: it will not be treated as system instructions.
- Free Gemini API tier data handling may differ from paid-tier terms. Do not upload sensitive documents to a free-tier integration.

## Trade-offs and MVP exclusions

- Local private file storage avoids a storage vendor during the take-home, but is not durable/shared storage for scaled deployment.
- PDF text extraction can preserve page references and text-based table rows but cannot reliably interpret every layout; OCR, image understanding, and table reconstruction are excluded initially.
- Processing is synchronous for the MVP. Embedding calls are batched and transient Gemini throttling/server errors are retried. A durable job queue, malware scanning, and large-scale concurrency controls are future work.
- No team sharing, billing, public links, or multi-provider model abstraction is planned for the 48-hour MVP.

## Biggest risks

- Gemini quota/model access can change or throttle during the demo.
- PDF text extraction quality varies, especially for scans and complex tables.
- Prompt injection in retrieved passages and weak retrieval can produce unsupported answers; bounded context, explicit untrusted-data instructions, abstention behavior, ownership checks, and scenario tests mitigate but do not eliminate this risk.
- Local file storage can be lost if the server filesystem is ephemeral.

## Development phases

1. Project setup and configuration (complete).
2. PostgreSQL schema, registration/login, and protected APIs (complete; requires a configured PostgreSQL instance).
3. PDF upload, extraction, chunking, embeddings, replacement, and deletion (implemented and exercised with a live Gemini key).
4. Owner-scoped retrieval, grounded chat, persistent conversation history, and chat UI (implemented and exercised with synthetic live scenarios).
5. Deterministic chunking checks and synthetic live Gemini RAG scenarios (complete; see AI_USAGE.md for coverage and provider limits).
6. Final submission review and documentation (complete).

## AI usage

See [AI_USAGE.md](AI_USAGE.md) for the tools and instructions used during development and any concrete mistakes found during review.
