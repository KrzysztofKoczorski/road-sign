# Znane ograniczenia MVP

- Brak zweryfikowanego modelu ONNX, jego licencji, danych walidacyjnych oraz pomiarów na telefonie. Adapter wymaga kontraktu manifestu; LIVE nie symuluje detekcji.
- Deduplikacja czasowo-przestrzenna obrazu nie identyfikuje niezawodnie fizycznego znaku. GPS opisuje pozycję urządzenia; brak zapisu pełnej trasy.
- Mapa jest lokalnym schematem punktów bez podkładu kartograficznego. Dla dużego obszaru (w tym przekroczenia południka 180°) projekcja jest przybliżona. Opcjonalny podkład jest otwierany w zewnętrznej przeglądarce, nie pobierany do aplikacji.
- Synchronizacja jednostronna i wspólny token zespołowy; brak wielodostępowej izolacji użytkowników. Token w pamięci, adres API na etapie buildu.
- Testy natywne Androida, instalowalny APK i pełny przepływ zdjęć na telefonie wymagają potwierdzenia. Brak deklarowanych wyników wydajności lub skuteczności.

- Import modelu z lokalnego pickera i rollback wymagają natywnej weryfikacji; aplikacja sprawdza manifest/rozmiar, SHA-256 sprawdzany poza aplikacją. Liczniki inferencji są od ostatniej inicjalizacji, nie utrwalone historycznie.
