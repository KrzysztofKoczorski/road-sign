# APK demonstracyjny Android

Wymagania: Node 22.x, JDK 17, Android SDK (SDK 54), zaakceptowane licencje, dostęp do npm i Maven. W katalogu apps/mobile:

```bash
npm ci
npm run typecheck
npm test
npm run expo:check
npx expo prebuild --platform android --no-install
cd android
./gradlew :app:assembleRelease
```

Oczekiwany plik: android/app/build/outputs/apk/release/app-release.apk (ścieżka względem apps/mobile). To wariant release z produkcyjnym bundle JS, bez Metro; w domyślnej konfiguracji Expo korzysta z nieprodukcyjnego podpisu debugowego. Sprawdź podpis narzędziem apksigner verify --verbose --print-certs APK i oblicz SHA-256 (macOS: shasum -a 256 APK; Linux: sha256sum APK). Nie publikuj go jako oficjalnie podpisanego wydania. Nie commituj keystore.

Zainstaluj przez adb install -r APK lub otwórz plik na telefonie i zezwól na instalację z danego źródła. Różny podpis poprzedniej instalacji może uniemożliwić aktualizację. Nie odinstalowuj aplikacji bez zabezpieczenia danych lokalnych.

Workflow Android demo APK uruchamia build na żądanie po udostępnieniu na master oraz dla PR zmieniających konfigurację wydania (app.json lub sam workflow). Nie jest uruchamiany dla każdego zwykłego commita. Artefakt zawiera APK, SHA256SUMS, rozmiar i informacje o podpisie. Alternatywa: profil EAS preview (wymaga konfiguracji konta i ewentualnej zgody na koszty).

Domyślnie brak URL API: DEMO offline. Aby skonfigurować release do integracji, przed buildem ustaw EXPO_PUBLIC_API_URL na zaufany adres HTTPS. Nie umieszczaj tokenu w zmiennych EXPO_PUBLIC_*. Wprowadź token ręcznie w Ustawieniach. HTTP tylko debug.

APK, jego rozmiar, podpis i SHA-256 należy potwierdzić na rzeczywistym pliku; sam prebuild i eksport JS nie są APK.
