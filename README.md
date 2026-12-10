# Docquery

Docquery is a document question-answering MVP. Users will be able to upload PDFs, ask natural-language questions, and receive answers grounded in retrieved passages with source page citations.

The project is being built incrementally for a 48-hour take-home assignment. This repository currently contains **Phase 1 setup only**: a Next.js frontend shell, an Express API health route, and workspace configuration. Authentication, persistence, uploads, embeddings, and chat are not implemented yet.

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
- PostgreSQL with the `vector` extension for the database phase.
- A Gemini API key for embedding and answer generation phases.

## Setup

1. Copy `.env.example` to `.env` for the backend configuration and set `DATABASE_URL`, `JWT_SECRET`, and `GEMINI_API_KEY` when those phases are implemented.
2. Copy `client/.env.example` to `client/.env.local` for the browser API URL.
3. Install dependencies from the repository root:

   ```bash
   npm install
   ```

4. Start both applications:

   ```bash
   npm run dev
   ```

The frontend runs at `http://localhost:3000`; the API health route runs at `http://localhost:4000/api/health`.

Run either workspace separately with `npm run dev:client` or `npm run dev:server`. Run TypeScript checks with `npm run typecheck` and production builds with `npm run build` after installing dependencies.

## Planned RAG pipeline

1. Accept and validate a PDF upload.
2. Extract text by page and retain page and document metadata.
3. Split page text into overlapping, meaningful chunks.
4. Generate one embedding per chunk and persist it with its document and page references.
5. Embed a user's question and retrieve the most similar chunks from only that user's active, ready documents.
6. Send the question and a bounded set of retrieved passages to Gemini with instructions to treat passages as untrusted evidence and to abstain when they do not support an answer.
7. Return the answer with citations linked to the retrieved documents and pages.

The full document is not sent with every question. Replaced document versions are only made active after processing succeeds; deletion removes database records and the private file.

## Planned data model

- `users`: email, password hash, timestamps.
- `documents`: owner, display name, private storage key, processing status, active version, page count, timestamps.
- `document_versions`: document, version number, processing state, checksum and metadata.
- `document_chunks`: version, page number, chunk order, text, embedding vector.
- `conversations` and `messages`: owner-scoped chat history and citation data.

Foreign keys and deletion cascades will remove related metadata. Retrieval queries will additionally join through the owning user and require the active ready version.

## Security and privacy decisions

- Passwords will be hashed with bcrypt; the API will issue JWTs in secure, HTTP-only cookies.
- Protected routes and ownership checks will be enforced in Express and repeated in document retrieval/deletion queries.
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

1. Project setup and configuration (current).
2. PostgreSQL schema, registration/login, and protected APIs.
3. PDF upload, extraction, chunking, embeddings, replacement, and deletion.
4. Owner-scoped retrieval and citation-grounded chat.
5. Dashboard, document management, and chat UI states.
6. End-to-end scenario verification and submission documentation.

## AI usage

See [AI_USAGE.md](AI_USAGE.md) for the tools and instructions used during development and any concrete mistakes found during review.
