# RoadSign — aplikacja mobilna (Android)

Expo SDK 54, React Native 0.81.5, TypeScript strict, Expo Router, Paper i Lucide. Etap 4 rozwija lokalny rejestr o kamerę, GPS i kandydat integracji ONNX. Brak zweryfikowanego modelu oraz testu natywnego. Aplikacja nie wymaga API, bazy ani modelu. Patrz [roadmapa](ROADMAP.md).

## Wymagania i pierwsze uruchomienie

Node 22.x (>=22.13, <23), npm, JDK 17, Android Studio i Android SDK zgodny z SDK 54, platform-tools/adb w PATH. Skonfiguruj ANDROID_HOME i zaakceptuj licencje Android SDK.

```bash
cd apps/mobile
npm install
npx expo install --fix
npm run typecheck
npm test
npm run expo:check
npm run expo:config
npm run android:bundle
```

Lockfile jest wersjonowany; do odtwarzalnych instalacji używaj `npm ci`. Nie używaj `--force` ani `--legacy-peer-deps` do maskowania konfliktów. Jeżeli zależności zmienią się po `expo install --fix`, ponów wszystkie kontrole.

## Telefon Android (USB) lub emulator

1. Na telefonie włącz opcje programistyczne oraz debugowanie USB i zaakceptuj klucz komputera. Alternatywnie uruchom emulator w Android Studio.
2. Sprawdź `adb devices` — urządzenie powinno mieć stan `device`.
3. W `apps/mobile` wykonaj `npm run android` (generuje natywne pliki, buduje, instaluje i uruchamia Metro). W razie wielu urządzeń: `npm run android -- --device`.
4. Kolejne sesje: `npm start`; w razie potrzeby `adb reverse tcp:8081 tcp:8081` dla Metro przez USB. Otwórz zainstalowany development client. Fast Refresh aktualizuje kod JS/TS po zapisaniu pliku. Zmiana zależności natywnej lub konfiguracji Expo wymaga ponownego buildu.

Expo Go nie jest docelowym środowiskiem ze względu na planowane moduły natywne AI. Development build można stworzyć lokalnie bez EAS i bez konta Expo.

## Opcjonalny backend

Domyślnie pozostaw `EXPO_PUBLIC_API_URL` puste. Aby sprawdzić backend, w katalogu głównym repozytorium wykonaj `docker compose up --build -d` i `curl http://localhost:8000/health`. Następnie skopiuj `apps/mobile/.env.example` do `apps/mobile/.env` i wpisz jeden adres:

| Środowisko | EXPO_PUBLIC_API_URL |
| --- | --- |
| Emulator Android | http://10.0.2.2:8000 |
| Telefon przez USB | http://127.0.0.1:8000 |
| Telefon przez Wi-Fi | http://ADRES_IP_KOMPUTERA:8000 (tylko development) |

Dla USB uruchom na komputerze `adb reverse tcp:8000 tcp:8000`. Dla Wi-Fi użyj zaufanej sieci lokalnej i ustaw API_BIND_ADDRESS na adres LAN komputera, z ograniczeniem zapory do zaufanych urządzeń. Następnie odtwórz usługę API poleceniem `docker compose up -d api`. Nie udostępniaj portu PostgreSQL. Po testach przywróć ustawienia lokalne. Nie commituj tej zmiany.

Po zmianie .env zrestartuj Metro. W Ustawieniach sprawdź status endpointu /ready (API i baza). Aplikacja ma timeout 4 s i nie blokuje nawigacji. HTTP jest dopuszczane przez klienta wyłącznie w trybie deweloperskim; jeśli debugowy Android blokuje cleartext, sprawdź manifest debug i użyj HTTPS lub konfiguracji ograniczonej do wariantu debug. Nie włączaj cleartext w głównym manifeście ani w release. W preview/production stosuj HTTPS. EXPO_PUBLIC_* jest publiczne — bez sekretów.

## Samodzielny APK

Profile EAS są w eas.json. Jeżeli zespół zdecyduje się na EAS, skonfiguruj konto/projekt zgodnie z dokumentacją Expo, a następnie uruchom `npx eas-cli build --platform android --profile preview`. Profil preview generuje APK z własnym bundlem, bez Metro. Profil development służy do development clienta, production do AAB. Żaden build EAS nie został wykonany. Lokalna alternatywa: `npx expo run:android --variant release` do testów lokalnych lub build release z Gradle i odpowiednim podpisem do dystrybucji. Nie commituj kluczy podpisu.

## Struktura

- `src/app` — routing, stack i dolne zakładki.
- `src/features` — dashboard, sesje, rejestr, ustawienia.
- `src/components/ui` — współdzielone komponenty.
- `src/theme` — paleta i motyw Paper.
- `src/services/api`, `src/hooks` — opcjonalny health check.
- `assets/images` — ikona oraz splash.

Kamera, GPS i kandydat pipeline ONNX są w etapie 4; rzeczywista detekcja wymaga modelu. Synchronizacja v1 jest implementowana w etapie 5; patrz [instrukcja](docs/SYNCHRONIZATION.md). Sesje i obserwacje są zapisywane lokalnie w SQLite. Natywne katalogi android/ios są generowane i nie są wersjonowane.

Dokumentacja Expo: https://docs.expo.dev/router/installation/ · https://docs.expo.dev/develop/development-builds/introduction/ · https://docs.expo.dev/build/eas-json/

## Etap 2 — scenariusz demonstracyjny

Aplikacja startuje z trzema przykładowymi przejazdami i 24 obserwacjami. Pozostaw URL API pusty. Na dashboardzie wybierz Nowy przejazd lub Uruchom demonstrację, opcjonalnie nazwij sesję i rozpocznij. Co 5 sekund aktywnej symulacji pojawia się kolejny znak z lokalnego katalogu (7 typów). Dystans odpowiada umownej prędkości 45 km/h. Wstrzymaj i wznów sesję, następnie zakończ. Podsumowanie, historia i rejestr korzystają z tych samych danych. W rejestrze wyszukaj znak, ustaw filtry i potwierdź lub odrzuć obserwację. Dashboard i szczegóły przejazdu aktualizują się automatycznie. Ustawienia pozwalają przywrócić dane lub sprawdzić pusty rejestr, po potwierdzeniu i bez aktywnej sesji.

Wszystkie wyniki, współrzędne, dystans, pewność oraz obraz drogi są symulowane; ilustracje SVG nie są zdjęciami. Tryb live jest niedostępny. Wyjście z ekranu nie kończy sesji, aplikacja w tle wstrzymuje naliczanie, a powrót wznawia aktywną (nie ręcznie wstrzymaną) sesję. Czas oznacza liczbę aktywnych sekund symulacji, nie pomiar rzeczywistego przejazdu. Anulowana sesja i jej obserwacje pozostają w historii; łączny dystans dashboardu dotyczy zakończonych przejazdów.

Model: DrivingSession (status, tryb, daty ISO UTC, czas w sekundach, dystans w km, obserwacje); TrafficSignObservation (ID, ID sesji, kod, nazwa, kategoria, pewność 0–1, data, współrzędne, weryfikacja, źródło, opcjonalna wartość i referencja obrazu). React Context i reducer w src/features/demo współdzielą stan, czyste funkcje obliczają statystyki i filtry. Timer działa na poziomie głównym aplikacji. Nie dodano zależności. Pełne zamknięcie i ponowne uruchomienie procesu usuwa zmiany i przywraca seed. SQLite, repozytoria, zdjęcia, edycja i CSV: etap 3.

Testy logiki i API: npm test. Przed merge wymagane są lockfile, npm ci, typecheck, kontrole Expo, bundle Android i w miarę możliwości scenariusz na urządzeniu. Nie zatwierdzać pełnej gotowości na podstawie samego przeglądu kodu.

## Etap 3 — trwałe dane lokalne

W katalogu apps/mobile uruchom `npm install`, `npx expo install --check` i `npm run android` (na emulatorze lub podłączonym telefonie z debugowaniem USB). Nowe moduły natywne wymagają przebudowania development builda; sam restart Metro nie wystarczy. Następnie `npm start`. API może pozostać nieskonfigurowane. Historycznie na etapie 3 master nie zawierał lockfile; etap 4 dołącza plik wygenerowany w CI.

SQLite (`roadsign.db`), schemat 1: driving_sessions, traffic_sign_observations (FK CASCADE), app_metadata, indeksy wyszukiwania i unikalny indeks aktywnej/wstrzymanej sesji. Migracje z PRAGMA user_version, transakcje, WAL i klucze obce. Repozytoria mapują wiersze na istniejące modele. Provider szereguje mutacje użytkownika po trwającym ticku i aktualizuje UI po zatwierdzeniu transakcji; zapisuje czas/dystans co sekundę. W razie nagłego zatrzymania może zostać utracona ostatnia niezapisana sekunda (lub więcej przy opóźnieniu zapisu). Po restarcie aktywna sesja jest wstrzymywana; czas nie jest naliczany podczas nieobecności procesu. Seedy 3/24 są inicjalizowane raz; reset usuwa tylko sesje demonstracyjne bez danych rzeczywistych.

W szczegółach obserwacji można zmienić klasę, wartość B-33, status, współrzędne i notatki. Pewność źródłowa pozostaje niezmienna. Zdjęcia JPEG/PNG/WebP do 15 MB z galerii są kopiowane do documents/roadsign/observations; baza przechowuje nazwę pliku. Zastąpienie usuwa poprzedni plik po zatwierdzeniu zapisu. Brak pliku jest sygnalizowany; nieudane sprzątanie jest logowane.

CSV: rejestr (wszystkie lub filtrowane), szczegóły przejazdu i ustawienia. UTF-8 BOM, średnik, CRLF, daty ISO, liczby z kropką, pola tekstowe zabezpieczone przed formułami; has_photo oznacza dostępność pliku, bez lokalnych ścieżek. Udostępnianie przez system. Odinstalowanie aplikacji lub wyczyszczenie jej danych może bezpowrotnie usunąć lokalne sesje i zdjęcia.

Testy Node obejmują rzeczywisty schemat i operacje SQL przez node:sqlite, lecz nie testują natywnego mostka Expo. Weryfikacja wymaga uruchomienia npm ci, typecheck, npm test, expo:check, expo:config i android:bundle oraz smoke testu na Androidzie: restart, odzyskanie sesji, edycja, galeria, CSV i reset. Kamera, GPS i rzeczywista inferencja pozostają poza zakresem.

## Etap 4 — kamera i GPS (zmergowany, model do weryfikacji)

Tryb LIVE ma rzeczywisty podgląd kamery i lokalizację na pierwszym planie, bez sztucznych obserwacji. Wymaga przebudowania development builda (`npm install`, `npm run android`). Pozostałe historyczne sekcje dokumentują poprzednie etapy. Model i inferencja nadal wymagają dostarczenia i weryfikacji. Patrz [integracja AI](docs/EDGE_AI.md).

Dodano kandydat ONNX i schemat v2. Szczegóły kontraktu i instalacji modelu w docs/EDGE_AI.md. Nie zweryfikowano modelu ani natywnego runtime'u na Androidzie.

## Etap 5 — synchronizacja

Zobacz [synchronizację](docs/SYNCHRONIZATION.md) i [instrukcję API](../api/README.md). Schemat SQLite v3, trwała kolejka, statusy i retry. Przed uruchomieniem Compose ustaw SYNC_TOKEN i wprowadź go ręcznie w Ustawieniach. Automatyczna wysyłka wymaga zgody, DEMO nie jest synchronizowane. Natywne testy na urządzeniu pozostają wymagane.
