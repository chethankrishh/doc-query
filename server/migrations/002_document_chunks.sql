ALTER TABLE documents
  ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  ADD COLUMN page_count integer CHECK (page_count IS NULL OR page_count > 0),
  ADD COLUMN embedding_model text,
  ADD COLUMN processed_at timestamptz,
  ADD COLUMN error_message text,
  ADD CONSTRAINT documents_id_user_id_unique UNIQUE (id, user_id);

CREATE TABLE document_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL,
  user_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  page_number integer NOT NULL CHECK (page_number > 0),
  chunk_index integer NOT NULL CHECK (chunk_index >= 0),
  content text NOT NULL CHECK (length(content) > 0),
  embedding vector(768) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT document_chunks_document_owner_fk
    FOREIGN KEY (document_id, user_id) REFERENCES documents(id, user_id) ON DELETE CASCADE,
  CONSTRAINT document_chunks_version_index_unique UNIQUE (document_id, version, chunk_index)
);

CREATE INDEX document_chunks_owner_doc_version_idx
  ON document_chunks (user_id, document_id, version);
CREATE INDEX document_chunks_embedding_hnsw_idx
  ON document_chunks USING hnsw (embedding vector_cosine_ops);

CREATE TABLE document_file_deletions (
  storage_key text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
