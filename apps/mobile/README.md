# RoadSign — aplikacja mobilna (Android)

Expo SDK 54, React Native 0.81.5, TypeScript strict, Expo Router, Paper i Lucide. Etap 2 to interaktywny prototyp demonstracyjny, nie działający detektor AI. Aplikacja nie wymaga API, bazy ani modelu. Patrz [roadmapa](ROADMAP.md).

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

Po udanej instalacji dołącz package-lock.json do commita. Kolejne instalacje wykonuj `npm ci`. Nie używaj `--force` ani `--legacy-peer-deps` do maskowania konfliktów. Jeżeli zależności zmienią się po `expo install --fix`, ponów wszystkie kontrole.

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

Dla USB uruchom na komputerze `adb reverse tcp:8000 tcp:8000`. Dla Wi-Fi użyj zaufanej sieci lokalnej i świadomie zmień w lokalnej kopii compose.yaml mapowanie portu **tylko API** z `127.0.0.1:8000:8000` na `<IP_LAN_HOSTA>:8000:8000`, z ograniczeniem zapory do zaufanych urządzeń. Następnie odtwórz usługę API poleceniem `docker compose up -d api`. Nie udostępniaj portu PostgreSQL. Po testach przywróć ustawienia lokalne. Nie commituj tej zmiany.

Po zmianie .env zrestartuj Metro. W Ustawieniach sprawdź status endpointu /health. Aplikacja ma timeout 4 s i nie blokuje nawigacji. HTTP jest dopuszczane przez klienta wyłącznie w trybie deweloperskim; jeśli debugowy Android blokuje cleartext, sprawdź manifest debug i użyj HTTPS lub konfiguracji ograniczonej do wariantu debug. Nie włączaj cleartext w głównym manifeście ani w release. W preview/production stosuj HTTPS. EXPO_PUBLIC_* jest publiczne — bez sekretów.

## Samodzielny APK

Profile EAS są w eas.json. Jeżeli zespół zdecyduje się na EAS, skonfiguruj konto/projekt zgodnie z dokumentacją Expo, a następnie uruchom `npx eas-cli build --platform android --profile preview`. Profil preview generuje APK z własnym bundlem, bez Metro. Profil development służy do development clienta, production do AAB. Żaden build EAS nie został wykonany. Lokalna alternatywa: `npx expo run:android --variant release` do testów lokalnych lub build release z Gradle i odpowiednim podpisem do dystrybucji. Nie commituj kluczy podpisu.

## Struktura

- `src/app` — routing, stack i dolne zakładki.
- `src/features` — dashboard, sesje, rejestr, ustawienia.
- `src/components/ui` — współdzielone komponenty.
- `src/theme` — paleta i motyw Paper.
- `src/services/api`, `src/hooks` — opcjonalny health check.
- `assets/images` — ikona oraz splash.

Brak rzeczywistej kamery, GPS, SQLite, AI i synchronizacji: zostaną wdrożone w kolejnych etapach. Sesje demonstracyjne zapisują wyniki wyłącznie w pamięci procesu. Natywne katalogi android/ios są generowane i nie są wersjonowane.

Dokumentacja Expo: https://docs.expo.dev/router/installation/ · https://docs.expo.dev/develop/development-builds/introduction/ · https://docs.expo.dev/build/eas-json/

## Etap 2 — scenariusz demonstracyjny

Aplikacja startuje z trzema przykładowymi przejazdami i 24 obserwacjami. Pozostaw URL API pusty. Na dashboardzie wybierz Nowy przejazd lub Uruchom demonstrację, opcjonalnie nazwij sesję i rozpocznij. Co 5 sekund aktywnej symulacji pojawia się kolejny znak z lokalnego katalogu (7 typów). Dystans odpowiada umownej prędkości 45 km/h. Wstrzymaj i wznów sesję, następnie zakończ. Podsumowanie, historia i rejestr korzystają z tych samych danych. W rejestrze wyszukaj znak, ustaw filtry i potwierdź lub odrzuć obserwację. Dashboard i szczegóły przejazdu aktualizują się automatycznie. Ustawienia pozwalają przywrócić dane lub sprawdzić pusty rejestr, po potwierdzeniu i bez aktywnej sesji.

Wszystkie wyniki, współrzędne, dystans, pewność oraz obraz drogi są symulowane; ilustracje SVG nie są zdjęciami. Tryb live jest niedostępny. Wyjście z ekranu nie kończy sesji, aplikacja w tle wstrzymuje naliczanie, a powrót wznawia aktywną (nie ręcznie wstrzymaną) sesję. Czas oznacza liczbę aktywnych sekund symulacji, nie pomiar rzeczywistego przejazdu. Anulowana sesja i jej obserwacje pozostają w historii; łączny dystans dashboardu dotyczy zakończonych przejazdów.

Model: DrivingSession (status, tryb, daty ISO UTC, czas w sekundach, dystans w km, obserwacje); TrafficSignObservation (ID, ID sesji, kod, nazwa, kategoria, pewność 0–1, data, współrzędne, weryfikacja, źródło, opcjonalna wartość i referencja obrazu). React Context i reducer w src/features/demo współdzielą stan, czyste funkcje obliczają statystyki i filtry. Timer działa na poziomie głównym aplikacji. Nie dodano zależności. Pełne zamknięcie i ponowne uruchomienie procesu usuwa zmiany i przywraca seed. SQLite, repozytoria, zdjęcia, edycja i CSV: etap 3.

Testy logiki i API: npm test. Przed merge wymagane są lockfile, npm ci, typecheck, kontrole Expo, bundle Android i w miarę możliwości scenariusz na urządzeniu. Nie zatwierdzać pełnej gotowości na podstawie samego przeglądu kodu.
