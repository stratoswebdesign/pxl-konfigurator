# PXL konfigurátor

A Duna PXL konfigurátora önálló alkalmazásként, a Duna Hajók oldalából kiemelve. Ott a `/preview/pxl/configure` címen állt, és 2026-12-13 óta nem szerepel az oldalon. Ez a változat az ott utoljára élesben lévő állapot.

- Konfigurátor: https://stratoswebdesign.github.io/pxl-konfigurator/
- Termékoldal: https://stratoswebdesign.github.io/pxl-konfigurator/pxl/

A PXL bejelentetlen termék. Minden oldal `noindex`, így keresőben nem jelenik meg, de a címet bárki megnyithatja, akinél a link van.

## Fejlesztés

```bash
npm install
npm run dev
```

Élesítés: a `main` ágra küldött minden push lefuttatja a `.github/workflows/pages.yml`-t, ami statikus exportot épít és GitHub Pagesre teszi.
