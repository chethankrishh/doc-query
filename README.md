# Docquery

Docquery is a document question-answering MVP. Users will be able to upload PDFs, ask natural-language questions, and receive answers grounded in retrieved passages with source page citations.

The project is being built incrementally for a 48-hour take-home assignment. Phase 1 setup and Phase 2 authentication are implemented. The app currently supports account registration, login/logout, a protected dashboard, PostgreSQL migrations, and an owner-scoped document list endpoint. PDF uploads, embeddings, and chat are not implemented yet.

## Planned stack

- **Frontend:** Next.js App Router, React, TypeScript, Tailwind CSS.
- **Backend:** Node.js, Express 5, TypeScript, REST APIs.
- **Database:** PostgreSQL with pgvector for metadata, chunks, and vector similarity search.
- **PDF extraction:** `pdfjs-dist` (planned; page-aware text extraction; complex tables and scanned PDFs may require OCR or manual correction).
- **AI:** Gemini API for text embeddings and grounded answer generation. Model names are environment-configurable. Quotas and model availability can change; verify them in Google AI Studio before a demo.
- **File storage:** private server-side local storage in the MVP. Multi-instance deployment needs private object storage and durable volume configuration.

## Architecture

The `client/` and `server/` folders are separate npm workspaces. The browser calls REST endpoints in Express; API secrets and file storage remain on the server. Express routes will delegate to controllers and services. Database access and retrieval will be scoped to the authenticated user. The frontend will not connect directly to PostgreSQL or Gemini.

## Requirements

- Node.js 22.18 or newer (the current server runtime is Node.js 26).
- npm.
- PostgreSQL with the `vector` extension. The database role must be allowed to create the extension during the initial migration.
- A Gemini API key for embedding and answer generation phases.

## Setup

1. Copy `.env.example` to `.env` and set `DATABASE_URL` and a new random `JWT_SECRET` (at least 32 characters). Set the Gemini key when the RAG phase is implemented.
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

## Planned RAG pipeline

1. Accept and validate a PDF upload.
2. Extract text by page and retain page and document metadata.
3. Split page text into overlapping, meaningful chunks.
4. Generate one embedding per chunk and persist it with its document and page references.
5. Embed a user's question and retrieve the most similar chunks from only that user's active, ready documents.
6. Send the question and a bounded set of retrieved passages to Gemini with instructions to treat passages as untrusted evidence and to abstain when they do not support an answer.
7. Return the answer with citations linked to the retrieved documents and pages.

The full document is not sent with every question. Replaced document versions are only made active after processing succeeds; deletion removes database records and the private file.

## Database design

- `users`: normalized unique email, bcrypt password hash, timestamps.
- `documents`: owner, display name, private storage key, processing status, timestamps. The table is created now and becomes active when uploads are implemented.
- `document_versions`: document, version number, processing state, checksum and metadata.
- `document_chunks`: version, page number, chunk order, text, embedding vector.
- `conversations` and `messages`: owner-scoped chat history and citation data.

The migration runner applies sorted SQL files once and records them in `schema_migrations`. Foreign keys and deletion cascades remove related metadata. Document list and future retrieval/deletion queries are scoped by the authenticated user; retrieval will additionally require the active ready version.

## Security and privacy decisions

- Passwords are hashed with bcryptjs (bcrypt-compatible); the API issues short-lived JWTs in HTTP-only, same-site cookies and marks them secure in production.
- The Next.js proxy uses cookie presence only for an early page redirect. Express verifies JWT signature, algorithm, issuer, audience, and expiry on every protected API request.
- Login and registration share an IP rate limit. Password length is limited to bcrypt's 72-byte input limit.
- Unsafe auth/API requests must carry the configured frontend `Origin`, adding CSRF protection to the same-site cookie and credentialed CORS policy.
- Protected routes and ownership checks are enforced in Express and repeated in document list, retrieval, and deletion queries.
- Upload validation will check size, extension, MIME type, and PDF signature; stored files will use server-generated names outside the public directory.
- Secrets are server-only environment variables. Only explicitly public values use the `NEXT_PUBLIC_` prefix.
- Uploaded text is untrusted data: it will not be treated as system instructions.
- Free Gemini API tier data handling may differ from paid-tier terms. Do not upload sensitive documents to a free-tier integration.

## Trade-offs and MVP exclusions

- Local private file storage avoids a storage vendor during the take-home, but is not durable/shared storage for scaled deployment.
- PDF text extraction can preserve page references and text-based table rows but cannot reliably interpret every layout; OCR, image understanding, and table reconstruction are excluded initially.
- Processing is synchronous for the MVP. A durable job queue, retries, malware scanning, and large-scale concurrency controls are future work.
- No team sharing, billing, public links, or multi-provider model abstraction is planned for the 48-hour MVP.

## Biggest risks

- Gemini quota/model access can change or throttle during the demo.
- PDF text extraction quality varies, especially for scans and complex tables.
- Prompt injection in retrieved passages and weak retrieval can produce unsupported answers; bounded context, explicit untrusted-data instructions, abstention behavior, ownership checks, and scenario tests mitigate but do not eliminate this risk.
- Local file storage can be lost if the server filesystem is ephemeral.

## Development phases

1. Project setup and configuration (complete).
2. PostgreSQL schema, registration/login, and protected APIs (complete; database-backed flows need a configured PostgreSQL instance to run).
3. PDF upload, extraction, chunking, embeddings, replacement, and deletion.
4. Owner-scoped retrieval and citation-grounded chat.
5. Dashboard, document management, and chat UI states.
6. End-to-end scenario verification and submission documentation.

## AI usage

See [AI_USAGE.md](AI_USAGE.md) for the tools and instructions used during development and any concrete mistakes found during review.
