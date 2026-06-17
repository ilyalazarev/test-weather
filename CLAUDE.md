# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A static, no-build weather forecast web app: `index.html`, `style.css`, `app.js`. No package manager, no bundler, no tests, no backend.

## Running it

Open `index.html` directly in a browser (e.g. `open index.html` on macOS). No server or install step is needed.

## Architecture

- All logic lives in `app.js`, a single script loaded by `index.html`. There is no module system or build step — keep it as plain browser JS.
- Weather data comes from the Open-Meteo APIs (no API key required):
  - `geocoding-api.open-meteo.com/v1/search` — turns a typed city name into `{name, country, admin1, latitude, longitude}`. Used both for the autocomplete dropdown (`count=5`) and for direct-submit fallback (`count=1`).
  - `api.open-meteo.com/v1/forecast` — given lat/lon, returns `current_weather` and a `daily` forecast (`temperature_2m_max/min`, `weathercode`).
- WMO weather codes returned by the API are mapped to Russian descriptions/emoji via the `WEATHER_CODES` table in `app.js`; `describeWeather(code)` is the single lookup point — extend that table when adding new codes/icons.
- Two parallel entry points feed the same render pipeline:
  - `loadWeather(city)` — geocodes a typed string (`geocodeCity`) then calls `loadWeatherForLocation`.
  - `loadWeatherForLocation(location)` — called directly when a user picks an autocomplete suggestion, skipping a redundant geocode call.
  Both end by calling `fetchForecast` + `renderCurrent`/`renderForecast`.
- Autocomplete state (`suggestions`, `activeIndex`) is module-level and drives both the rendered `<li>` list and keyboard navigation (`ArrowUp`/`ArrowDown`/`Enter`/`Escape`) in the `city-input` field. Suggestion selection uses `mousedown` (not `click`) so it fires before the input's blur/Escape handling.
- The last successfully loaded city name is persisted to `localStorage` (`weather-app-last-city`) and reloaded on `DOMContentLoaded`.
