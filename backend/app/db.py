import logging
import sqlite3
from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path

from app.config import get_database_path
from app.crypto import hash_password
from app.seed_data import MVP_USERNAME

logger = logging.getLogger(__name__)

# Schema v8 adds activity log table.
_SCHEMA_V8 = """
CREATE TABLE IF NOT EXISTS activity_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    username TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT,
    target_id TEXT,
    target_name TEXT,
    extra TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
"""

# Schema v7 adds card labels (JSON array).
_SCHEMA_V7_MIGRATION = "ALTER TABLE cards ADD COLUMN labels TEXT NOT NULL DEFAULT '[]'"

# Schema v6 adds card assignee.
_SCHEMA_V6_MIGRATION = "ALTER TABLE cards ADD COLUMN assignee TEXT"

# Schema v5 adds board membership for collaboration.
_SCHEMA_V5 = """
CREATE TABLE IF NOT EXISTS board_members (
    board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'editor' CHECK(role IN ('editor')),
    added_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (board_id, user_id)
);
"""

# Schema v4 adds a comments table.
_SCHEMA_V4 = """
CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id TEXT NOT NULL,
    board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    username TEXT NOT NULL,
    content TEXT NOT NULL CHECK(length(content) <= 2000),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
"""

# Schema v3 adds priority/due_date to cards and relaxes columns.UNIQUE(board_id,position).
_SCHEMA_V3 = """
CREATE TABLE IF NOT EXISTS schema_version (
    version INTEGER NOT NULL,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL DEFAULT '',
    is_admin INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS boards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL DEFAULT 'My Board',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS columns (
    id TEXT PRIMARY KEY,
    board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    position INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cards (
    id TEXT PRIMARY KEY,
    board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    column_id TEXT NOT NULL REFERENCES columns(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL,
    priority TEXT NOT NULL DEFAULT 'none',
    due_date TEXT
);
"""

CURRENT_SCHEMA_VERSION = 8


def _apply_migrations(conn: sqlite3.Connection, current_version: int) -> None:
    if current_version < 2:
        _migrate_v1_to_v2(conn)
    if current_version < 3:
        _migrate_v2_to_v3(conn)
    if current_version < 4:
        _migrate_v3_to_v4(conn)
    if current_version < 5:
        _migrate_v4_to_v5(conn)
    if current_version < 6:
        _migrate_v5_to_v6(conn)
    if current_version < 7:
        _migrate_v6_to_v7(conn)
    if current_version < 8:
        _migrate_v7_to_v8(conn)


def _migrate_v1_to_v2(conn: sqlite3.Connection) -> None:
    logger.info("Migrating schema from v1 to v2")
    # Add new columns to users (ignore if already exist)
    for ddl in [
        "ALTER TABLE users ADD COLUMN password_hash TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0",
    ]:
        try:
            conn.execute(ddl)
        except sqlite3.OperationalError:
            pass  # column already present

    # Rebuild boards table to remove UNIQUE(user_id) and add name column.
    conn.execute("PRAGMA foreign_keys = OFF")
    conn.execute("""
        CREATE TABLE IF NOT EXISTS boards_v2 (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            name TEXT NOT NULL DEFAULT 'My Board',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
    """)
    conn.execute("""
        INSERT OR IGNORE INTO boards_v2 (id, user_id, name, created_at)
        SELECT id, user_id, 'My Board', created_at FROM boards
    """)
    conn.execute("DROP TABLE IF EXISTS boards")
    conn.execute("ALTER TABLE boards_v2 RENAME TO boards")
    conn.execute("PRAGMA foreign_keys = ON")
    logger.info("Schema migration v1→v2 complete")


def _migrate_v2_to_v3(conn: sqlite3.Connection) -> None:
    logger.info("Migrating schema from v2 to v3")
    for ddl in [
        "ALTER TABLE cards ADD COLUMN priority TEXT NOT NULL DEFAULT 'none'",
        "ALTER TABLE cards ADD COLUMN due_date TEXT",
    ]:
        try:
            conn.execute(ddl)
        except sqlite3.OperationalError:
            pass  # column already present
    logger.info("Schema migration v2→v3 complete")


def _migrate_v3_to_v4(conn: sqlite3.Connection) -> None:
    logger.info("Migrating schema from v3 to v4")
    conn.executescript(_SCHEMA_V4)
    logger.info("Schema migration v3→v4 complete")


def _migrate_v4_to_v5(conn: sqlite3.Connection) -> None:
    logger.info("Migrating schema from v4 to v5")
    conn.executescript(_SCHEMA_V5)
    logger.info("Schema migration v4→v5 complete")


def _migrate_v5_to_v6(conn: sqlite3.Connection) -> None:
    logger.info("Migrating schema from v5 to v6")
    try:
        conn.execute(_SCHEMA_V6_MIGRATION)
    except sqlite3.OperationalError:
        pass  # column already present
    logger.info("Schema migration v5→v6 complete")


def _migrate_v6_to_v7(conn: sqlite3.Connection) -> None:
    logger.info("Migrating schema from v6 to v7")
    try:
        conn.execute(_SCHEMA_V7_MIGRATION)
    except sqlite3.OperationalError:
        pass  # column already present
    logger.info("Schema migration v6→v7 complete")


def _migrate_v7_to_v8(conn: sqlite3.Connection) -> None:
    logger.info("Migrating schema from v7 to v8")
    conn.executescript(_SCHEMA_V8)
    logger.info("Schema migration v7→v8 complete")


def init_db(path: str | None = None, mvp_password: str | None = None) -> None:
    from app.auth import MVP_PASSWORD as _MVP_PASSWORD  # avoid top-level circular import

    db_path = path or get_database_path()
    Path(db_path).parent.mkdir(parents=True, exist_ok=True)

    with connect(db_path) as conn:
        conn.executescript(_SCHEMA_V3)
        conn.executescript(_SCHEMA_V4)
        conn.executescript(_SCHEMA_V5)
        for migration in [_SCHEMA_V6_MIGRATION, _SCHEMA_V7_MIGRATION]:
            try:
                conn.execute(migration)
            except sqlite3.OperationalError:
                pass  # column already present
        conn.executescript(_SCHEMA_V8)

        # Determine current schema version and run any needed migrations.
        row = conn.execute("SELECT MAX(version) FROM schema_version").fetchone()
        db_version = int(row[0]) if row[0] is not None else 0
        if db_version < CURRENT_SCHEMA_VERSION:
            if db_version > 0:
                _apply_migrations(conn, db_version)
            conn.execute(
                "INSERT INTO schema_version (version) VALUES (?)",
                (CURRENT_SCHEMA_VERSION,),
            )

        # Seed the MVP user with a hashed password.
        password = mvp_password or _MVP_PASSWORD
        password_hash = hash_password(password)
        conn.execute(
            """
            INSERT OR IGNORE INTO users (username, password_hash, is_admin)
            VALUES (?, ?, 1)
            """,
            (MVP_USERNAME, password_hash),
        )
        # If the user already exists but has no password hash, set it now.
        conn.execute(
            """
            UPDATE users SET password_hash = ?, is_admin = 1
            WHERE username = ? AND password_hash = ''
            """,
            (password_hash, MVP_USERNAME),
        )
        conn.commit()

    logger.debug("Database initialised at %s", db_path)


@contextmanager
def connect(path: str | None = None) -> Generator[sqlite3.Connection]:
    conn = sqlite3.connect(path or get_database_path())
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
    finally:
        conn.close()
