import { pool } from "../db/pool.js";

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
}

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  created_at: Date;
}

function toUser(row: UserRow): UserRecord {
  return { id: row.id, email: row.email, passwordHash: row.password_hash, createdAt: row.created_at };
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const result = await pool.query<UserRow>(
    "SELECT id, email, password_hash, created_at FROM users WHERE email = $1",
    [email],
  );
  return result.rows[0] ? toUser(result.rows[0]) : null;
}

export async function createUser(email: string, passwordHash: string): Promise<UserRecord> {
  const result = await pool.query<UserRow>(
    `INSERT INTO users (email, password_hash)
     VALUES ($1, $2)
     RETURNING id, email, password_hash, created_at`,
    [email, passwordHash],
  );
  return toUser(result.rows[0]);
}
