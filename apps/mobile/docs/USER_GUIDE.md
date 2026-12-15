# Instrukcja użytkownika RoadSign

## Instalacja i start
Zainstaluj demonstracyjny APK według [instrukcji](BUILD_ANDROID.md). Uruchom aplikację bez Metro. Na dashboardzie wybierz zakres statystyk LIVE lub DEMO. Dane lokalne nie wymagają internetu ani backendu.

## DEMO
Wybierz Uruchom demonstrację, nazwij przejazd, rozpocznij. Obserwacje, dystans i lokalizacje są symulowane. Wstrzymaj, wznów lub zakończ przejazd. Otwórz historię lub rejestr. W ustawieniach można przywrócić lub wyczyścić wyłącznie dane DEMO po zakończeniu bieżącej sesji.

## LIVE
Do rzeczywistej detekcji potrzebny jest kompatybilny model i jego manifest. W ustawieniach wybierz Zainstaluj model z plików i wskaż najpierw manifest, potem zweryfikowany plik ONNX dostarczony przez zespół AI. Możesz przywrócić poprzednią lokalną instalację. Sprawdź stan modelu i uprawnienia kamery/GPS. Zezwól na kamerę i lokalizację, rozpocznij sesję i obserwuj komunikaty. Bez modelu nie powstają fikcyjne detekcje. Nie obsługuj telefonu podczas kierowania pojazdem: testuj jako pasażer lub stacjonarnie. W razie braku GPS pozycja może być niedostępna.

## Rejestr i mapa
W rejestrze filtruj według źródła, kategorii i weryfikacji. W szczegółach potwierdź lub odrzuć znak, zmień klasyfikację, współrzędne lub notatki, dodaj lub usuń zdjęcie. Pierwotna pewność nie jest przeliczana po ręcznej edycji. Mapa pokazuje schemat punktów offline bez podkładu ulic; użyj filtrów, wybierz marker albo punkt z listy (również przy nakładaniu się markerów). Można opcjonalnie otworzyć wybrany punkt w OpenStreetMap w przeglądarce, po zgodzie na przekazanie współrzędnych. Nie jest to dokładna pozycja fizycznego znaku. Eksportuj CSV z rejestru, przejazdu albo ustawień i wybierz aplikację docelową.

## Synchronizacja
Backend jest opcjonalny. W release jego adres HTTPS ustala się przed zbudowaniem APK. W ustawieniach zatwierdź token, sprawdź API i gotowość PostgreSQL, następnie wybierz Synchronizuj teraz. Automatyczna wysyłka wymaga zgody. Tylko zakończone/anulowane sesje LIVE są wysyłane. Przy braku sieci dane pozostają lokalne; po odzyskaniu połączenia ponów operację. Nie zapisuj tokenu w kodzie; po restarcie wprowadź ponownie.

## Rozwiązywanie problemów
Brak modelu: skontaktuj się z zespołem AI; użyj DEMO. Brak kamery/GPS: sprawdź uprawnienia systemowe i usługi lokalizacyjne. Brak podkładu drogowego: korzystaj ze schematu offline. Brak API: sprawdź adres, token i /ready. Brak zdjęcia: sprawdź plik i ewentualnie dodaj nowe. Ustawienia pokazują diagnostykę aplikacji, modelu, SQLite i kolejki. Nie czyść danych aplikacji bez eksportu i zabezpieczenia zdjęć.
