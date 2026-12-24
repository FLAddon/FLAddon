# FLAddon

Publiczna, statyczna mapa GTA V. Nie korzysta z Discorda, Workera ani KV. Do oglądania mapy nie potrzeba konta ani tokena. `data/map.json` zaczyna od pustych kategorii i punktów. Dane i zdjęcia w publicznym repozytorium będą widoczne dla każdego.

## Edycja i publikacja

1. Otwórz stronę i kliknij **Włącz tryb edycji**. Wybierz lub dodaj kategorię po lewej, potem kliknij odpowiednie miejsce na mapie i zapisz punkt. Numer jest liczony osobno dla każdej kategorii. Kliknięcie pinezki z wybranej kategorii pozwala zmienić zdjęcie lub usunąć punkt.
2. **Pobierz JSON**. Jest to plik `map.json`, nie zapis na serwerze. Możesz też ponownie otworzyć szkic przez **Wczytaj JSON**. Nie nadpisuj nowszych zmian innego edytora starszym eksportem.
3. Utwórz repozytorium FLAddon w docelowej organizacji. Wgraj **zawartość** tego folderu do głównego katalogu repozytorium (łącznie z `data/map.json`). W **Settings → Pages → Build and deployment** wybierz **Deploy from a branch**, gałąź `main` i folder `/(root)`. Zmiany zatwierdzaj jako `Map update`.
4. Przy kolejnej aktualizacji podmień na GitHubie tylko `data/map.json`: wejdź do katalogu `data`, wybierz **Add file → Upload files**, dodaj pobrany `map.json` i zatwierdź zmianę. Plik trafia na stronę po wdrożeniu Pages. Osoby bez prawa zapisu mogą przygotować własny szkic, ale nie opublikują go w repozytorium.

Nie otwieraj `index.html` przez `file://`: przeglądarka może zablokować odczyt JSON. Do lokalnego podglądu uruchom w tym folderze `python -m http.server 8767 --bind 127.0.0.1` i otwórz `http://127.0.0.1:8767`.

## Opcjonalny zapis bezpośrednio na GitHubie

- W [ustawieniach tokenów GitHuba](https://github.com/settings/personal-access-tokens/new) utwórz krótko ważny token **fine-grained**. Jako właściciela zasobu wybierz **FLAddon**, przyznaj dostęp tylko do repozytorium **FLAddon** oraz **Contents: Read and write**. Organizacja może wymagać zatwierdzenia tokena; reguły gałęzi mogą blokować bezpośredni zapis.
- W trybie edycji kliknij **Token** i wklej go tylko na zaufanej stronie FLAddon. Token wpisany do edytora jest zapamiętywany na maksymalnie 24 godziny w pamięci sesji tej karty (`sessionStorage`), bez cookies. Odświeżenie go nie usuwa. Możesz go wyczyścić przyciskiem „Wyłącz zapis i zapomnij token”. Nie wklejaj go do commita, JSON-a ani czatu. Token uprawnia do zapisu w repozytorium, nie tylko do pliku mapy.
- W formularzu punktu wklej zdjęcie **Ctrl+V** albo wybierz plik. Obraz zostanie zamieniony na PNG (do 1600 px na dłuższym boku). Po zapisaniu punktu lub dodaniu kategorii strona publikuje `data/map.json` i zmiany zdjęć jednym commitem `Map update`. Zdjęcia trafiają do `assets/images/<slug-kategorii>/<id>.png`. Usunięcie punktu ze zdjęciem usuwa też plik z bieżącej wersji repozytorium, ale nie z historii Git.
- Jeśli GitHub odrzuci zapis, szkic zostanie w otwartej karcie. Nie zamykaj jej przed odzyskaniem zmian. Gdy inny edytor opublikuje zmianę w `data/map.json`, automatyczny zapis nie nadpisze jej; przejrzyj obie wersje przed ponowieniem.

## Podkład

Strona pobiera kafelki 256 px z [VIRUXE/gtav-map-tiles](https://github.com/VIRUXE/gtav-map-tiles); natywna rozdzielczość podkładu to 8192×8192, poziomy powyżej zoomu 5 są powiększeniem, bez dodatkowej ostrości. Kafelki i Leaflet są zewnętrznymi zależnościami i wymagają internetu. Nie dołączono kopii grafiki Rockstar do repozytorium. Sprawdź warunki użycia przed publicznym udostępnieniem. `x`, `y` w JSON to piksele podkładu przy natywnej rozdzielczości, mierzone od lewego górnego rogu, a nie współrzędne świata GTA V.
