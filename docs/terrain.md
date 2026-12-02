# Terrain (Gate 10)

Code: `app-11-terrain.js`. Data: `data/terrain.json`. The Terrain layer chip shows the panel. No new hosts: every source below was already in the CSP.

| Piece | Source | Licence and note |
|---|---|---|
| Hypsometric tint | NASA GIBS `ASTER_GDEM_Color_Index`, WMTS, keyless, native to zoom 12 | NASA open data; ASTER GDEM is a product of METI and NASA. Land only, to about 83 degrees north |
| Hillshade | Esri `Elevation/World_Hillshade`, keyless tiles, native to about zoom 16 | Esri terms of use (the host is already used for the basemaps). Drawn with a multiply blend. The light direction is not stated in the service description; the usual cartographic 315 degrees is assumed, so treat it as ESTIMATED |
| Combined | Tint plus hillshade (multiply) | As above |
| Contours | OpenTopoMap tiles | CC-BY-SA, OpenStreetMap and SRTM. These are the contour lines of that map's own cartography, not lines computed here |
| Point elevation, profile | Open-Meteo elevation API, up to 100 points per call, no key | Copernicus DEM 90 m, CC BY 4.0. Open water reads as 0 or no data |
| Peaks, trenches | `data/terrain.json` | Rounded figures from public references, labelled ESTIMATED on screen. Fewer than three sources were checked per entry |

Not built: 3D terrain (needs a vector or GL renderer; decision D1 keeps Leaflet).
