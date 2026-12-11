# Współpraca

- Branch docelowy: `master`. Pracujemy na krótkich branchach `feat/...`, `fix/...`, `chore/...` i przez pull request.
- Nazwy commitów: Conventional Commits (np. `feat(mobile): add camera preview`). Identyfikator Jira można dołączyć w opisie.
- Kod i nazwy plików po angielsku, dokumentacja zespołowa może być po polsku.
- Każdy PR opisuje zakres, sposób weryfikacji, ograniczenia i powiązane zadanie. Preferujemy małe zmiany.
- Python: Ruff i pytest; mobile: TypeScript typecheck. W miarę rozwoju dodajemy testy funkcjonalne i E2E.
- Nie commitujemy danych osobowych, nagrań terenowych, sekretów ani wag modeli. Przed wykorzystaniem datasetu lub modelu zapisujemy źródło, wersję, licencję i ograniczenia.
- Zmiany kontraktów i formatu modelu uzgadniamy między zespołami AI/mobile/API.
- Katalogi natywne Android/iOS są generowane przez Expo. Zmiany natywne należy utrwalać jako config plugin albo lokalny moduł Expo, nie wyłącznie w ignorowanym katalogu.
