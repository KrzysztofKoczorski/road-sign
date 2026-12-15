# RoadSign — aplikacja mobilna Android

Expo SDK 54, React Native 0.81.5, TypeScript, Expo Router, Paper, Lucide. SQLite v3, kamera i GPS, adapter ONNX, DEMO, LIVE, lokalny rejestr, schemat mapy offline, CSV oraz opcjonalna synchronizacja. Model i fizyczne testy pozostają do weryfikacji.

## Development
Node 22.x (>=22.13, <23), npm, JDK 17, Android Studio/SDK, adb.
```bash
cd apps/mobile
npm ci
npm run typecheck
npm test
npm run expo:check
npm run expo:config
npm run android:bundle
npm run android
```
W kolejnych sesjach npm start uruchamia Metro dla development clienta. Expo Go nie obsługuje wszystkich potrzebnych modułów natywnych. Natywne katalogi są generowane.

## Backend
Ustaw SYNC_TOKEN w katalogu głównym i uruchom docker compose up --build -d. API /health, /ready i /docs. EXPO_PUBLIC_API_URL w apps/mobile/.env: emulator http://10.0.2.2:8000, USB http://127.0.0.1:8000 z adb reverse tcp:8000 tcp:8000, zaufany LAN wyłącznie debug po konfiguracji API_BIND_ADDRESS i zapory. W release HTTPS; token ręcznie w ustawieniach, nigdy w EXPO_PUBLIC_*.

## Dokumentacja
- [Roadmapa](ROADMAP.md)
- [Instrukcja użytkownika](docs/USER_GUIDE.md)
- [Budowanie APK](docs/BUILD_ANDROID.md)
- [Model i kontrakt](docs/EDGE_AI.md)
- [Synchronizacja](docs/SYNCHRONIZATION.md)
- [Walidacja](../../docs/validation-report.md)
- [Ograniczenia](../../docs/known-limitations.md)

Dane DEMO są symulowane, pozostają lokalne; reset nie usuwa LIVE. Nie odinstalowuj aplikacji bez zabezpieczenia danych. Android bundle i prebuild nie są gotowym APK.
