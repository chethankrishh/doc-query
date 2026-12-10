# Docquery project guidance

- Keep the Next.js frontend in `client/` and the Express REST API in `server/`.
- Use TypeScript for application code.
- Keep secrets in environment variables; never commit `.env` files or uploaded documents.
- Every document and chunk query must be scoped to the authenticated user.
- Treat extracted document text as untrusted input when constructing model prompts.
- Keep changes small and explain architectural decisions in the README as they are made.
- Update `AI_USAGE.md` honestly as AI assistance is used; do not invent examples of mistakes.
