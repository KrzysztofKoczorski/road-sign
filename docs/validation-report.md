# Raport walidacji — etap 6

## Punkt odniesienia
Master e6b4bea0d1006655b80718372e234caa409b1db8, PR #6 zmergowany. CI etapu 5 zakończony pomyślnie (https://github.com/KrzysztofKoczorski/road-sign/actions/runs/49557548074). Kontrole poprzedniego etapu nie stanowią dowodu wykonania testów nowych zmian.

## Środowisko i metodologia
Zmiany etapu 6 przygotowane przez GitHub API. Lokalne środowisko nie ma połączenia z GitHub/npm, Dockera, adb ani Android SDK potwierdzonego do buildu. Brak dostarczonych wag ONNX na master. Nowe testy logiki mapy uruchamia istniejący CI. Build APK jest osobnym zadaniem. Status końcowego CI należy odczytać z PR.

## Wyniki
| Obszar | Stan |
| --- | --- |
| Testy wcześniejszego master | CI success |
| Nowa mapa i filtry | Testy dodane, wyniki do potwierdzenia w CI |
| APK / podpis / SHA-256 | Brak artefaktu i pomiarów |
| Kamera / GPS / natywny ONNX | Niezweryfikowane na Androidzie |
| Mobile → PostgreSQL / FormData | Niezweryfikowane na fizycznym Androidzie |
| Precision, recall, mAP, czas inferencji, FPS, pamięć | Brak pomiarów — potrzebny model i urządzenie |

## Checklista odbioru
- [ ] Uzyskać model z licencją, SHA-256, manifestem i obrazem referencyjnym; potwierdzić kontrakt Nx6, import z pickera, anulowanie, błędny manifest/rozmiar i rollback.
- [ ] Zbudować APK, zapisać rozmiar, podpis, SHA-256; zainstalować bez Metro.
- [ ] DEMO offline: start, pauza, zakończenie, restart, historia, filtry, marker, edycja, CSV, reset bez usuwania LIVE.
- [ ] LIVE: kamera, GPS (odmowa/brak fix), model, rzeczywiste zdjęcia i detekcje, tło, pauza, restart, dłuższa sesja.
- [ ] Pomiary: urządzenie, wersja modelu, rozmiar wejścia i pliku, pre/AI/post, liczba klatek, detekcji i obserwacji, dokładność GPS; jakość modelu na walidacyjnym zbiorze.
- [ ] Backend: /health, /ready, sesje, obserwacje, zdjęcia, retry, przerwanie sieci, restart aplikacji/API, brak DB, konflikty i token, edycja i usunięcie zdjęcia, brak duplikatów, czas synchronizacji.
- [ ] Zarejestrować rzeczywiste wyniki, ograniczenia i licencje modelu/datasetu.

Wniosek: brak podstaw do ogłoszenia pełnej gotowości produktu przed odbiorem.
