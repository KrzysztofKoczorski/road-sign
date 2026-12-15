# Synchronizacja offline first — etap 5

SQLite jest źródłem prawdy UI. Inwentaryzacja, AI, GPS, zdjęcia, edycja i CSV nie zależą od API. Po zakończeniu/anulowaniu LIVE zapis lokalny i dodanie kolejki odbywają się w jednej transakcji. DEMO jest wyłączone z synchronizacji. Migracja v3 tworzy sync_jobs i installation_id; pierwsza inicjalizacja tworzy zadania dla wcześniejszych zakończonych LIVE. Migracje v1/v2 są zachowane.

## Kolejka

Jeden rekord na rodzaj operacji i ID: session, observation, image. Klucz złożony (kind,entity_id) ogranicza rozmiar kolejki do aktualnego stanu, nie przechowuje historii udanych prób. Każda zmiana zwiększa revision i zapisuje snapshot. Zdjęcie ma tę samą rewizję co obserwacja; dla braku zdjęcia wysyłany jest DELETE. W przypadku ręcznej korekty zdjęcie może zostać ponownie przesłane — prostota spójności ma tu pierwszeństwo przed optymalizacją transferu.

SQLite serializuje lokalne zadania i aktualizacje za pomocą istniejącego providera; sieć działa poza transakcją. Kolejność: sesja → obserwacja → zdjęcie. Potwierdzenie dotyczy tylko aktualnej rewizji. Przerwany syncing wraca do pending po restarcie. Statusy: pending/syncing/synced/failed. Błędy sieciowe, 408, 429 i 5xx są ponawiane z odstępem 5/15/30/60/120/300 s, z Retry-After; globalna próba po błędzie ma dodatkowy odstęp. Pozostałe błędy są trwałe do ręcznego ponowienia. Pomyślne operacje nie są cofane. Konflikty 409 wymagają sprawdzenia przyczyny. Brak pliku jest sygnalizowany. Lokalne zdjęcie nigdy nie jest usuwane po wysłaniu.

## Ustawienia i zgoda

Adres EXPO_PUBLIC_API_URL jest publiczny, bez sekretów. Token wprowadź i zatwierdź w Ustawieniach — jest przechowywany tylko w pamięci, trzeba wpisać go ponownie po restarcie. Automatyczna wysyłka wymaga zatwierdzonego niepustego tokenu; lokalny tryb bez tokenu pozwala jedynie na ręczny test. Błędy 401/403 wstrzymują automatyczną wysyłkę do zmiany tokenu. Po poprawieniu tokenu ponów nieudane operacje. Domyślnie synchronizacja automatyczna jest wyłączona. Przycisk Synchronizuj teraz świadomie wysyła lokalizacje i zdjęcia LIVE. Włączenie automatycznej synchronizacji zapisuje zgodę lokalnie i wiąże kolejkę z adresem backendu; po zmianie adresu aplikacja odmawia wysłania, aby nie mieszać potwierdzeń dwóch serwerów. Migracja danych pomiędzy backendami nie jest funkcją MVP. Automatyczna synchronizacja działa wyłącznie na pierwszym planie, sprawdza kolejkę co 15 s, wykonuje żądania tylko gdy są zadania. Nie jest usługą Android w tle. Wyłączenie zatrzymuje dalsze automatyczne operacje; aktualne żądanie może się zakończyć.

## Uruchomienie

Zobacz [API](../../api/README.md) i [mobile README](../README.md). Ustaw adres przed uruchomieniem Metro, użyj adb reverse dla USB lub 10.0.2.2 dla emulatora. Wi-Fi wymaga adresu LAN hosta, API_BIND_ADDRESS, ograniczenia firewalla i tokenu. Release wymaga HTTPS. Nie wystawiaj PostgreSQL. Brak nowych zależności mobilnych.

## Scenariusz odbioru na urządzeniu (do wykonania)

1. Uruchom Compose, sprawdź health i ready. Skonfiguruj adres oraz token w aplikacji.
2. Przy wyłączonym API przeprowadź sesję LIVE, zakończ ją, sprawdź pending. Jeśli nie ma modelu, użyj wyłącznie jawnie oznaczonych syntetycznych fixtures w środowisku testowym; nie udawaj detekcji AI.
3. Zamknij aplikację, uruchom ponownie, sprawdź zachowanie sesji i kolejki. Wprowadź token ponownie.
4. Uruchom API i synchronizację. Sprawdź GET sesji i obserwacji oraz zdjęcie; odczytaj rekordy PostgreSQL. Ponów, sprawdź brak duplikatów.
5. Zmień notatkę, status i zdjęcie; ponownie zsynchronizuj. Usuń zdjęcie. Przerwij połączenie w trakcie, sprawdź retry i restart.
6. Sprawdź częściowy błąd, niepoprawny token, wyłączony PostgreSQL, brak zdjęcia i reset DEMO. SQLite i poprzednie funkcje muszą działać.
7. Zweryfikuj zachowanie Expo FileSystem/FormData i runtime ONNX na fizycznym Androidzie. Testy Node i CI nie zastępują tej weryfikacji.

## Ograniczenia

MVP jest jednokierunkowe. Nie ma kont użytkowników, bezpiecznego trwałego magazynu tokenu, migracji między backendami, synchronizacji DEMO ani automatycznego importu danych. Wspólny token służy wyłącznie zaufanej grupie. Brak potwierdzonego modelu AI i natywnego testu Androida nie jest dowodem niesprawności synchronizacji, ale blokuje finalną demonstrację rzeczywistej inferencji.

## Weryfikacja wydania
CI etapu 5 potwierdził testy API i PostgreSQL; pełna synchronizacja Mobile → Backend i natywny upload zdjęć na Androidzie nadal wymagają testu na urządzeniu. Kontrakt v1 pozostaje bez zmian.
