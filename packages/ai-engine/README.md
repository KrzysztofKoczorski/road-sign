# AI Engine

Pakiet Python do eksperymentów z rozpoznawaniem znaków na filmie, ewaluacji i eksportu modeli. CLI sprawdza instalację; nie implementuje analizy MP4.

```bash
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -e ".[dev]"
roadsign-ai --version
python -m pytest
```

Windows: `py -3.11 -m venv .venv` i `.\.venv\Scripts\Activate.ps1`.

Opcjonalny zestaw eksperymentalny CV:

```bash
python -m pip install -e ".[dev,vision]"
```

Instalacja vision może pobrać duże zależności (w tym PyTorch). Dobór CPU/GPU, wersji CUDA/MPS i licencji (w szczególności Ultralytics/YOLO) jest zadaniem zespołu AI przed użyciem i dystrybucją; CI nie instaluje vision.

Plan: pakiety detection, tracking, training, evaluation oraz eksport i testy porównawcze mobile. Nie tworzymy pustych klas ani udawanych wyników. Dane i modele są poza Git. Docelowy kontrakt modelu ma opisać rozmiar i układ tensora, normalizację, klasy, wyjścia, NMS i wersję modelu.
