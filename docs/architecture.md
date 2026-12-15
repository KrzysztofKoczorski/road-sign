# Architektura — stan MVP

```mermaid
flowchart TD
    A[Python AI Engine] -->|ONNX lub LiteRT po walidacji| B[Model na Androidzie]
    C[Kamera telefonu] --> B
    B --> D[Detekcje i deduplikacja]
    E[GPS i czas] --> D
    D --> F[SQLite i zdjęcia znaków]
    F --> G[Rejestr, mapa punktów, weryfikacja, eksport CSV]
    F -. opcjonalna synchronizacja .-> H[FastAPI]
    H --> I[PostgreSQL]
```

## Podział odpowiedzialności

**AI Engine:** dane i anotacje, prototyp offline z MP4, trening i ewaluacja, eksport modelu, opis wejść/wyjść oraz benchmark. Nie jest wymaganym serwerem dla telefonu.

**Mobile:** sesja przejazdu, lokalny model, natywne przetwarzanie klatek, śledzenie/deduplikacja, czas i GPS, rejestr SQLite. Przeniesienie algorytmów Python poza sam model to odrębne zadanie. Nie wysyłamy klatek przez główny wątek JS bez pomiarów wydajności.

**API:** opcjonalne rozszerzenie do synchronizacji wyników, archiwalnej analizy i centralnego rejestru. Nie znajduje się na krytycznej ścieżce detekcji. REST v1, health i readiness, PostgreSQL v1 oraz trwałe pliki zdjęć.

## Decyzje startowe

- Android-first; React Native + Expo development build. Expo Go nie wystarczy do przyszłej integracji niestandardowego modułu inferencji.
- Expo SDK 54 / React Native 0.81 / React 19.1 jako konserwatywny punkt startowy; nie jest to deklaracja zgodności przyszłego silnika AI. Przed dodaniem VisionCamera i ONNX/LiteRT sprawdzić macierz kompatybilności, licencje i ewentualnie zaktualizować SDK.
- Python 3.11, oddzielne projekty instalowalne i środowiska, bez Nx oraz kolejki zadań na tym etapie.
- Lokalna baza telefonu: SQLite. PostgreSQL wyłącznie jako opcjonalna baza backendu.
- Wybór ONNX Runtime Mobile albo LiteRT po benchmarku na rzeczywistym smartfonie. YOLO jest kandydatem, nie wytrenowanym modelem ani ostatecznie wybraną licencją.
- Przed finalnym wyborem camera pipeline: test rozdzielczości, czasu inferencji, przepływu klatek i temperatury; cel karty projektu to >=10 analizowanych klatek/s i 30 min pracy offline; obecny okresowy pipeline nie ma potwierdzonych takich wyników.
- Rejestr obserwacji używa czasu klatki i zsynchronizowanej próbki GPS. Współrzędne są pozycją telefonu; dokumentujemy dokładność i brak sygnału.
- Backend można rozbudować o idempotentne przesyłanie zdarzeń i wycinków znaków po powrocie sieci. Zaimplementowano jednokierunkową kolejkę Mobile → Backend w SQLite v3, idempotencję, rewizje, retry i upload zdjęć. DEMO pozostaje lokalne.

## Historyczna kolejność rozwoju

1. Prototyp analizy MP4 i dane testowe.
2. Eksport modelu, wczesny benchmark na fizycznym Androidzie.
3. Kamera, lokalna inferencja, GPS, deduplikacja i SQLite.
4. Weryfikacja, eksport CSV i testy offline.
5. Opcjonalne API synchronizacji i centralna ewidencja, po uzgodnieniu zakresu.

## Wydanie
Schemat punktów offline wykorzystuje współrzędne obserwacji i SVG, nie podkład drogowy. Brak modelu nie blokuje DEMO. Status testów i ograniczenia: [walidacja](validation-report.md), [ograniczenia](known-limitations.md).
