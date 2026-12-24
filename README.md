# FLAddon

Publiczna, statyczna mapa GTA V. Nie korzysta z Discorda, Workera, KV ani tokenów GitHub. `data/map.json` zaczyna od pustych kategorii i punktów. Dane i opisy w publicznym repozytorium będą widoczne dla każdego.

## Edycja i publikacja

1. Otwórz stronę i kliknij **Włącz tryb edycji**. Dodaj kategorię, potem kliknij odpowiednie miejsce na mapie i zapisz punkt w szkicu. Kliknięcie pinezki pozwala zmienić opis, kategorię lub usunąć punkt.
2. **Pobierz JSON**. Jest to plik `map.json`, nie zapis na serwerze. Możesz też ponownie otworzyć szkic przez **Wczytaj JSON**. Nie nadpisuj nowszych zmian innego edytora starszym eksportem.
3. Utwórz repozytorium FLAddon w docelowej organizacji. Wgraj **zawartość** tego folderu do głównego katalogu repozytorium (łącznie z `data/map.json`). W **Settings → Pages → Build and deployment** wybierz **Deploy from a branch**, gałąź `main` i folder `/(root)`. Zmiany zatwierdzaj jako `Map update`.
4. Przy kolejnej aktualizacji podmień na GitHubie tylko `data/map.json`: wejdź do katalogu `data`, wybierz **Add file → Upload files**, dodaj pobrany `map.json` i zatwierdź zmianę. Plik trafia na stronę po wdrożeniu Pages. Osoby bez prawa zapisu mogą przygotować własny szkic, ale nie opublikują go w repozytorium.

Nie otwieraj `index.html` przez `file://`: przeglądarka może zablokować odczyt JSON. Do lokalnego podglądu uruchom w tym folderze `python -m http.server 8767 --bind 127.0.0.1` i otwórz `http://127.0.0.1:8767`.

## Podkład

Strona pobiera kafelki 256 px z [VIRUXE/gtav-map-tiles](https://github.com/VIRUXE/gtav-map-tiles); natywna rozdzielczość podkładu to 8192×8192, zoom 6 jest powiększeniem. Kafelki i Leaflet są zewnętrznymi zależnościami i wymagają internetu. Nie dołączono kopii grafiki Rockstar do repozytorium. Sprawdź warunki użycia przed publicznym udostępnieniem. `x`, `y` w JSON to piksele podkładu przy natywnej rozdzielczości, mierzone od lewego górnego rogu, a nie współrzędne świata GTA V.
