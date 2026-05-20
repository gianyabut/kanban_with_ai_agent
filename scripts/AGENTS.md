# Start and stop scripts

Cross-platform helpers to run the app in Docker from the repo root.

| Script | Platform |
|--------|----------|
| `start.sh` / `stop.sh` | macOS, Linux |
| `start.ps1` / `stop.ps1` | Windows PowerShell |
| `start.bat` / `stop.bat` | Windows Command Prompt |

All scripts run `docker compose` in the parent directory (`pm/`).

- **Start:** build image if needed, run container detached on port 8000
- **Stop:** `docker compose down`

**Copy static export to backend (local testing):** `copy-static.sh` / `copy-static.ps1`
