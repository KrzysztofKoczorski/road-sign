# Kontrakt synchronizacji v1

Źródło prawdy: modele Pydantic w apps/api/src/roadsign_api/schemas.py oraz generowany przez FastAPI /openapi.json. Mobilne mapowanie jest w apps/mobile/src/data/repositories/syncRepository.ts.

Adres bazowy: /api/v1/installations/{installation_id}. Installation ID to stabilny UUID instalacji zapisany w SQLite. Identyfikatory sesji i obserwacji zachowują dotychczasową postać; namespace instalacji zapewnia unikalność. Wszystkie daty ISO 8601 ze strefą czasową, normalizowane do UTC. Wersja rekordu revision to dodatnia liczba całkowita. Zwracany ACK: {accepted: true, id, revision} po zatwierdzeniu transakcji. Konflikt: 409; błędy walidacji: 422; błędy dostępu: 401/503; brak zależności: 404.

## Sesja

PUT /sessions/{id}; GET /sessions i GET /sessions/{id}.
id, name, mode (demo/live), status (active/paused/completed/cancelled), startedAt, finishedAt (nullable), durationSeconds (s), distanceKm (km), createdAt, updatedAt, revision. Obserwacje nie są zagnieżdżone.

## Obserwacja

PUT /observations/{id}; GET /observations?sessionId=...
id, sessionId, signCode, signName, category (warning/prohibition/mandatory/information), value, confidence (0–1), detectedAt, latitude/longitude (oba null lub stopnie), verificationStatus (pending/confirmed/rejected), source (simulation/edge-ai), notes, corrected, createdAt, updatedAt, modelVersion, modelClassId, gpsAccuracyMeters (m), gpsTimestamp, gpsStatus (missing/stale/low-accuracy/ready), boundingBox (x,y,width,height w zakresie 0–1), imageSource (camera/manual), hasImage, revision. Pola opcjonalne mogą być pominięte lub null zgodnie z OpenAPI. Pozycja dotyczy telefonu/detekcji, nie gwarantowanej pozycji znaku. Źródło i pierwotna pewność są niezmienne.

## Zdjęcie

PUT /observations/{id}/image?revision=N, multipart z polem image; DELETE ten sam URL; GET /observations/{id}/image. Rewizja musi odpowiadać bieżącej rewizji metadanych. hasImage to stan docelowy, a imageRevision/imageAvailable w GET listy obserwacji opisują stan pliku na serwerze. Ponowny upload identycznej treści w tej samej rewizji jest idempotentny (SHA-256).

Mobilny MVP wysyła wyłącznie sesje LIVE po zakończeniu/anulowaniu; DEMO nigdy nie trafia do kolejki. Backend zachowuje oznaczenia źródła, także w testach z jawnie fikcyjnymi danymi. Brak synchronizacji dwukierunkowej i rozwiązywania konfliktów wielu urządzeń.

## Weryfikacja wydania
CI etapu 5 potwierdził testy API i PostgreSQL; pełna synchronizacja Mobile → Backend i natywny upload zdjęć na Androidzie nadal wymagają testu na urządzeniu. Kontrakt v1 pozostaje bez zmian.
