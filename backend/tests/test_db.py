from app.crypto import verify_password
from app.db import connect, init_db
from app.seed_data import MVP_USERNAME


def test_init_db_creates_seed_user(isolated_database) -> None:
    with connect() as conn:
        row = conn.execute(
            "SELECT username, password_hash FROM users WHERE username = ?", (MVP_USERNAME,)
        ).fetchone()
        assert row is not None
        assert row["username"] == MVP_USERNAME
        assert row["password_hash"] != ""


def test_seed_user_password_is_correct(isolated_database) -> None:
    with connect() as conn:
        row = conn.execute(
            "SELECT password_hash FROM users WHERE username = ?", (MVP_USERNAME,)
        ).fetchone()
        assert verify_password("password", row["password_hash"])


def test_init_db_idempotent(tmp_path) -> None:
    path = str(tmp_path / "idempotent.db")
    init_db(path)
    init_db(path)  # second call should not raise
    with connect(path) as conn:
        count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        assert count == 1  # only one MVP user
