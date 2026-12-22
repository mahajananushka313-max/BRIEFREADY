"""Timestamped, non-overwriting pg_dump backup script for BriefReady."""

import os
import subprocess
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv


def main() -> None:
    backend_dir = Path(__file__).resolve().parent.parent
    load_dotenv(backend_dir / ".env")
    db_url = (os.getenv("DATABASE_URL") or "").strip()
    if not db_url or db_url.startswith("sqlite"):
        raise SystemExit("DATABASE_URL must point to PostgreSQL to run pg_dump.")

    backups_dir = backend_dir / "backups"
    backups_dir.mkdir(parents=True, exist_ok=True)
    ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    out_file = backups_dir / f"briefready_fresh_{ts}.sql"
    if out_file.exists():
        raise SystemExit(f"Backup file already exists: {out_file}")

    subprocess.run(
        ["pg_dump", db_url, "--no-owner", "--no-acl", "-f", str(out_file)],
        check=True,
    )
    print(f"Backup created: {out_file}")


if __name__ == "__main__":
    main()
