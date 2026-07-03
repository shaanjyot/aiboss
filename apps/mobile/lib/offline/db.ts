import * as SQLite from "expo-sqlite";

const DB_NAME = "aiboss_offline.db";

let db: SQLite.SQLiteDatabase | null = null;

export async function getDatabase() {
  if (!db) {
    db = await SQLite.openDatabaseAsync(DB_NAME);
    await initSchema(db);
  }
  return db;
}

async function initSchema(database: SQLite.SQLiteDatabase) {
  await database.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS offline_transactions (
      id TEXT PRIMARY KEY NOT NULL,
      entity_type TEXT NOT NULL,
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      retry_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS offline_media (
      id TEXT PRIMARY KEY NOT NULL,
      local_uri TEXT NOT NULL,
      mime_type TEXT,
      upload_status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS offline_messages (
      id TEXT PRIMARY KEY NOT NULL,
      conversation_id TEXT,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sync_queue (
      id TEXT PRIMARY KEY NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      retry_count INTEGER NOT NULL DEFAULT 0,
      error_message TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

export async function queueOfflineTransaction(
  id: string,
  entityType: string,
  payload: Record<string, unknown>,
) {
  const database = await getDatabase();
  await database.runAsync(
    `INSERT INTO sync_queue (id, entity_type, entity_id, payload) VALUES (?, ?, ?, ?)`,
    [id, entityType, id, JSON.stringify(payload)],
  );
}

export async function getPendingSyncCount(): Promise<number> {
  const database = await getDatabase();
  const result = await database.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) as count FROM sync_queue WHERE status = 'pending'`,
  );
  return result?.count ?? 0;
}

export async function getPendingSyncItems() {
  const database = await getDatabase();
  return database.getAllAsync(
    `SELECT * FROM sync_queue WHERE status = 'pending' ORDER BY created_at ASC`,
  );
}

export async function markSynced(id: string) {
  const database = await getDatabase();
  await database.runAsync(
    `UPDATE sync_queue SET status = 'synced' WHERE id = ?`,
    [id],
  );
}
