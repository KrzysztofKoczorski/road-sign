# Mobile (Android)

Minimalna aplikacja Expo/React Native z TypeScript i development client. Nie ma jeszcze dostępu do kamery, GPS, bazy SQLite ani inferencji. Szkielet nie zależy od API.

## Uruchomienie

Zainstaluj Node 22.x, Android Studio, Android SDK i JDK 17 oraz skonfiguruj ANDROID_HOME / PATH zgodnie z dokumentacją Expo. Uruchom emulator lub podłącz telefon z debugowaniem USB.

```bash
npm install
npm run typecheck
npm run android
# dla kolejnych uruchomień już zainstalowanego development buildu:
npm start
```

Pierwszy `npm run android` generuje katalog natywny i buduje aplikację. Zmiany konfiguracji natywnej wymagają ponownego buildu. Katalogi android/ios nie są wersjonowane; docelowe moduły natywne muszą mieć trwałe źródła poza nimi. Wygenerowany package-lock.json należy dołączyć po zweryfikowanej instalacji; kolejne instalacje używają npm ci.

## Kolejne moduły

Kamera (VisionCamera lub alternatywa po benchmarku), GPS (expo-location), SQLite (expo-sqlite), lokalny runtime ONNX albo LiteRT, eksport CSV. Nie instalujemy jeszcze konkurujących runtime'ów AI ani kamer — wybór po próbie na urządzeniu.

Opcjonalny adres API opisano w .env.example. Emulator może użyć 10.0.2.2, fizyczny telefon wymaga dostępnego adresu hosta (API domyślnie jest związane z localhost). Android może blokować HTTP; do integracji stosujemy HTTPS albo wyłącznie debugową konfigurację cleartext. Nie otwieramy API na sieć automatycznie.

Dokumentacja: https://docs.expo.dev/develop/development-builds/introduction/ oraz https://docs.expo.dev/guides/local-app-development/.
