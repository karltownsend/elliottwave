# Elliott Wave Analyzer

An interactive multi-timeframe commodity Elliott Wave analysis dashboard built with vanilla HTML, CSS, ES modules, and an HTML5 Canvas candlestick charting engine, backed by real historical commodity futures data from Yahoo Finance.

**Live App (GitHub Pages):** https://karltownsend.github.io/elliottwave/

## Features
- **Real Historical Commodity Futures Data:** Gold (`GC=F`), Silver (`SI=F`), Crude Oil (`CL=F`), Soybeans (`ZS=F`), and Wheat (`ZW=F`), automatically refreshed via GitHub Actions:
  - **15 Minutes:** ~2–3 trading days (~160 bars)
  - **Hourly:** ~2–3 weeks (~180 bars)
  - **Daily:** Full **1 year** (~251 trading days)
  - **Weekly:** **5 years** (~262 weekly bars)
- **Interactive Wave Placement:** Snap-to-bar wave labeling (`Start`, `1–5`, `A–C`) with direct drag-and-drop adjustment on the canvas and floating OHLCV hover tooltips.
- **Automated Pivot & Impulse Detection:** Adaptive ZigZag scanner that searches real price action for valid Elliott Wave impulses and corrective structures.
- **Rule Validation & Visual Overlays:** Validates Elliott Wave impulse and corrective rules with overlap/retracement highlight bands on the chart.
- **Fibonacci Targets & Cheat Sheet:** Live retracement/extension levels and built-in quick-reference guide.

## Updating Market Data Locally
```bash
python3 scripts/fetch_data.py
```

## Local Development
Because the app uses ES modules (`<script type="module">`) and fetches `./data/*.json`, serve it with any static web server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.
