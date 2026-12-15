# Scenariusz prezentacji (10 minut)

| Czas | Demonstracja |
| --- | --- |
| 0–1 min | Problem inwentaryzacji znaków; cel MVP i GPS jako pozycja urządzenia. |
| 1–2 min | Edge AI, SQLite i opcjonalne API; model, manifest, deduplikacja. |
| 2–3 min | Dashboard, rozdzielenie LIVE i DEMO, diagnostyka modelu. |
| 3–5 min | LIVE wyłącznie po zweryfikowaniu modelu i urządzenia; inaczej jawne DEMO. Zapis obserwacji i zakończenie sesji. |
| 5–7 min | Historia, rejestr, mapa punktów, wybór markera, korekta i weryfikacja. |
| 7–8 min | Eksport CSV i lokalna trwałość danych. |
| 8–9 min | Synchronizacja rzeczywistych zakończonych danych LIVE, /ready i rekordy PostgreSQL, tylko jeśli wcześniej zweryfikowano przepływ. |
| 9–10 min | Faktyczne wyniki walidacji, brakujące pomiary, ograniczenia i wnioski. |

## Awaria modelu, sieci lub backendu
Przed prezentacją uruchom DEMO, pokaż przykładowy przejazd oraz schemat mapy offline, zweryfikuj i wyeksportuj obserwację. Wyjaśnij, że DEMO nie jest dowodem skuteczności AI i nie trafia do kolejki synchronizacji. Nie prezentuj nieistniejących pomiarów. Backend można osobno pokazać przez /health i /ready, bez wysyłania DEMO.
