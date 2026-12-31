import {
    buildTimeframeData,
    generateCommodityData,
    validateElliottWaves,
    calculateFibLevels,
    tickLastCandle,
    spawnNewCandle,
    formatCommodityPrice,
    CATEGORY_ORDER,
    COMMODITY_CONFIGS,
    TIMEFRAME_META
} from './waveEngine.js';

// Application State
let activeCommodity = "soybeans"; // Default to Soybean (highlighted in reference watchlist)
let activeTf = "1d";
let activeLabel = null;
let isSimulating = false;
let maximizedTf = null;

const timeframes = ["15m", "1h", "1d", "1w"];
const tfNames = { "15m": "15 Minutes", "1h": "Hourly", "1d": "Daily", "1w": "Weekly" };

let tfData = { "15m": null, "1h": null, "1d": null, "1w": null };
let tfManualPoints = { "15m": [], "1h": [], "1d": [], "1w": [] };
let tfShowAuto = { "15m": false, "1h": false, "1d": false, "1w": false };

// Categorized watchlist expand/collapse state
const groupOpenState = {};
CATEGORY_ORDER.forEach(cat => {
    groupOpenState[cat.name] = cat.defaultOpen;
});
let watchlistQuery = "";

// Featured ticker keys in the top banner
const FEATURED_TICKER_KEYS = [
    "corn", "wheat", "soybeans", "cocoa", "coffee",
    "live_cattle", "gold", "silver", "crude", "sp500"
];

// In-memory cache for fetched real market JSON files
const commodityJsonCache = {};
let summaryData = null;

// Mouse tracking for drag-and-drop
let isDragging = false;
let draggedLabel = null;
let hoverIndex = -1;

// DOM Elements
const commoditySelect = document.getElementById("commoditySelect");
const liveTickerEl = document.getElementById("liveTicker");
const watchlistPanel = document.getElementById("watchlistPanel");
const watchlistBody = document.getElementById("watchlistBody");
const watchlistCount = document.getElementById("watchlistCount");
const watchlistSearch = document.getElementById("watchlistSearch");
const btnClearSearch = document.getElementById("btnClearSearch");
const btnToggleWatchlist = document.getElementById("btnToggleWatchlist");
const btnCloseWatchlist = document.getElementById("btnCloseWatchlist");
const btnExpandAllGroups = document.getElementById("btnExpandAllGroups");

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

// Chart layout padding constants
const PAD_T = 24;
const PAD_B = 26;
const PAD_L = 14;
const PAD_R = 76;

// Initialize the Application
async function init() {
    populateGroupedSelect();
    setupTimeframeCanvases();
    setupEventListeners();
    setupAccordions();

    // Restore last selected commodity if stored
    const savedCommodity = localStorage.getItem("elliott_active_commodity");
    if (savedCommodity && COMMODITY_CONFIGS[savedCommodity]) {
        activeCommodity = savedCommodity;
    }
    commoditySelect.value = activeCommodity;

    await loadSummaryTicker();
    renderWatchlist();
    await loadCommodityData();

    setInterval(runSimulationStep, 2500);
}

// Build grouped <optgroup> dropdown mirroring the watchlist categories
function populateGroupedSelect() {
    commoditySelect.innerHTML = "";
    CATEGORY_ORDER.forEach(cat => {
        const group = document.createElement("optgroup");
        group.label = cat.name;
        Object.entries(COMMODITY_CONFIGS).forEach(([key, cfg]) => {
            if (cfg.category === cat.name) {
                const opt = document.createElement("option");
                opt.value = key;
                opt.textContent = `${cfg.name} (${cfg.code})`;
                group.appendChild(opt);
            }
        });
        commoditySelect.appendChild(group);
    });
    commoditySelect.value = activeCommodity;
}

// Switch active commodity from watchlist, ticker, or dropdown
async function selectCommodity(key) {
    if (!COMMODITY_CONFIGS[key]) return;
    activeCommodity = key;
    commoditySelect.value = key;
    localStorage.setItem("elliott_active_commodity", key);
    renderWatchlist();
    highlightActiveTicker();
    await loadCommodityData();
}

// Render categorized collapsible Commodities Watchlist Picker
function renderWatchlist() {
    if (!watchlistBody) return;

    const query = watchlistQuery.trim().toLowerCase();
    const allKeys = Object.keys(COMMODITY_CONFIGS);
    if (watchlistCount) watchlistCount.textContent = allKeys.length;

    watchlistBody.innerHTML = "";
    let totalMatches = 0;

    CATEGORY_ORDER.forEach(cat => {
        const items = allKeys.filter(key => {
            const cfg = COMMODITY_CONFIGS[key];
            if (cfg.category !== cat.name) return false;
            if (!query) return true;
            return (
                cfg.code.toLowerCase().includes(query) ||
                cfg.name.toLowerCase().includes(query) ||
                cfg.symbol.toLowerCase().includes(query) ||
                cfg.category.toLowerCase().includes(query)
            );
        });

        if (items.length === 0) return;
        totalMatches += items.length;

        const isOpen = query ? true : Boolean(groupOpenState[cat.name]);

        const groupEl = document.createElement("div");
        groupEl.className = `wl-group${isOpen ? "" : " is-collapsed"}`;

        const headerEl = document.createElement("div");
        headerEl.className = "wl-group-header";
        headerEl.innerHTML = `
            <div class="wl-group-left">
                <span class="wl-chevron">▼</span>
                <span class="wl-group-dot"></span>
                <span class="wl-group-name">${cat.name}</span>
            </div>
            <span class="wl-group-count">${items.length}</span>
        `;
        headerEl.addEventListener("click", () => {
            groupOpenState[cat.name] = !groupOpenState[cat.name];
            renderWatchlist();
        });

        const rowsEl = document.createElement("div");
        rowsEl.className = "wl-group-rows";

        items.forEach(key => {
            const cfg = COMMODITY_CONFIGS[key];
            const entry = summaryData?.commodities?.[key];
            const decimals = cfg.decimals ?? 2;

            const priceVal = entry ? entry.price : cfg.basePrice;
            const highVal = entry ? entry.high : cfg.basePrice;
            const chgVal = entry ? entry.change : 0;
            const lastTime = entry ? entry.lastTime : "--:--:--";

            const chgClass = chgVal > 0 ? "pos" : (chgVal < 0 ? "neg" : "flat");
            const chgFormatted = chgVal > 0
                ? `+${formatCommodityPrice(chgVal, decimals)}`
                : formatCommodityPrice(chgVal, decimals);

            const rowEl = document.createElement("div");
            rowEl.className = `wl-row${key === activeCommodity ? " active-row" : ""}`;
            rowEl.dataset.key = key;
            rowEl.title = `${cfg.name} (${cfg.symbol}) — Click to load all 4 timeframes`;
            rowEl.innerHTML = `
                <span class="wl-sym">${cfg.code}</span>
                <span class="wl-desc">${cfg.name}</span>
                <span class="wl-last">${formatCommodityPrice(priceVal, decimals)}</span>
                <span class="wl-time">${lastTime}</span>
                <span class="wl-chg ${chgClass}">${chgFormatted}</span>
                <span class="wl-high">${formatCommodityPrice(highVal, decimals)}</span>
            `;
            rowEl.addEventListener("click", () => {
                selectCommodity(key);
            });
            rowsEl.appendChild(rowEl);
        });

        groupEl.appendChild(headerEl);
        groupEl.appendChild(rowsEl);
        watchlistBody.appendChild(groupEl);
    });

    if (totalMatches === 0) {
        watchlistBody.innerHTML = `<div class="wl-empty">No commodities match "${watchlistQuery}"</div>`;
    }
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

// Fetch real multi-commodity summary for the watchlist and top ticker
async function loadSummaryTicker() {
    try {
        const resp = await fetch("./data/summary.json", { cache: "no-cache" });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        summaryData = await resp.json();
        updateTickerFromSummary();
        updateDataSourceBadge(summaryData.source || "Yahoo Finance", summaryData.updatedAt, false);
    } catch (err) {
        console.warn("Could not load ./data/summary.json, falling back to local defaults:", err);
        summaryData = null;
        updateTickerFallback();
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

// Render featured clickable futures strip in top ticker
function updateTickerFromSummary() {
    if (!liveTickerEl) return;
    liveTickerEl.innerHTML = "";

    FEATURED_TICKER_KEYS.forEach(key => {
        const cfg = COMMODITY_CONFIGS[key];
        const entry = summaryData?.commodities?.[key];
        if (!cfg || !entry) return;

        const pct = Number(entry.changePct || 0);
        const isUp = pct >= 0;
        const decimals = cfg.decimals ?? 2;

        const li = document.createElement("li");
        li.className = `ticker-item${key === activeCommodity ? " active-ticker" : ""}`;
        li.dataset.key = key;
        li.innerHTML = `
            <span class="ticker-symbol">${cfg.name.toUpperCase()} (${cfg.code})</span>
            <span class="ticker-price" id="ticker-${key}-price">${cfg.prefix}${formatCommodityPrice(entry.price, decimals)}</span>
            <span class="ticker-change ${isUp ? "up" : "down"}" id="ticker-${key}-change">${isUp ? "▲" : "▼"} ${Math.abs(pct).toFixed(2)}%</span>
        `;
        li.addEventListener("click", () => selectCommodity(key));
        liveTickerEl.appendChild(li);
    });
}

function highlightActiveTicker() {
    if (!liveTickerEl) return;
    liveTickerEl.querySelectorAll(".ticker-item").forEach(li => {
        li.classList.toggle("active-ticker", li.dataset.key === activeCommodity);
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
    const commodity = activeCommodity;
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
                code: realDoc.code,
                category: realDoc.category,
                prefix: realDoc.prefix,
                unit: realDoc.unit,
                decimals: realDoc.decimals,
                source: realDoc.source,
                updatedAt: realDoc.updatedAt
            });
        } else {
            tfData[tf] = generateCommodityData(commodity, tf);
        }

        const badgeEl = document.getElementById(`badge-${tf}`);
        if (badgeEl && tfData[tf]) {
            const baseBadge = TIMEFRAME_META[tf]?.badge || tf;
            badgeEl.textContent = `${baseBadge} (${tfData[tf].prices.length} bars)`;
        }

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
                    const isTrough = pt.type ? pt.type === "trough" : ["Start", "2", "4", "A", "C"].includes(pt.label);
                    return {
                        label: pt.label,
                        index: idx,
                        ts: candles[idx].ts,
                        price: isTrough ? candles[idx].l : candles[idx].h,
                        type: isTrough ? "trough" : "peak"
                    };
                })
                .filter(Boolean);
            tfShowAuto[tf] = Boolean(savedState.tfShowAuto?.[tf]);
        } else {
            tfManualPoints[tf] = [];
            tfShowAuto[tf] = false;
        }
    });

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

    const cfg = COMMODITY_CONFIGS[activeCommodity];
    activeTfIndicator.textContent = `${cfg ? cfg.name : ""} • ${tfNames[tf]}`;

    updateFibonacciPanel();
    updateValidationSidebar();

    if (activeLabel) {
        setInstruction(`Drawing Mode Active: Click a candlestick on the active chart to place Wave [${activeLabel}].`, "info");
    } else {
        setInstruction(`Viewing ${cfg ? `${cfg.name} (${cfg.symbol})` : activeCommodity}. Hover any chart for OHLCV details, or pick a wave label on the right to draw.`, "info");
    }
}

// Update Fibonacci panel elements
function updateFibonacciPanel() {
    const tf = activeTf;
    const dataObj = tfData[tf];
    if (!dataObj) return;

    let fibSource = null;
    const prefix = dataObj.prefix || "";
    const decimals = dataObj.decimals ?? 2;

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
        fib161.textContent = `${prefix}${formatCommodityPrice(fibSource["161.8%"], decimals)}`;
        fib100.textContent = `${prefix}${formatCommodityPrice(fibSource["100.0%"], decimals)}`;
        fib61.textContent = `${prefix}${formatCommodityPrice(fibSource["61.8%"], decimals)}`;
        fib50.textContent = `${prefix}${formatCommodityPrice(fibSource["50.0%"], decimals)}`;
        fib38.textContent = `${prefix}${formatCommodityPrice(fibSource["38.2%"], decimals)}`;
        fib0.textContent = `${prefix}${formatCommodityPrice(fibSource["0.0%"], decimals)}`;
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

    let minP = Infinity;
    let maxP = -Infinity;
    candles.forEach(c => {
        if (c.l < minP) minP = c.l;
        if (c.h > maxP) maxP = c.h;
    });

    const diff = maxP - minP;
    const padP = diff * 0.1 || 1;
    const maxBound = maxP + padP;
    const minBound = minP - padP;

    const decimals = dataObj.decimals ?? 2;
    const prefix = dataObj.prefix || "";

    const getX = (idx) => PAD_L + (len > 1 ? (idx / (len - 1)) * plotW : plotW / 2);
    const getY = (price) => PAD_T + (1 - (price - minBound) / (maxBound - minBound)) * plotH;
    const getPriceVal = (yCoord) => minBound + (1 - (yCoord - PAD_T) / plotH) * (maxBound - minBound);

    drawGridLines(ctx, getX, getY, getPriceVal, w, h, plotW, plotH, candles, prefix, decimals);

    // Watermark
    ctx.save();
    ctx.fillStyle = "rgba(56, 189, 248, 0.032)";
    ctx.font = "800 3.6rem 'Outfit'";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${dataObj.code || dataObj.symbol || ""} ${tf.toUpperCase()}`.trim(), (w - PAD_R) / 2, h / 2);
    ctx.restore();

    drawVolumeOverlay(ctx, candles, getX, h, plotW, plotH);
    drawCandlesticks(ctx, candles, getX, getY, plotW, len);

    labelBoundingBoxes[tf] = [];

    drawRuleViolationsOverlays(ctx, tf, getX, getY);

    if (tfShowAuto[tf]) {
        drawWavePoints(ctx, tf, dataObj.wavePoints, getX, getY, h, "#fbbf24");
    }
    if (tfManualPoints[tf].length > 0) {
        drawWavePoints(ctx, tf, tfManualPoints[tf], getX, getY, h, "#10b981");
    }

    drawCrosshairAndSnapping(ctx, tf, getX, getY, plotW, w, h, candles, prefix, decimals);
}

// Helper: Grid Lines
function drawGridLines(ctx, getX, getY, getPriceVal, w, h, plotW, plotH, candles, prefix, decimals) {
    ctx.save();
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
    ctx.font = "500 10px 'JetBrains Mono'";
    ctx.fillStyle = "#6b7280";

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
        ctx.fillText(`${prefix}${formatCommodityPrice(price, decimals)}`, w - PAD_R + 6, y);
    }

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

// Helper: Candlesticks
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

        ctx.beginPath();
        ctx.moveTo(x, yHigh);
        ctx.lineTo(x, yLow);
        ctx.stroke();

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
function drawCrosshairAndSnapping(ctx, tf, getX, getY, plotW, w, h, candles, prefix, decimals) {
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

    ctx.font = "bold 10px 'JetBrains Mono'";
    const priceText = `${prefix}${formatCommodityPrice(snapPrice, decimals)}`;
    const tw = ctx.measureText(priceText).width;
    ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
    ctx.fillRect(w - PAD_R + 1, sy - 8, tw + 10, 16);
    ctx.strokeStyle = (tf === activeTf && activeLabel) ? "#fbbf24" : "#38bdf8";
    ctx.strokeRect(w - PAD_R + 1, sy - 8, tw + 10, 16);
    ctx.fillStyle = "#f9fafb";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(priceText, w - PAD_R + 6, sy);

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

    if (tooltipEl) {
        const barPct = candle.o ? ((candle.c - candle.o) / candle.o) * 100 : 0;
        const pctColor = barPct >= 0 ? "#10b981" : "#f43f5e";
        tooltipEl.innerHTML = `
            <div class="tooltip-date">${candle.date || candle.time}</div>
            <div>O: ${prefix}${formatCommodityPrice(candle.o, decimals)} &nbsp; H: ${prefix}${formatCommodityPrice(candle.h, decimals)}</div>
            <div>L: ${prefix}${formatCommodityPrice(candle.l, decimals)} &nbsp; C: <strong style="color:${pctColor}">${prefix}${formatCommodityPrice(candle.c, decimals)}</strong></div>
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

    const clickedLabel = labelBoundingBoxes[tf].find(box => {
        const dist = Math.hypot(mx - box.cx, my - box.cy);
        return dist <= box.radius;
    });

    if (clickedLabel) {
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

// Toggle Watchlist panel visibility and redraw charts to fit new width
function setWatchlistOpen(isOpen) {
    if (!watchlistPanel) return;
    watchlistPanel.classList.toggle("collapsed", !isOpen);
    if (btnToggleWatchlist) btnToggleWatchlist.classList.toggle("active", isOpen);
    setTimeout(() => {
        timeframes.forEach(tf => renderChart(tf));
    }, 50);
}

// Setup Header, Watchlist, & Button Event Listeners
function setupEventListeners() {
    commoditySelect.addEventListener("change", () => {
        selectCommodity(commoditySelect.value);
    });

    // Watchlist visibility toggles
    if (btnToggleWatchlist) {
        btnToggleWatchlist.classList.add("active");
        btnToggleWatchlist.addEventListener("click", () => {
            const currentlyClosed = watchlistPanel.classList.contains("collapsed");
            setWatchlistOpen(currentlyClosed);
        });
    }
    if (btnCloseWatchlist) {
        btnCloseWatchlist.addEventListener("click", () => setWatchlistOpen(false));
    }

    // Expand / Collapse all watchlist categories
    if (btnExpandAllGroups) {
        btnExpandAllGroups.addEventListener("click", () => {
            const allOpen = CATEGORY_ORDER.every(c => groupOpenState[c.name]);
            CATEGORY_ORDER.forEach(c => {
                groupOpenState[c.name] = !allOpen;
            });
            renderWatchlist();
        });
    }

    // Watchlist live search filter
    if (watchlistSearch) {
        watchlistSearch.addEventListener("input", (e) => {
            watchlistQuery = e.target.value;
            if (btnClearSearch) {
                btnClearSearch.classList.toggle("visible", watchlistQuery.length > 0);
            }
            renderWatchlist();
        });
    }
    if (btnClearSearch) {
        btnClearSearch.addEventListener("click", () => {
            watchlistQuery = "";
            watchlistSearch.value = "";
            btnClearSearch.classList.remove("visible");
            renderWatchlist();
            watchlistSearch.focus();
        });
    }

    // Wave Palette Selectors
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

    // Auto-Detect click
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
        timeframes.forEach(tf => {
            tfManualPoints[tf] = [];
            tfShowAuto[tf] = false;
        });
        activeLabel = null;
        document.querySelectorAll(".tool-button").forEach(b => b.classList.remove("active"));

        localStorage.removeItem(`elliott_state_v2_${activeCommodity}`);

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

// Optional Background Task: Simulated tick updates
function runSimulationStep() {
    if (!isSimulating) return;

    const commodity = activeCommodity;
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

    const d1 = tfData["1d"];
    if (d1 && d1.prices.length >= 2) {
        const priceEl = document.getElementById(`ticker-${commodity}-price`);
        const changeEl = document.getElementById(`ticker-${commodity}-change`);
        const last = d1.prices[d1.prices.length - 1].c;
        const prev = d1.prices[d1.prices.length - 2].c;
        const decimals = config.decimals ?? 2;
        if (priceEl && changeEl && prev) {
            priceEl.textContent = `${config.prefix}${formatCommodityPrice(last, decimals)}`;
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

// Fallback ticker when summary.json is unavailable
function updateTickerFallback() {
    if (!liveTickerEl) return;
    liveTickerEl.innerHTML = "";
    FEATURED_TICKER_KEYS.forEach(key => {
        const conf = COMMODITY_CONFIGS[key];
        if (!conf) return;
        const li = document.createElement("li");
        li.className = `ticker-item${key === activeCommodity ? " active-ticker" : ""}`;
        li.dataset.key = key;
        li.innerHTML = `
            <span class="ticker-symbol">${conf.name.toUpperCase()} (${conf.code})</span>
            <span class="ticker-price" id="ticker-${key}-price">${conf.prefix}${formatCommodityPrice(conf.basePrice, conf.decimals)}</span>
            <span class="ticker-change up" id="ticker-${key}-change">▲ 0.00%</span>
        `;
        li.addEventListener("click", () => selectCommodity(key));
        liveTickerEl.appendChild(li);
    });
}

// Local State Persistence
function saveStateToStorage() {
    const state = {
        tfManualPoints,
        tfShowAuto
    };
    localStorage.setItem(`elliott_state_v2_${activeCommodity}`, JSON.stringify(state));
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
