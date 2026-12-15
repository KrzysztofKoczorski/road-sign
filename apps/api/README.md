# API (FastAPI) — synchronizacja v1

Backend jest opcjonalny dla lokalnej inwentaryzacji. PostgreSQL przechowuje metadane; obrazy przechowuje trwały katalog. Uruchom z katalogu głównego:

```bash
export SYNC_TOKEN="$(openssl rand -hex 32)"
docker compose up --build -d
curl http://127.0.0.1:8000/health
curl http://127.0.0.1:8000/ready
```

Zachowaj token na czas testu i wprowadź go w Ustawieniach aplikacji. Domyślna publikacja portów ograniczona do loopback. Na telefonie USB użyj adb reverse tcp:8000 tcp:8000. Dla zaufanej sieci Wi-Fi ustaw API_BIND_ADDRESS na konkretny lokalny adres IP, ogranicz zaporę i używaj tokenu. HTTP wyłącznie w trybie developerskim; na zewnątrz HTTPS z reverse proxy i silnym tokenem. Nie publikuj portu PostgreSQL. Opcja ALLOW_INSECURE_LOCAL_SYNC=1 jest tylko do świadomego testu na loopback z fikcyjnymi danymi. Nie używaj jej poza loopback.

Migracje są uruchamiane przed Uvicorn przez Dockerfile, wersja 1 z tabelą schema_migrations i blokadą transakcyjną. Wolumeny postgres_data i observation_images przetrwają restart; nie uruchamiaj docker compose down -v na danych, które chcesz zachować.

## Uruchomienie bez Dockera

```bash
cd apps/api
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -e ".[dev]"
# Ustaw DATABASE_URL, SYNC_TOKEN i IMAGE_DIRECTORY (patrz .env.example).
python -m roadsign_api.database
uvicorn roadsign_api.main:app --reload
python -m pytest
```

Ustaw TEST_DATABASE_URL na **oddzielną, testową bazę PostgreSQL**, aby włączyć testy integracyjne (bez tej zmiennej są pomijane). CI używa osobnego kontenera PostgreSQL, a dodatkowy smoke test uruchamia pełny Docker Compose i weryfikuje prawdziwe HTTP, idempotencję, SQL, zapis zdjęcia oraz restart API. Sprzątanie wolumenów dotyczy wyłącznie izolowanego runnera CI. Testy tworzą fikcyjne rekordy z unikalną instalacją; nie uruchamiaj ich na bazie produkcyjnej.

## Kontrakt i bezpieczeństwo

- GET /health: liveness procesu; GET /ready: rzeczywisty SELECT w PostgreSQL oraz schemat v1.
- /docs i /openapi.json: kontrakt Pydantic, źródło prawdy.
- /api/v1/installations/{installation_id}/sessions oraz /observations: odczyt i idempotentne PUT z revision.
- /observations/{id}/image: PUT multipart (pole image), DELETE z revision, GET binarny; maksymalnie 15 MB, JPEG/PNG/WebP.

Model dostępu MVP: **jeden zaufany zespół, wspólny token**. Installation ID nie jest sekretem. Klucze złożone izolują identyfikatory instalacji logicznie, ale token daje dostęp do całego środowiska; nie jest to izolacja uprawnień użytkowników. Nie stosować do publicznego wielodostępowego wdrożenia. Ogranicz rozmiar żądania na reverse proxy; aplikacja sprawdza długość pliku i format po parsowaniu multipart.

Starsza rewizja lub inna treść pod identyczną rewizją daje 409. Sukces po zatwierdzeniu transakcji. Zdjęcie ma własne potwierdzenie rewizji, dane i pliki nie są automatycznie usuwane po błędzie. Nieusunięte pliki po awarii procesu/niejednoznacznym wyniku zapisu wymagają okresowego ręcznego sprzątania z weryfikacją referencji w DB. Nie ma globalnego endpointu usuwającego dane.

Zobacz [kontrakt](../../packages/contracts/README.md) i [synchronizację mobilną](../mobile/docs/SYNCHRONIZATION.md).

## Weryfikacja wydania
CI etapu 5 potwierdził testy API i PostgreSQL; pełna synchronizacja Mobile → Backend i natywny upload zdjęć na Androidzie nadal wymagają testu na urządzeniu. Kontrakt v1 pozostaje bez zmian.
