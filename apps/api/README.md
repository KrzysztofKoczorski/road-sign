# API (FastAPI)

Opcjonalny backend. Nie jest wymagany do lokalnej detekcji na Androidzie.

```bash
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -e ".[dev]"
uvicorn roadsign_api.main:app --reload
python -m pytest
```

Windows: użyj `py -3.11` do utworzenia środowiska i aktywuj je przez PowerShell (`.\.venv\Scripts\Activate.ps1`).

- GET /health — liveness procesu.
- /docs — Swagger UI.
- /openapi.json — wygenerowany opis obecnego API.

Docker Compose w katalogu głównym uruchamia API i osobny PostgreSQL. Schemat bazy, połączenie z PostgreSQL, migracje, auth, synchronizacja, upload i analiza archiwalna są poza tym PR. DATABASE_URL w Compose to przygotowanie pod przyszłe zadanie; API na razie go nie używa. Przed implementacją uzgodnić kontrakty i retencję danych.
