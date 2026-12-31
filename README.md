# Elliott Wave Analyzer

An interactive multi-timeframe commodity Elliott Wave analysis dashboard built with vanilla HTML, CSS, ES modules, and an HTML5 Canvas candlestick charting engine.

**Live App (GitHub Pages):** https://karltownsend.github.io/elliottwave/

## Features
- **Multi-Timeframe Candlesticks:** 15m, Hourly, Daily, and Weekly charts with maximize/restore support.
- **Interactive Wave Placement:** Snap-to-bar wave labeling (`Start`, `1–5`, `A–C`) with direct drag-and-drop adjustment on the canvas.
- **Live Price Simulation & Ticker:** Real-time simulated market feed across Gold, Silver, Crude Oil, Soybeans, and Wheat, with pause/resume controls.
- **Automated Rule Validation:** Checks Elliott Wave impulse and corrective rules with visual violation highlights on the chart.
- **Fibonacci Targets & Cheat Sheet:** Live retracement/extension levels and built-in quick-reference guide.

## Local Development
Because the app uses ES modules (`<script type="module">`), serve it with any static web server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.
