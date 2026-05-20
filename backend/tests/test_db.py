from app.db import connect, init_db
from app.seed_data import MVP_USERNAME


def test_init_db_creates_seed_user(isolated_database) -> None:
    with connect() as conn:
        row = conn.execute(
            "SELECT username FROM users WHERE username = ?", (MVP_USERNAME,)
        ).fetchone()
        assert row is not None
        assert row["username"] == MVP_USERNAME
