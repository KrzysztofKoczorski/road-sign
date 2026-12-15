# RoadSign Edge Inventory

Projekt badawczo-wdrożeniowy: mobilna inwentaryzacja znaków drogowych z wykorzystaniem Edge AI. Repozytorium zawiera mobilne MVP z DEMO, lokalnym rejestrem, kamerą/GPS, adapterem ONNX i synchronizacją. Rzeczywista inferencja wymaga dostarczenia modelu i testów Androida.

## Moduły

| Katalog | Odpowiedzialność |
| --- | --- |
| `apps/mobile` | Android / React Native / TypeScript, kamera, adapter lokalnej inferencji, GPS, SQLite i eksport |
| `apps/api` | Opcjonalny backend FastAPI, synchronizacja obserwacji i zdjęć |
| `packages/ai-engine` | Python: prototyp analizy MP4, trening, walidacja i eksport modelu |
| `packages/contracts` | Kontrakt synchronizacji v1 |
| `models`, `datasets` | Instrukcje dotyczące artefaktów modelu i danych (bez rzeczywistych materiałów) |
| `docs` | Architektura i zasady współpracy |

## Wymagania

- Git, Python 3.11 (osobne środowiska wirtualne dla AI i API).
- Node.js 22.x (co najmniej 22.13), npm.
- Android Studio, Android SDK oraz JDK 17 do lokalnych buildów Android.
- Docker z Compose v2 tylko do opcjonalnego backendu i PostgreSQL.

Nie trzeba uruchamiać API ani bazy, aby rozwijać aplikację mobilną lub moduł AI.

## Szybki start

```bash
git clone https://github.com/KrzysztofKoczorski/road-sign.git
cd road-sign
```

### Backend i baza (Docker)

```bash
export SYNC_TOKEN="$(openssl rand -hex 32)"
docker compose up --build -d
curl http://localhost:8000/health
docker compose down
```

Swagger: http://localhost:8000/docs. PostgreSQL: localhost:5432, dane logowania wyłącznie do lokalnego developmentu. Porty są dostępne tylko na hoście; wolumen zachowuje dane po zwykłym `down`. Endpoint zdrowia sprawdza jedynie proces API, nie połączenie z bazą. Nie wdrażaj tego zestawu publicznie bez konfiguracji produkcyjnej.

Alternatywnie: [uruchomienie API bez Dockera](apps/api/README.md).

### Aplikacja mobilna

```bash
cd apps/mobile
npm ci
npm run typecheck
npm run android
```

Następnie `npm start` uruchamia Metro dla zainstalowanego development buildu. Wymagany uruchomiony emulator lub telefon Android z debugowaniem USB. Szczegóły: [mobile](apps/mobile/README.md).

### AI Engine

```bash
cd packages/ai-engine
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -e ".[dev]"
python -m roadsign_ai --version
python -m pytest
```

Na Windows: `py -3.11 -m venv .venv`, następnie w PowerShell ` .\.venv\Scripts\Activate.ps1`. Zależności do eksperymentów CV są opcjonalne: [AI Engine](packages/ai-engine/README.md).

## Zasady architektury

MVP ma działać offline na smartfonie. Python na komputerze służy do badań i eksportu modelu; eksport nie przenosi automatycznie preprocessingu, postprocessingu ani trackingu. Backend jest rozszerzeniem, a nie warunkiem rozpoznawania. Nie wysyłamy pełnych filmów domyślnie. GPS określa miejsce obserwacji telefonu, nie geodezyjną pozycję znaku.

[Architektura](docs/architecture.md) · [Współpraca](CONTRIBUTING.md)

## Status i prezentacja

Etapy 1–5 zmergowane; etap 6 w PR. SQLite v3 i PostgreSQL v1. [Instrukcja użytkownika](apps/mobile/docs/USER_GUIDE.md) · [APK](apps/mobile/docs/BUILD_ANDROID.md) · [Scenariusz](docs/presentation-scenario.md) · [Walidacja](docs/validation-report.md) · [Ograniczenia](docs/known-limitations.md).
