import {
    buildTimeframeData,
    generateCommodityData,
    validateElliottWaves,
    calculateFibLevels,
    tickLastCandle,
    spawnNewCandle,
    COMMODITY_CONFIGS,
    TIMEFRAME_META
} from './waveEngine.js';

// Application State
let activeTf = "1d";
let activeLabel = null; // Label currently selected in toolbar (Start, 1, 2, 3, 4, 5, A, B, C)
let isSimulating = false; // OFF by default so real historical candles stay untouched
let maximizedTf = null;

const timeframes = ["15m", "1h", "1d", "1w"];
const tfNames = { "15m": "15 Minutes", "1h": "Hourly", "1d": "Daily", "1w": "Weekly" };

let tfData = { "15m": null, "1h": null, "1d": null, "1w": null };
let tfManualPoints = { "15m": [], "1h": [], "1d": [], "1w": [] };
let tfShowAuto = { "15m": false, "1h": false, "1d": false, "1w": false };

// In-memory cache for fetched real market JSON files
const commodityJsonCache = {};
let summaryData = null;

// Mouse tracking for drag-and-drop
let isDragging = false;
let draggedLabel = null;
let hoverIndex = -1;

// DOM Elements
const commoditySelect = document.getElementById("commoditySelect");
const waveSelector = document.getElementById("waveSelector");
const btnAutoDetect = document.getElementById("btnAutoDetect");
const btnLiveToggle = document.getElementById("btnLiveToggle");
const btnResetDrawing = document.getElementById("btnResetDrawing");
const btnClearAll = document.getElementById("btnClearAll");
const instructionText = document.getElementById("instructionText");
const instructionBanner = document.getElementById("instructionBanner");
const activeTfIndicator = document.getElementById("activeTfIndicator");
const dataSourceBadge = document.getElementById("dataSourceBadge");
const dataSourceText = document.getElementById("dataSourceText");

// Sidebar DOM
const validationStatus = document.getElementById("validationStatus");
const validationMsg = document.getElementById("validationMsg");
const rulesChecklist = document.getElementById("rulesChecklist");

// Fibonacci DOM
const fib161 = document.getElementById("fib161");
const fib100 = document.getElementById("fib100");
const fib61 = document.getElementById("fib61");
const fib50 = document.getElementById("fib50");
const fib38 = document.getElementById("fib38");
const fib0 = document.getElementById("fib0");

// Accordion Headers
const accordionHeaders = document.querySelectorAll(".accordion-header");

// Canvas instances mapping
const chartCanvases = {};
const chartCtxs = {};
const labelBoundingBoxes = {};

// Chart layout padding constants (shared by render & mouse hit-testing)
const PAD_T = 24;
const PAD_B = 26;
const PAD_L = 14;
const PAD_R = 76;

// Initialize the Application
async function init() {
    setupTimeframeCanvases();
    setupEventListeners();
    setupAccordions();

    await loadSummaryTicker();
    await loadCommodityData();

    // Optional tick simulator interval (only runs when user toggles "Simulate Ticks" ON)
    setInterval(runSimulationStep, 2500);
}

// Map each canvas to its context and install resize/pointer listeners
function setupTimeframeCanvases() {
    timeframes.forEach(tf => {
        const canvas = document.getElementById(`chart-${tf}`);
        if (canvas) {
            chartCanvases[tf] = canvas;
            chartCtxs[tf] = canvas.getContext("2d");
            labelBoundingBoxes[tf] = [];

            canvas.addEventListener("mousedown", (e) => handleMouseDown(tf, e));
            canvas.addEventListener("mousemove", (e) => handleMouseMove(tf, e));
            canvas.addEventListener("mouseup", (e) => handleMouseUp(tf, e));
            canvas.addEventListener("mouseleave", (e) => handleMouseLeave(tf, e));

            canvas.addEventListener("click", () => {
                if (activeTf !== tf) {
                    setActiveTimeframe(tf);
                }
            });
        }
    });

    window.addEventListener("resize", () => {
        timeframes.forEach(tf => renderChart(tf));
    });
}

// Fetch real multi-commodity summary for the top ticker
async function loadSummaryTicker() {
    try {
        const resp = await fetch("./data/summary.json", { cache: "no-cache" });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        summaryData = await resp.json();
        updateTickerFromSummary();
        updateDataSourceBadge(summaryData.source || "Yahoo Finance", summaryData.updatedAt, false);
    } catch (err) {
        console.warn("Could not load ./data/summary.json, falling back to local simulation:", err);
        summaryData = null;
        updateDataSourceBadge("Simulated Fallback", null, true);
    }
}

function updateDataSourceBadge(source, updatedAt, isFallback) {
    if (!dataSourceBadge || !dataSourceText) return;
    dataSourceBadge.classList.toggle("fallback", !!isFallback);
    if (updatedAt) {
        const dt = new Date(updatedAt);
        const formatted = isNaN(dt.getTime())
            ? updatedAt
            : dt.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
        dataSourceText.textContent = `${source} • ${formatted}`;
    } else {
        dataSourceText.textContent = source;
    }
}

// Render real latest futures prices & 1-day changes into the top ticker
function updateTickerFromSummary() {
    if (!summaryData || !summaryData.commodities) return;
    Object.keys(COMMODITY_CONFIGS).forEach(key => {
        const entry = summaryData.commodities[key];
        const priceEl = document.getElementById(`ticker-${key}-price`);
        const changeEl = document.getElementById(`ticker-${key}-change`);
        if (!entry || !priceEl || !changeEl) return;

        priceEl.textContent = `${entry.prefix}${Number(entry.price).toFixed(2)}`;
        const pct = Number(entry.changePct || 0);
        const isUp = pct >= 0;
        changeEl.className = `ticker-change ${isUp ? "up" : "down"}`;
        changeEl.textContent = `${isUp ? "▲" : "▼"} ${Math.abs(pct).toFixed(2)}%`;
    });
}

// Fetch per-commodity multi-timeframe JSON file (cached)
async function fetchCommodityJson(commodity) {
    if (commodityJsonCache[commodity]) {
        return commodityJsonCache[commodity];
    }
    const resp = await fetch(`./data/${commodity}.json`, { cache: "no-cache" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const doc = await resp.json();
    commodityJsonCache[commodity] = doc;
    return doc;
}

// Load real multi-timeframe historical data for the selected commodity
async function loadCommodityData() {
    const commodity = commoditySelect.value;
    const savedState = getSavedState(commodity);

    let realDoc = null;
    try {
        realDoc = await fetchCommodityJson(commodity);
        updateDataSourceBadge(realDoc.source || "Yahoo Finance", realDoc.updatedAt, false);
    } catch (err) {
        console.warn(`Could not fetch ./data/${commodity}.json; using simulated fallback:`, err);
        updateDataSourceBadge("Simulated Fallback", null, true);
    }

    timeframes.forEach(tf => {
        if (realDoc && realDoc.timeframes && Array.isArray(realDoc.timeframes[tf]) && realDoc.timeframes[tf].length > 0) {
            tfData[tf] = buildTimeframeData(commodity, tf, realDoc.timeframes[tf], {
                commodityName: realDoc.commodityName,
                symbol: realDoc.symbol,
                prefix: realDoc.prefix,
                unit: realDoc.unit,
                source: realDoc.source,
                updatedAt: realDoc.updatedAt
            });
        } else {
            tfData[tf] = generateCommodityData(commodity, tf);
        }

        // Update badge with actual bar count & span
        const badgeEl = document.getElementById(`badge-${tf}`);
        if (badgeEl && tfData[tf]) {
            const baseBadge = TIMEFRAME_META[tf]?.badge || tf;
            badgeEl.textContent = `${baseBadge} (${tfData[tf].prices.length} bars)`;
        }

        // Restore saved drawings safely (re-aligning by timestamp if available)
        if (savedState && savedState.tfManualPoints && Array.isArray(savedState.tfManualPoints[tf])) {
            const candles = tfData[tf].prices;
            tfManualPoints[tf] = savedState.tfManualPoints[tf]
                .map(pt => {
                    let idx = pt.index;
                    if (pt.ts) {
                        const found = candles.findIndex(c => c.ts === pt.ts);
                        if (found !== -1) idx = found;
                    }
                    if (idx < 0 || idx >= candles.length) return null;
                    const isTrough = ["Start", "2", "4", "A", "C"].includes(pt.label);
                    return {
                        label: pt.label,
                        index: idx,
                        ts: candles[idx].ts,
                        price: isTrough ? candles[idx].l : candles[idx].h
                    };
                })
                .filter(Boolean);
            tfShowAuto[tf] = Boolean(savedState.tfShowAuto?.[tf]);
        } else {
            tfManualPoints[tf] = [];
            tfShowAuto[tf] = false;
        }
    });

    if (!summaryData) {
        updateTickerFallback();
    }

    activeLabel = null;
    document.querySelectorAll(".tool-button").forEach(b => b.classList.remove("active"));

    setActiveTimeframe(activeTf);
    timeframes.forEach(tf => renderChart(tf));
}

// Change the focused timeframe
function setActiveTimeframe(tf) {
    activeTf = tf;

    timeframes.forEach(t => {
        const card = document.getElementById(`card-${t}`);
        if (card) {
            if (t === tf) card.classList.add("active-chart");
            else card.classList.remove("active-chart");
        }
    });

    activeTfIndicator.textContent = `${tfNames[tf]} Chart`;

    updateFibonacciPanel();
    updateValidationSidebar();

    if (activeLabel) {
        setInstruction(`Drawing Mode Active: Click a candlestick on the active chart to place Wave [${activeLabel}].`, "info");
    } else {
        setInstruction(`Hover over any chart to inspect historical OHLCV bars. Select a wave label on the right to draw manually on the ${tfNames[tf]} chart.`, "info");
    }
}

// Update Fibonacci panel elements
function updateFibonacciPanel() {
    const tf = activeTf;
    const dataObj = tfData[tf];
    if (!dataObj) return;

    let fibSource = null;
    const prefix = dataObj.prefix;

    const manualPts = tfManualPoints[tf];
    const startPt = manualPts.find(p => p.label === "Start");
    const w1Pt = manualPts.find(p => p.label === "1");

    if (startPt && w1Pt) {
        fibSource = calculateFibLevels(startPt.price, w1Pt.price);
    } else if (tfShowAuto[tf]) {
        const autoStart = dataObj.wavePoints.find(p => p.label === "Start");
        const autoW1 = dataObj.wavePoints.find(p => p.label === "1");
        if (autoStart && autoW1) {
            fibSource = calculateFibLevels(autoStart.price, autoW1.price);
        }
    }

    if (fibSource) {
        fib161.textContent = `${prefix}${fibSource["161.8%"].toFixed(2)}`;
        fib100.textContent = `${prefix}${fibSource["100.0%"].toFixed(2)}`;
        fib61.textContent = `${prefix}${fibSource["61.8%"].toFixed(2)}`;
        fib50.textContent = `${prefix}${fibSource["50.0%"].toFixed(2)}`;
        fib38.textContent = `${prefix}${fibSource["38.2%"].toFixed(2)}`;
        fib0.textContent = `${prefix}${fibSource["0.0%"].toFixed(2)}`;
    } else {
        [fib161, fib100, fib61, fib50, fib38, fib0].forEach(el => el.textContent = "-");
    }
}

// Update Validation sidebar elements
function updateValidationSidebar() {
    const tf = activeTf;
    const dataObj = tfData[tf];
    if (!dataObj) return;

    const sourcePoints = tfShowAuto[tf]
        ? dataObj.wavePoints
        : tfManualPoints[tf];

    const result = validateElliottWaves(sourcePoints);

    validationStatus.className = `status-badge ${result.status}`;
    validationStatus.textContent = result.status;
    validationMsg.textContent = result.message;

    rulesChecklist.innerHTML = "";
    result.errors.forEach(err => {
        const item = document.createElement("div");
        item.className = `rule-card ${err.passed ? "passed" : (err.pending ? "pending" : "failed")}`;

        let icon = "✓";
        if (err.pending) icon = "?";
        else if (!err.passed) icon = "✗";

        item.innerHTML = `
            <div class="rule-icon-status">${icon}</div>
            <div class="rule-content">
                <span class="rule-title">${err.title || err.rule}</span>
                <span class="rule-desc">${err.desc || err.text}</span>
            </div>
        `;
        rulesChecklist.appendChild(item);
    });
}

// Canvas Painting Engine
function renderChart(tf) {
    const canvas = chartCanvases[tf];
    const ctx = chartCtxs[tf];
    const dataObj = tfData[tf];

    if (!canvas || !ctx || !dataObj) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (rect.width === 0 || rect.height === 0) return;

    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;

    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, "#090d16");
    gradient.addColorStop(1, "#04070d");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);

    const plotW = w - PAD_L - PAD_R;
    const plotH = h - PAD_T - PAD_B;

    const candles = dataObj.prices;
    const len = candles.length;
    if (len === 0) return;

    // Find Price Limits
    let minP = Infinity;
    let maxP = -Infinity;
    candles.forEach(c => {
        if (c.l < minP) minP = c.l;
        if (c.h > maxP) maxP = c.h;
    });

    const diff = maxP - minP;
    const padP = diff * 0.1 || 1; // 10% vertical padding for wave labels
    const maxBound = maxP + padP;
    const minBound = minP - padP;

    const getX = (idx) => PAD_L + (len > 1 ? (idx / (len - 1)) * plotW : plotW / 2);
    const getY = (price) => PAD_T + (1 - (price - minBound) / (maxBound - minBound)) * plotH;
    const getPriceVal = (yCoord) => {
        const val = minBound + (1 - (yCoord - PAD_T) / plotH) * (maxBound - minBound);
        return parseFloat(val.toFixed(2));
    };

    // 1. Draw Grid Lines & Axis Labels
    drawGridLines(ctx, getX, getY, getPriceVal, w, h, plotW, plotH, candles, dataObj.prefix);

    // 2. Draw Timeframe Watermark in background
    ctx.save();
    ctx.fillStyle = "rgba(56, 189, 248, 0.03)";
    ctx.font = "800 4.2rem 'Outfit'";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${dataObj.symbol || ""} ${tf.toUpperCase()}`.trim(), (w - PAD_R) / 2, h / 2);
    ctx.restore();

    // 3. Draw Volume Bars (Subtle Overlay)
    drawVolumeOverlay(ctx, candles, getX, h, plotW, plotH);

    // 4. Draw Candlesticks
    drawCandlesticks(ctx, candles, getX, getY, plotW, len);

    // Reset collision label tracker
    labelBoundingBoxes[tf] = [];

    // 5. Draw Active Rules Overlays (Overlap alerts, retracement alerts)
    drawRuleViolationsOverlays(ctx, tf, getX, getY);

    // 6. Draw Wave Overlays (Auto-detected or Manual)
    if (tfShowAuto[tf]) {
        drawWavePoints(ctx, tf, dataObj.wavePoints, getX, getY, h, "#fbbf24");
    }
    if (tfManualPoints[tf].length > 0) {
        drawWavePoints(ctx, tf, tfManualPoints[tf], getX, getY, h, "#10b981");
    }

    // 7. Draw Snapping crosshair overlay & OHLCV tooltip
    drawCrosshairAndSnapping(ctx, tf, getX, getY, plotW, w, h, candles, dataObj.prefix);
}

// Helper: Grid Lines
function drawGridLines(ctx, getX, getY, getPriceVal, w, h, plotW, plotH, candles, prefix) {
    ctx.save();
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
    ctx.font = "500 10px 'JetBrains Mono'";
    ctx.fillStyle = "#6b7280";

    // Horizontal grid & price indicators
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
        const y = PAD_T + (i / steps) * plotH;
        const price = getPriceVal(y);

        ctx.beginPath();
        ctx.setLineDash([4, 4]);
        ctx.moveTo(PAD_L, y);
        ctx.lineTo(w - PAD_R, y);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(`${prefix}${price.toFixed(2)}`, w - PAD_R + 6, y);
    }

    // Vertical grid & timestamps (adaptive count so labels never crowd)
    const vSteps = plotW < 420 ? 4 : 6;
    for (let i = 0; i < vSteps; i++) {
        const idx = Math.floor((i / (vSteps - 1)) * (candles.length - 1));
        const x = getX(idx);
        const candle = candles[idx];

        ctx.beginPath();
        ctx.setLineDash([2, 4]);
        ctx.moveTo(x, PAD_T);
        ctx.lineTo(x, h - PAD_B);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.textAlign = i === 0 ? "left" : (i === vSteps - 1 ? "right" : "center");
        ctx.textBaseline = "top";
        ctx.fillText(candle.time, x, h - PAD_B + 6);
    }
    ctx.restore();
}

// Helper: Volume Bar Overlay
function drawVolumeOverlay(ctx, candles, getX, h, plotW, plotH) {
    let maxV = 0;
    candles.forEach(c => { if (c.v > maxV) maxV = c.v; });
    if (maxV === 0) return;

    ctx.save();
    const barW = Math.max(1, Math.min(8, (plotW / candles.length) * 0.6));

    candles.forEach((c, idx) => {
        if (!c.v) return;
        const x = getX(idx);
        const volHeight = (c.v / maxV) * (plotH * 0.16);
        const y = h - PAD_B - volHeight;

        ctx.fillStyle = c.c >= c.o ? "rgba(16, 185, 129, 0.08)" : "rgba(244, 63, 94, 0.08)";
        ctx.fillRect(x - barW / 2, y, barW, volHeight);
    });
    ctx.restore();
}

// Helper: Candlesticks (scales cleanly from 80 to 270+ bars)
function drawCandlesticks(ctx, candles, getX, getY, plotW, len) {
    ctx.save();
    const spacing = plotW / Math.max(1, len);
    const barW = Math.max(1.2, Math.min(10, spacing * 0.68));
    ctx.lineWidth = len > 150 ? 0.9 : 1.2;

    candles.forEach((c, idx) => {
        const x = getX(idx);
        const yOpen = getY(c.o);
        const yClose = getY(c.c);
        const yHigh = getY(c.h);
        const yLow = getY(c.l);
        const isBull = c.c >= c.o;

        ctx.strokeStyle = isBull ? "#10b981" : "#f43f5e";
        ctx.fillStyle = isBull ? "rgba(16, 185, 129, 0.55)" : "rgba(244, 63, 94, 0.55)";

        // Wick
        ctx.beginPath();
        ctx.moveTo(x, yHigh);
        ctx.lineTo(x, yLow);
        ctx.stroke();

        // Body
        const topY = Math.min(yOpen, yClose);
        const botY = Math.max(yOpen, yClose);
        const height = Math.max(1, botY - topY);

        ctx.fillRect(x - barW / 2, topY, barW, height);
        if (barW >= 2.2) {
            ctx.strokeRect(x - barW / 2, topY, barW, height);
        }
    });
    ctx.restore();
}

// Helper: Visual Overlays for Broken Rules
function drawRuleViolationsOverlays(ctx, tf, getX, getY) {
    if (tfShowAuto[tf]) return;

    const manualPts = tfManualPoints[tf];
    const result = validateElliottWaves(manualPts);
    if (!result.errors) return;

    ctx.save();
    result.errors.forEach(err => {
        if (!err.passed && !err.pending) {
            if (err.rule === "Rule 2" && err.metrics) {
                const w1Pt = manualPts.find(p => p.label === "1");
                const w4Pt = manualPts.find(p => p.label === "4");

                if (w1Pt && w4Pt) {
                    const xStart = getX(w1Pt.index);
                    const xEnd = getX(w4Pt.index);
                    const y1 = getY(err.metrics.overlapZoneStart);
                    const y4 = getY(err.metrics.overlapZoneEnd);

                    ctx.fillStyle = "rgba(244, 63, 94, 0.1)";
                    ctx.fillRect(xStart, Math.min(y1, y4), xEnd - xStart, Math.abs(y4 - y1));

                    ctx.strokeStyle = "rgba(244, 63, 94, 0.5)";
                    ctx.lineWidth = 1;
                    ctx.setLineDash([2, 3]);

                    ctx.beginPath();
                    ctx.moveTo(xStart, y1);
                    ctx.lineTo(xEnd, y1);
                    ctx.moveTo(xStart, y4);
                    ctx.lineTo(xEnd, y4);
                    ctx.stroke();
                }
            }

            if (err.rule === "Rule 1" && err.metrics) {
                const startPt = manualPts.find(p => p.label === "Start");
                const w2Pt = manualPts.find(p => p.label === "2");
                if (startPt && w2Pt) {
                    const limitY = getY(err.metrics.limitLine);
                    const x0 = getX(startPt.index);
                    const x2 = getX(w2Pt.index);

                    ctx.strokeStyle = "rgba(244, 63, 94, 0.65)";
                    ctx.lineWidth = 1;
                    ctx.setLineDash([3, 3]);
                    ctx.beginPath();
                    ctx.moveTo(x0, limitY);
                    ctx.lineTo(x2, limitY);
                    ctx.stroke();
                }
            }
        }
    });
    ctx.restore();
}

// Helper: Render wave labels on canvas
function drawWavePoints(ctx, tf, points, getX, getY, h, color) {
    if (!points || points.length === 0) return;

    const sorted = [...points].sort((a, b) => a.index - b.index);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    sorted.forEach((p, idx) => {
        const x = getX(p.index);
        const y = getY(p.price);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();

    points.forEach(p => {
        const x = getX(p.index);
        const priceY = getY(p.price);

        // Place peaks above and troughs below (handling both bullish and bearish impulses)
        const isTrough = p.type ? p.type === "trough" : ["Start", "2", "4", "A", "C"].includes(p.label);
        const rawY = isTrough ? priceY + 20 : priceY - 20;
        const y = Math.max(PAD_T + 11, Math.min(h - PAD_B - 11, rawY));

        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, 2 * Math.PI);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.fillStyle = color === "#fbbf24" ? "#0f172a" : "#ffffff";
        ctx.font = "bold 9px 'JetBrains Mono'";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        const displayLabel = p.label === "Start" ? "0" : p.label;
        ctx.fillText(displayLabel, x, y);
        ctx.restore();

        labelBoundingBoxes[tf].push({
            label: p.label,
            cx: x,
            cy: y,
            radius: 13
        });
    });
}

// Helper: Render snapping crosshair & floating OHLCV tooltip
function drawCrosshairAndSnapping(ctx, tf, getX, getY, plotW, w, h, candles, prefix) {
    const tooltipEl = document.getElementById(`tooltip-${tf}`);
    const canvas = chartCanvases[tf];
    const mouseEvt = canvas._lastMouseEvt;

    if (!mouseEvt || isDragging) {
        if (tooltipEl) tooltipEl.style.opacity = "0";
        return;
    }

    const rect = canvas.getBoundingClientRect();
    const mx = mouseEvt.clientX - rect.left;
    const my = mouseEvt.clientY - rect.top;

    if (mx < PAD_L || mx > w - PAD_R || my < PAD_T || my > h - PAD_B) {
        if (tooltipEl) tooltipEl.style.opacity = "0";
        return;
    }

    const frac = (mx - PAD_L) / plotW;
    let idx = Math.round(frac * (candles.length - 1));
    idx = Math.max(0, Math.min(candles.length - 1, idx));
    if (tf === activeTf) hoverIndex = idx;

    const candle = candles[idx];

    let snapPrice = candle.c;
    if (tf === activeTf && activeLabel) {
        const isTrough = ["Start", "2", "4", "A", "C"].includes(activeLabel);
        snapPrice = isTrough ? candle.l : candle.h;
    }

    const sx = getX(idx);
    const sy = getY(snapPrice);

    ctx.save();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.3)";
    ctx.lineWidth = 0.8;
    ctx.setLineDash([3, 3]);

    ctx.beginPath();
    ctx.moveTo(sx, PAD_T);
    ctx.lineTo(sx, h - PAD_B);
    ctx.moveTo(PAD_L, sy);
    ctx.lineTo(w - PAD_R, sy);
    ctx.stroke();

    ctx.restore();
    ctx.save();
    ctx.strokeStyle = (tf === activeTf && activeLabel) ? "#fbbf24" : "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, 2 * Math.PI);
    ctx.stroke();

    // Right price badge
    ctx.font = "bold 10px 'JetBrains Mono'";
    const priceText = `${prefix}${snapPrice.toFixed(2)}`;
    const tw = ctx.measureText(priceText).width;
    ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
    ctx.fillRect(w - PAD_R + 1, sy - 8, tw + 10, 16);
    ctx.strokeStyle = (tf === activeTf && activeLabel) ? "#fbbf24" : "#38bdf8";
    ctx.strokeRect(w - PAD_R + 1, sy - 8, tw + 10, 16);
    ctx.fillStyle = "#f9fafb";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(priceText, w - PAD_R + 6, sy);

    // Bottom time badge
    const timeText = candle.time;
    const ttw = ctx.measureText(timeText).width;
    const boxX = Math.max(PAD_L, Math.min(w - PAD_R - ttw - 8, sx - ttw / 2 - 4));
    ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
    ctx.fillRect(boxX, h - PAD_B + 2, ttw + 8, 16);
    ctx.strokeRect(boxX, h - PAD_B + 2, ttw + 8, 16);
    ctx.fillStyle = "#f9fafb";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(timeText, boxX + 4, h - PAD_B + 5);
    ctx.restore();

    // Floating OHLCV tooltip card
    if (tooltipEl) {
        const barPct = candle.o ? ((candle.c - candle.o) / candle.o) * 100 : 0;
        const pctColor = barPct >= 0 ? "#10b981" : "#f43f5e";
        tooltipEl.innerHTML = `
            <div class="tooltip-date">${candle.date || candle.time}</div>
            <div>O: ${prefix}${candle.o.toFixed(2)} &nbsp; H: ${prefix}${candle.h.toFixed(2)}</div>
            <div>L: ${prefix}${candle.l.toFixed(2)} &nbsp; C: <strong style="color:${pctColor}">${prefix}${candle.c.toFixed(2)}</strong></div>
            <div>Chg: <span style="color:${pctColor}">${barPct >= 0 ? "+" : ""}${barPct.toFixed(2)}%</span> &nbsp; Vol: ${(candle.v || 0).toLocaleString()}</div>
        `;
        const tipLeft = mx > w * 0.55 ? Math.max(10, mx - 185) : Math.min(w - PAD_R - 180, mx + 14);
        const tipTop = Math.max(10, Math.min(h - 95, my - 20));
        tooltipEl.style.left = `${tipLeft}px`;
        tooltipEl.style.top = `${tipTop}px`;
        tooltipEl.style.opacity = "1";
    }
}

// Mouse Event: DOWN
function handleMouseDown(tf, e) {
    if (tf !== activeTf) {
        setActiveTimeframe(tf);
    }

    const canvas = chartCanvases[tf];
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    // Hit test for dragging placed wave markers
    const clickedLabel = labelBoundingBoxes[tf].find(box => {
        const dist = Math.hypot(mx - box.cx, my - box.cy);
        return dist <= box.radius;
    });

    if (clickedLabel) {
        // If dragging an auto-detected wave, clone auto points into manual points so user can tweak them directly!
        if (tfShowAuto[tf] && tfManualPoints[tf].length === 0 && tfData[tf]?.wavePoints?.length) {
            tfManualPoints[tf] = tfData[tf].wavePoints.map(p => ({ ...p }));
        }
        isDragging = true;
        draggedLabel = clickedLabel.label;
        canvas.classList.add("grabbing");
        setInstruction(`Adjusting Wave label: Drag Wave [${draggedLabel}] and release to snap onto pivots.`, "info");
        tfShowAuto[tf] = false;
        return;
    }

    // Place label mode
    if (activeLabel && hoverIndex !== -1) {
        const dataObj = tfData[tf];
        const candle = dataObj.prices[hoverIndex];
        if (!candle) return;

        const isTrough = ["Start", "2", "4", "A", "C"].includes(activeLabel);
        const price = isTrough ? candle.l : candle.h;

        tfManualPoints[tf] = tfManualPoints[tf].filter(p => p.label !== activeLabel);
        tfManualPoints[tf].push({
            label: activeLabel,
            index: hoverIndex,
            ts: candle.ts,
            price: price,
            type: isTrough ? "trough" : "peak"
        });

        tfShowAuto[tf] = false;
        activeLabel = null;

        document.querySelectorAll(".tool-button").forEach(btn => btn.classList.remove("active"));

        saveStateToStorage();
        updateFibonacciPanel();
        updateValidationSidebar();
        renderChart(tf);
        setInstruction("Label successfully placed. You can drag and reposition label points directly on the chart.", "success");
    }
}

// Mouse Event: MOVE
function handleMouseMove(tf, e) {
    const canvas = chartCanvases[tf];
    canvas._lastMouseEvt = e;

    if (isDragging && draggedLabel && tf === activeTf) {
        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const plotW = rect.width - PAD_L - PAD_R;
        const candles = tfData[tf].prices;

        const frac = (mx - PAD_L) / plotW;
        let idx = Math.round(frac * (candles.length - 1));
        idx = Math.max(0, Math.min(candles.length - 1, idx));

        const candle = candles[idx];
        const existing = tfManualPoints[tf].find(p => p.label === draggedLabel);
        const isTrough = existing?.type
            ? existing.type === "trough"
            : ["Start", "2", "4", "A", "C"].includes(draggedLabel);
        const price = isTrough ? candle.l : candle.h;

        tfManualPoints[tf] = tfManualPoints[tf].filter(p => p.label !== draggedLabel);
        tfManualPoints[tf].push({
            label: draggedLabel,
            index: idx,
            ts: candle.ts,
            price: price,
            type: isTrough ? "trough" : "peak"
        });

        updateValidationSidebar();
        updateFibonacciPanel();
    }

    renderChart(tf);
}

// Mouse Event: UP
function handleMouseUp(tf) {
    if (isDragging) {
        isDragging = false;
        draggedLabel = null;

        const canvas = chartCanvases[tf];
        if (canvas) canvas.classList.remove("grabbing");

        saveStateToStorage();
        setActiveTimeframe(tf);
    }
}

// Mouse Event: LEAVE
function handleMouseLeave(tf) {
    const canvas = chartCanvases[tf];
    if (canvas) canvas._lastMouseEvt = null;
    const tooltipEl = document.getElementById(`tooltip-${tf}`);
    if (tooltipEl) tooltipEl.style.opacity = "0";
    renderChart(tf);
}

// Setup Header & Button Event Listeners
function setupEventListeners() {
    commoditySelect.addEventListener("change", () => {
        loadCommodityData();
    });

    waveSelector.addEventListener("click", (e) => {
        const btn = e.target.closest(".tool-button");
        if (!btn) return;

        const label = btn.getAttribute("data-wave");

        if (activeLabel === label) {
            activeLabel = null;
            btn.classList.remove("active");
            setInstruction(`Hover over any chart to inspect historical OHLCV bars. Select a wave label below to draw manually.`, "info");
        } else {
            document.querySelectorAll(".tool-button").forEach(b => b.classList.remove("active"));
            activeLabel = label;
            btn.classList.add("active");
            setInstruction(`Placement Active: Hover over the active ${tfNames[activeTf]} chart and click to place Wave [${activeLabel}].`, "info");
        }
    });

    // Auto-Detect click (runs ZigZag/Elliott Wave scan on real historical prices)
    btnAutoDetect.addEventListener("click", () => {
        const tf = activeTf;
        tfShowAuto[tf] = true;
        tfManualPoints[tf] = [];
        activeLabel = null;

        document.querySelectorAll(".tool-button").forEach(b => b.classList.remove("active"));

        saveStateToStorage();
        updateFibonacciPanel();
        updateValidationSidebar();
        renderChart(tf);

        const count = tfData[tf]?.wavePoints?.length || 0;
        setInstruction(
            count >= 6
                ? `Auto-Detected ${count} real swing pivots on the ${tfNames[tf]} chart. Drag any marker directly to adjust it.`
                : `Not enough clear swing pivots detected on the ${tfNames[tf]} chart yet — place labels manually.`,
            count >= 6 ? "success" : "info"
        );
    });

    // Optional Live Tick Simulator Toggle
    btnLiveToggle.addEventListener("click", () => {
        isSimulating = !isSimulating;
        btnLiveToggle.textContent = isSimulating ? "⏸ Stop Simulation" : "▶ Simulate Ticks";
        btnLiveToggle.style.borderColor = isSimulating ? "var(--accent-gold)" : "";
        btnLiveToggle.style.color = isSimulating ? "var(--accent-gold)" : "";
        setInstruction(
            isSimulating
                ? "Tick simulation enabled: applying synthetic ticks to the latest candle for live testing."
                : "Tick simulation paused: displaying unmodified historical market candles.",
            "info"
        );
    });

    // Reset Drawing
    btnResetDrawing.addEventListener("click", () => {
        const tf = activeTf;
        tfManualPoints[tf] = [];
        tfShowAuto[tf] = false;
        activeLabel = null;

        document.querySelectorAll(".tool-button").forEach(b => b.classList.remove("active"));

        saveStateToStorage();
        updateFibonacciPanel();
        updateValidationSidebar();
        renderChart(tf);
        setInstruction("Active timeframe drawing board has been reset.", "info");
    });

    // Clear All
    btnClearAll.addEventListener("click", () => {
        const commodity = commoditySelect.value;
        timeframes.forEach(tf => {
            tfManualPoints[tf] = [];
            tfShowAuto[tf] = false;
        });
        activeLabel = null;
        document.querySelectorAll(".tool-button").forEach(b => b.classList.remove("active"));

        localStorage.removeItem(`elliott_state_v2_${commodity}`);

        updateFibonacciPanel();
        updateValidationSidebar();
        timeframes.forEach(tf => renderChart(tf));
        setInstruction("All timeframes cleared and local annotations removed.", "info");
    });

    // Window Maximization Handlers
    timeframes.forEach(tf => {
        const btn = document.getElementById(`max-${tf}`);
        if (btn) {
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                toggleMaximize(tf);
            });
        }
    });
}

// Window Maximize Toggle Logic
function toggleMaximize(tf) {
    const grid = document.getElementById("chartsGrid");
    const card = document.getElementById(`card-${tf}`);
    const btn = document.getElementById(`max-${tf}`);

    if (maximizedTf === tf) {
        grid.classList.remove("maximized-view");
        card.classList.remove("maximized");
        maximizedTf = null;
        btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>`;
    } else {
        grid.classList.add("maximized-view");
        card.classList.add("maximized");
        maximizedTf = tf;
        btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7"/></svg>`;
        setActiveTimeframe(tf);
    }

    setTimeout(() => {
        timeframes.forEach(t => renderChart(t));
    }, 50);
}

// Setup Collapsible Accordions for educational panel
function setupAccordions() {
    accordionHeaders.forEach(header => {
        header.addEventListener("click", () => {
            const item = header.parentElement;
            const isActive = item.classList.contains("active");

            document.querySelectorAll(".accordion-item").forEach(el => el.classList.remove("active"));

            if (!isActive) {
                item.classList.add("active");
            }
        });
    });
}

// Optional Background Task: Simulated tick updates (only active when user opts in)
function runSimulationStep() {
    if (!isSimulating) return;

    const commodity = commoditySelect.value;
    const config = COMMODITY_CONFIGS[commodity];

    timeframes.forEach(tf => {
        const dataObj = tfData[tf];
        if (!dataObj || dataObj.prices.length === 0) return;

        const candles = dataObj.prices;
        const lastIdx = candles.length - 1;

        candles[lastIdx] = tickLastCandle(candles[lastIdx], config);

        if (Math.random() < 0.08) {
            const newCandle = spawnNewCandle(candles[lastIdx], config, tf);
            candles.push(newCandle);
            candles.shift();

            tfManualPoints[tf] = tfManualPoints[tf]
                .map(p => ({ ...p, index: p.index - 1 }))
                .filter(p => p.index >= 0);

            dataObj.wavePoints = dataObj.wavePoints
                .map(p => ({ ...p, index: p.index - 1 }))
                .filter(p => p.index >= 0);
        }
    });

    // Update active commodity in ticker during simulation
    const d1 = tfData["1d"];
    if (d1 && d1.prices.length >= 2) {
        const priceEl = document.getElementById(`ticker-${commodity}-price`);
        const changeEl = document.getElementById(`ticker-${commodity}-change`);
        const last = d1.prices[d1.prices.length - 1].c;
        const prev = d1.prices[d1.prices.length - 2].c;
        if (priceEl && changeEl && prev) {
            priceEl.textContent = `${config.prefix}${last.toFixed(2)}`;
            const pct = ((last - prev) / prev) * 100;
            const isUp = pct >= 0;
            changeEl.className = `ticker-change ${isUp ? "up" : "down"}`;
            changeEl.textContent = `${isUp ? "▲" : "▼"} ${Math.abs(pct).toFixed(2)}%`;
        }
    }

    updateFibonacciPanel();
    updateValidationSidebar();
    timeframes.forEach(tf => renderChart(tf));
}

// Fallback ticker update only when summary.json is unavailable
function updateTickerFallback() {
    Object.keys(COMMODITY_CONFIGS).forEach(key => {
        const conf = COMMODITY_CONFIGS[key];
        const priceEl = document.getElementById(`ticker-${key}-price`);
        const changeEl = document.getElementById(`ticker-${key}-change`);
        if (priceEl && changeEl) {
            priceEl.textContent = `${conf.prefix}${conf.basePrice.toFixed(2)}`;
            changeEl.className = "ticker-change up";
            changeEl.textContent = "▲ 0.00%";
        }
    });
}

// Local State Persistence (v2 keyed to real historical timeframes)
function saveStateToStorage() {
    const commodity = commoditySelect.value;
    const state = {
        tfManualPoints,
        tfShowAuto
    };
    localStorage.setItem(`elliott_state_v2_${commodity}`, JSON.stringify(state));
}

function getSavedState(commodity) {
    try {
        const data = localStorage.getItem(`elliott_state_v2_${commodity}`);
        return data ? JSON.parse(data) : null;
    } catch {
        return null;
    }
}

function setInstruction(msg, status) {
    instructionText.textContent = msg;
    instructionBanner.className = `notification-banner ${status}`;

    const iconEl = instructionBanner.querySelector(".notification-icon");
    if (iconEl) {
        iconEl.textContent = status === "success" ? "✅" : "💡";
    }
}

init();
