import { generateCommodityData, validateElliottWaves, calculateFibLevels, tickLastCandle, spawnNewCandle, COMMODITY_CONFIGS } from './waveEngine.js';

// Application State
let activeTf = "1d";
let activeLabel = null; // Label currently selected in toolbar (Start, 1, 2, 3, 4, 5, A, B, C)
let isSimulating = true;
let maximizedTf = null; // Timeframe of the maximized chart, or null

const timeframes = ["15m", "1h", "1d", "1w"];
const tfNames = { "15m": "15 Minutes", "1h": "Hourly", "1d": "Daily", "1w": "Weekly" };

let tfData = { "15m": null, "1h": null, "1d": null, "1w": null };
let tfManualPoints = { "15m": [], "1h": [], "1d": [], "1w": [] };
let tfShowAuto = { "15m": false, "1h": false, "1d": false, "1w": false };

// Mouse tracking for drag-and-drop
let isDragging = false;
let draggedLabel = null; // e.g. "3" or "Start"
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
const labelBoundingBoxes = {}; // Store label screen coordinates for click detection

// Initialize the Application
function init() {
    setupTimeframeCanvases();
    loadCommodityData();
    setupEventListeners();
    setupAccordions();
    
    // Start Simulation Loop
    setInterval(runSimulationStep, 2500);
}

// Map each canvas to its context and install resize listeners
function setupTimeframeCanvases() {
    timeframes.forEach(tf => {
        const canvas = document.getElementById(`chart-${tf}`);
        if (canvas) {
            chartCanvases[tf] = canvas;
            chartCtxs[tf] = canvas.getContext("2d");
            labelBoundingBoxes[tf] = [];

            // Listeners for drawing & dragging
            canvas.addEventListener("mousedown", (e) => handleMouseDown(tf, e));
            canvas.addEventListener("mousemove", (e) => handleMouseMove(tf, e));
            canvas.addEventListener("mouseup", (e) => handleMouseUp(tf, e));
            canvas.addEventListener("mouseleave", (e) => handleMouseLeave(tf, e));
            
            // Focus chart on click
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

// Load data based on selected commodity
function loadCommodityData() {
    const commodity = commoditySelect.value;
    
    // Check if we have saved states
    const savedState = getSavedState(commodity);

    timeframes.forEach(tf => {
        if (savedState && savedState.tfManualPoints[tf]) {
            tfManualPoints[tf] = savedState.tfManualPoints[tf];
            tfShowAuto[tf] = savedState.tfShowAuto[tf];
        } else {
            tfManualPoints[tf] = [];
            tfShowAuto[tf] = false;
        }
        
        tfData[tf] = generateCommodityData(commodity, tf);
    });

    activeLabel = null;
    document.querySelectorAll(".tool-button").forEach(b => b.classList.remove("active"));
    
    setActiveTimeframe(activeTf);
    timeframes.forEach(tf => renderChart(tf));
}

// Change the focused timeframe
function setActiveTimeframe(tf) {
    activeTf = tf;
    
    // Update chart UI cards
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
    
    // Refresh instructions
    if (activeLabel) {
        setInstruction(`Drawing Mode Active: Click a candlestick on the active chart to place Wave [${activeLabel}].`, "info");
    } else {
        setInstruction(`Hover over the active ${tfNames[tf]} chart to inspect prices. Select a wave label below to draw manually.`, "info");
    }
}

// Update Fibonacci panel elements
function updateFibonacciPanel() {
    const tf = activeTf;
    const dataObj = tfData[tf];
    if (!dataObj) return;

    let fibSource = null;
    const prefix = dataObj.prefix;

    // Try calculating from user placed Wave 1 if both Start and 1 are placed
    const manualPts = tfManualPoints[tf];
    const startPt = manualPts.find(p => p.label === "Start");
    const w1Pt = manualPts.find(p => p.label === "1");

    if (startPt && w1Pt) {
        fibSource = calculateFibLevels(startPt.price, w1Pt.price);
    } else if (tfShowAuto[tf]) {
        // Fallback to auto-detected levels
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

    // Draw checkmarks / failures
    rulesChecklist.innerHTML = "";
    result.errors.forEach(err => {
        const item = document.createElement("div");
        item.className = `rule-card ${err.passed ? 'passed' : (err.pending ? 'pending' : 'failed')}`;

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

    // Rescale canvas for high pixel density
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    
    // Prevent drawing on collapsed canvases
    if (rect.width === 0 || rect.height === 0) return;
    
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;

    // Clear Canvas with rich dark background gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, "#090d16");
    gradient.addColorStop(1, "#04070d");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);

    // Padding parameters
    const padT = 25;
    const padB = 25;
    const padL = 15;
    const padR = 65; // Price scale bar
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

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
    const padP = diff * 0.08 || 1; // 8% vertical padding
    const maxBound = maxP + padP;
    const minBound = minP - padP;

    // Coordinate converters
    const getX = (idx) => padL + (idx / (len - 1)) * plotW;
    const getY = (price) => padT + (1 - (price - minBound) / (maxBound - minBound)) * plotH;
    const getPriceVal = (yCoord) => {
        const val = minBound + (1 - (yCoord - padT) / plotH) * (maxBound - minBound);
        return parseFloat(val.toFixed(2));
    };

    // 1. Draw Grid Lines
    drawGridLines(ctx, getX, getY, getPriceVal, padL, padR, padT, padB, w, h, plotW, plotH, candles, dataObj.prefix);

    // 2. Draw Timeframe Watermark in background
    ctx.save();
    ctx.fillStyle = "rgba(56, 189, 248, 0.025)";
    ctx.font = "800 5rem 'Outfit'";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tf.toUpperCase(), w / 2 - 25, h / 2);
    ctx.restore();

    // 3. Draw Volume Bars (Subtle Overlay)
    drawVolumeOverlay(ctx, candles, getX, padT, h, padB, plotH);

    // 4. Draw Candlesticks
    drawCandlesticks(ctx, candles, getX, getY, plotW, len);

    // Reset collision label tracker
    labelBoundingBoxes[tf] = [];

    // 5. Draw Active Rules Overlays (Overlap alerts, retracement alerts)
    drawRuleViolationsOverlays(ctx, tf, getX, getY, plotW);

    // 6. Draw Wave Overlays (Auto-detected or Manual)
    if (tfShowAuto[tf]) {
        drawWavePoints(ctx, tf, dataObj.wavePoints, getX, getY, "#fbbf24");
    }
    if (tfManualPoints[tf].length > 0) {
        drawWavePoints(ctx, tf, tfManualPoints[tf], getX, getY, "#10b981");
    }

    // 7. Draw Snapping crosshair overlay
    drawCrosshairAndSnapping(ctx, tf, getX, getY, plotW, plotH, padL, padR, padT, w, h, candles, dataObj.prefix);
}

// Helper: Grid Lines
function drawGridLines(ctx, getX, getY, getPriceVal, padL, padR, padT, padB, w, h, plotW, plotH, candles, prefix) {
    ctx.save();
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.03)";
    ctx.font = "500 0.65rem 'JetBrains Mono'";
    ctx.fillStyle = "#6b7280";

    // Horizontal grid & price indicators
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
        const y = padT + (i / steps) * plotH;
        const price = getPriceVal(y);

        ctx.beginPath();
        ctx.setLineDash([4, 4]);
        ctx.moveTo(padL, y);
        ctx.lineTo(w - padR, y);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(`${prefix}${price.toFixed(2)}`, w - padR + 6, y);
    }

    // Vertical grid & timestamps
    const vSteps = 5;
    for (let i = 0; i < vSteps; i++) {
        const idx = Math.floor((i / (vSteps - 1)) * (candles.length - 1));
        const x = getX(idx);
        const candle = candles[idx];

        ctx.beginPath();
        ctx.setLineDash([2, 4]);
        ctx.moveTo(x, padT);
        ctx.lineTo(x, h - padB);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(candle.time, x, h - padB + 6);
    }
    ctx.restore();
}

// Helper: Volume Bar Overlay
function drawVolumeOverlay(ctx, candles, getX, padT, h, padB, plotH) {
    let maxV = 0;
    candles.forEach(c => { if (c.v > maxV) maxV = c.v; });
    if (maxV === 0) return;

    ctx.save();
    const barW = Math.max(1, (ctx.canvas.width / window.devicePixelRatio / candles.length) * 0.5);
    
    candles.forEach((c, idx) => {
        const x = getX(idx);
        const volHeight = (c.v / maxV) * (plotH * 0.15); // Up to 15% of chart height
        const y = h - padB - volHeight;
        
        ctx.fillStyle = c.c >= c.o ? "rgba(16, 185, 129, 0.05)" : "rgba(244, 63, 94, 0.05)";
        ctx.fillRect(x - barW / 2, y, barW, volHeight);
    });
    ctx.restore();
}

// Helper: Candlesticks
function drawCandlesticks(ctx, candles, getX, getY, plotW, len) {
    ctx.save();
    const barW = Math.max(2, (plotW / len) * 0.65);
    
    candles.forEach((c, idx) => {
        const x = getX(idx);
        const yOpen = getY(c.o);
        const yClose = getY(c.c);
        const yHigh = getY(c.h);
        const yLow = getY(c.l);
        const isBull = c.c >= c.o;

        ctx.strokeStyle = isBull ? "#10b981" : "#f43f5e";
        ctx.fillStyle = isBull ? "rgba(16, 185, 129, 0.35)" : "rgba(244, 63, 94, 0.35)";
        ctx.lineWidth = 1.2;

        // Draw Wick
        ctx.beginPath();
        ctx.moveTo(x, yHigh);
        ctx.lineTo(x, yLow);
        ctx.stroke();

        // Draw Body
        const topY = Math.min(yOpen, yClose);
        const botY = Math.max(yOpen, yClose);
        const height = Math.max(1, botY - topY);

        ctx.fillRect(x - barW / 2, topY, barW, height);
        ctx.strokeRect(x - barW / 2, topY, barW, height);
    });
    ctx.restore();
}

// Helper: Visual Overlays for Broken Rules
function drawRuleViolationsOverlays(ctx, tf, getX, getY, plotW) {
    if (tfShowAuto[tf]) return; // Don't show overlays on auto-detect
    
    const manualPts = tfManualPoints[tf];
    const result = validateElliottWaves(manualPts);
    if (!result.errors) return;

    ctx.save();
    result.errors.forEach(err => {
        if (!err.passed && !err.pending) {
            // Overlap violation overlay
            if (err.rule === "Rule 2" && err.metrics) {
                const w1Pt = manualPts.find(p => p.label === "1");
                const w4Pt = manualPts.find(p => p.label === "4");
                
                if (w1Pt && w4Pt) {
                    const xStart = getX(w1Pt.index);
                    const xEnd = getX(w4Pt.index);
                    const y1 = getY(err.metrics.overlapZoneStart);
                    const y4 = getY(err.metrics.overlapZoneEnd);

                    // Glow background red overlap zone
                    ctx.fillStyle = "rgba(244, 63, 94, 0.08)";
                    ctx.fillRect(xStart, Math.min(y1, y4), xEnd - xStart, Math.abs(y4 - y1));

                    // Dash outlines
                    ctx.strokeStyle = "rgba(244, 63, 94, 0.4)";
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
            
            // Retracement violation line
            if (err.rule === "Rule 1" && err.metrics) {
                const startPt = manualPts.find(p => p.label === "Start");
                const w2Pt = manualPts.find(p => p.label === "2");
                if (startPt && w2Pt) {
                    const limitY = getY(err.metrics.limitLine);
                    const x0 = getX(startPt.index);
                    const x2 = getX(w2Pt.index);

                    ctx.strokeStyle = "rgba(244, 63, 94, 0.6)";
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
function drawWavePoints(ctx, tf, points, getX, getY, color) {
    if (points.length === 0) return;

    // Clone and sort by index
    const sorted = [...points].sort((a, b) => a.index - b.index);

    ctx.save();
    // 1. Draw connecting guides
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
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

    // 2. Draw labeled circles (peaks above, troughs below)
    points.forEach(p => {
        const x = getX(p.index);
        const priceY = getY(p.price);
        
        // Define positioning offset
        const isTrough = ["Start", "2", "4", "A", "C"].includes(p.label);
        const y = isTrough ? priceY + 22 : priceY - 22;

        ctx.save();
        // Drop shadow circle glow
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, 2 * Math.PI);
        ctx.fill();

        ctx.restore();

        // Label Text inside circle
        ctx.save();
        ctx.fillStyle = color === "#fbbf24" ? "#0f172a" : "#ffffff";
        ctx.font = "bold 9px 'JetBrains Mono'";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        
        const displayLabel = p.label === "Start" ? "0" : p.label;
        ctx.fillText(displayLabel, x, y);
        ctx.restore();

        // Save box coordinates for mouse hit tests
        labelBoundingBoxes[tf].push({
            label: p.label,
            cx: x,
            cy: y,
            radius: 12
        });
    });
}

// Helper: Render snappings & pointer hover crosshairs
function drawCrosshairAndSnapping(ctx, tf, getX, getY, plotW, plotH, padL, padR, padT, w, h, candles, prefix) {
    if (tf !== activeTf || isDragging) return;

    const canvas = chartCanvases[tf];
    const mouseEvt = canvas._lastMouseEvt;
    if (!mouseEvt) return;

    const rect = canvas.getBoundingClientRect();
    const mx = mouseEvt.clientX - rect.left;
    const my = mouseEvt.clientY - rect.top;

    // Bounds check
    if (mx < padL || mx > w - padR || my < padT || my > h - padB) return;

    // Compute hovered candle index
    const frac = (mx - padL) / plotW;
    let idx = Math.round(frac * (candles.length - 1));
    idx = Math.max(0, Math.min(candles.length - 1, idx));
    hoverIndex = idx;

    const candle = candles[idx];
    
    // Snapping logic based on wave target selection
    let snapPrice = candle.c;
    if (activeLabel) {
        const isTrough = ["Start", "2", "4", "A", "C"].includes(activeLabel);
        snapPrice = isTrough ? candle.l : candle.h;
    }

    const sx = getX(idx);
    const sy = getY(snapPrice);

    ctx.save();
    // 1. Draw dashed crosshair lines
    ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
    ctx.lineWidth = 0.8;
    ctx.setLineDash([3, 3]);

    ctx.beginPath();
    ctx.moveTo(sx, padT);
    ctx.lineTo(sx, h - padB);
    ctx.moveTo(padL, sy);
    ctx.lineTo(w - padR, sy);
    ctx.stroke();

    // 2. Pulse snapping target circle
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = activeLabel ? "#fbbf24" : "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, 5 + Math.sin(Date.now() / 100) * 1.5, 0, 2 * Math.PI);
    ctx.stroke();

    // 3. Render axis tooltip overlays
    ctx.restore();
    ctx.save();
    ctx.fillStyle = "#1e293b";
    ctx.font = "bold 0.65rem 'JetBrains Mono'";
    ctx.fillStyle = "#f9fafb";

    // Price badge on right axis
    const priceText = `${prefix}${snapPrice.toFixed(2)}`;
    const tw = ctx.measureText(priceText).width;
    ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
    ctx.fillRect(w - padR + 1, sy - 7, tw + 8, 14);
    ctx.strokeStyle = activeLabel ? "#fbbf24" : "#38bdf8";
    ctx.strokeRect(w - padR + 1, sy - 7, tw + 8, 14);
    ctx.fillStyle = "#f9fafb";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(priceText, w - padR + 5, sy);

    // Time badge at bottom axis
    const timeText = candle.time;
    const ttw = ctx.measureText(timeText).width;
    ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
    ctx.fillRect(sx - ttw / 2 - 4, h - padB + 1, ttw + 8, 14);
    ctx.strokeRect(sx - ttw / 2 - 4, h - padB + 1, ttw + 8, 14);
    ctx.fillStyle = "#f9fafb";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(timeText, sx, h - padB + 4);
    ctx.restore();
}

// Mouse Event: DOWN
function handleMouseDown(tf, e) {
    if (tf !== activeTf) return;

    const canvas = chartCanvases[tf];
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    // Check hit test for drag and drop
    const clickedLabel = labelBoundingBoxes[tf].find(box => {
        const dist = Math.hypot(mx - box.cx, my - box.cy);
        return dist <= box.radius;
    });

    if (clickedLabel) {
        isDragging = true;
        draggedLabel = clickedLabel.label;
        canvas.classList.add("grabbing");
        setInstruction(`Adjusting Wave label: Drag Wave [${draggedLabel}] and release to snap onto pivots.`, "info");
        
        // Disable auto-analysis mode if editing manually
        tfShowAuto[tf] = false;
        return;
    }

    // Place label mode
    if (activeLabel && hoverIndex !== -1) {
        const dataObj = tfData[tf];
        const candle = dataObj.prices[hoverIndex];
        
        // Snapping rules
        const isTrough = ["Start", "2", "4", "A", "C"].includes(activeLabel);
        const price = isTrough ? candle.l : candle.h;

        // Displace previous placement of this label
        tfManualPoints[tf] = tfManualPoints[tf].filter(p => p.label !== activeLabel);
        tfManualPoints[tf].push({
            label: activeLabel,
            index: hoverIndex,
            price: price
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

    if (isDragging && draggedLabel) {
        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        
        // Pad dimensions matching render
        const padL = 15;
        const padR = 65;
        const plotW = rect.width - padL - padR;
        const candles = tfData[tf].prices;

        // Calculate index
        const frac = (mx - padL) / plotW;
        let idx = Math.round(frac * (candles.length - 1));
        idx = Math.max(0, Math.min(candles.length - 1, idx));

        const candle = candles[idx];
        const isTrough = ["Start", "2", "4", "A", "C"].includes(draggedLabel);
        const price = isTrough ? candle.l : candle.h;

        // Reposition point in list
        tfManualPoints[tf] = tfManualPoints[tf].filter(p => p.label !== draggedLabel);
        tfManualPoints[tf].push({
            label: draggedLabel,
            index: idx,
            price: price
        });

        updateValidationSidebar();
        updateFibonacciPanel();
    }

    renderChart(tf);
}

// Mouse Event: UP
function handleMouseUp(tf, e) {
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
function handleMouseLeave(tf, e) {
    const canvas = chartCanvases[tf];
    if (canvas) canvas._lastMouseEvt = null;
    renderChart(tf);
}

// Setup Header & Button Event Listeners
function setupEventListeners() {
    commoditySelect.addEventListener("change", loadCommodityData);

    // Wave Palette Selectors
    waveSelector.addEventListener("click", (e) => {
        const btn = e.target.closest(".tool-button");
        if (!btn) return;

        const label = btn.getAttribute("data-wave");
        
        if (activeLabel === label) {
            activeLabel = null;
            btn.classList.remove("active");
            setInstruction(`Hover over the active ${tfNames[activeTf]} chart to inspect prices. Select a wave label below to draw manually.`, "info");
        } else {
            document.querySelectorAll(".tool-button").forEach(b => b.classList.remove("active"));
            activeLabel = label;
            btn.classList.add("active");
            setInstruction(`Placement Active: Hover over the active chart and click to place Wave [${activeLabel}].`, "info");
        }
    });

    // Auto-Detect click
    btnAutoDetect.addEventListener("click", () => {
        const tf = activeTf;
        tfShowAuto[tf] = true;
        tfManualPoints[tf] = []; // Clear custom drawing for active timeframe
        activeLabel = null;
        
        document.querySelectorAll(".tool-button").forEach(b => b.classList.remove("active"));
        
        saveStateToStorage();
        updateFibonacciPanel();
        updateValidationSidebar();
        renderChart(tf);
        setInstruction("Auto-Analysis scanner enabled: Visualizing core impulse and correction levels on chart.", "success");
    });

    // Live Simulator Toggle
    btnLiveToggle.addEventListener("click", () => {
        isSimulating = !isSimulating;
        btnLiveToggle.textContent = isSimulating ? "⏸ Pause Feed" : "▶ Resume Feed";
        btnLiveToggle.style.borderColor = isSimulating ? "" : "var(--success)";
        btnLiveToggle.style.color = isSimulating ? "" : "var(--success)";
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
        
        // Clear Local Storage
        localStorage.removeItem(`elliott_state_${commodity}`);
        
        updateFibonacciPanel();
        updateValidationSidebar();
        timeframes.forEach(tf => renderChart(tf));
        setInstruction("All timeframes cleared and local analysis deleted.", "info");
    });

    // Window Maximization Handlers
    timeframes.forEach(tf => {
        const btn = document.getElementById(`max-${tf}`);
        if (btn) {
            btn.addEventListener("click", (e) => {
                e.stopPropagation(); // Avoid chart selection click trigger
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
        // Restore Grid
        grid.classList.remove("maximized-view");
        card.classList.remove("maximized");
        maximizedTf = null;
        btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>`;
    } else {
        // Maximize Selected
        grid.classList.add("maximized-view");
        card.classList.add("maximized");
        maximizedTf = tf;
        btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7"/></svg>`;
        setActiveTimeframe(tf);
    }
    
    // Redraw all since grid elements resized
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

            // Close all
            document.querySelectorAll(".accordion-item").forEach(el => el.classList.remove("active"));
            
            if (!isActive) {
                item.classList.add("active");
            }
        });
    });
}

// Background Task: Live updates
function runSimulationStep() {
    if (!isSimulating) return;

    const commodity = commoditySelect.value;
    const config = COMMODITY_CONFIGS[commodity];
    
    timeframes.forEach(tf => {
        const dataObj = tfData[tf];
        if (!dataObj) return;

        const candles = dataObj.prices;
        const lastIdx = candles.length - 1;

        // 1. Tick the last candle values
        candles[lastIdx] = tickLastCandle(candles[lastIdx], config);

        // 2. Occasionally spawn a new candle (approx. 8% probability per step)
        if (Math.random() < 0.08) {
            const newCandle = spawnNewCandle(candles[lastIdx], config, tf);
            candles.push(newCandle);
            candles.shift(); // Evict oldest to maintain length

            // Shift user drawing annotations to the left to bind them to the same candlesticks
            tfManualPoints[tf] = tfManualPoints[tf].map(p => {
                return {
                    ...p,
                    index: p.index - 1
                };
            }).filter(p => p.index >= 0); // Evict if it scrolled out of left boundary

            // Similarly shift the predefined auto-detected points
            dataObj.wavePoints = dataObj.wavePoints.map(p => {
                return {
                    ...p,
                    index: p.index - 1
                };
            }).filter(p => p.index >= 0);
        }
    });

    // 3. Update the Top Ticker widget displays
    updateTickerWidget();

    // 4. Update displays & draw
    updateFibonacciPanel();
    updateValidationSidebar();
    timeframes.forEach(tf => renderChart(tf));
}

// Update DOM elements inside the Ticker Banner
function updateTickerWidget() {
    Object.keys(COMMODITY_CONFIGS).forEach(key => {
        const conf = COMMODITY_CONFIGS[key];
        const dataObj = tfData["1d"];
        if (!dataObj) return;

        const prices = dataObj.prices;
        if (prices.length < 2) return;

        // Current price simulation tick mapping
        let activePrice = prices[prices.length - 1].c;
        let basePrice = prices[0].c;
        
        // Introduce small differences for other feeds to simulate independence
        if (key !== commoditySelect.value) {
            // Apply slight random fluctuations to other ticker assets
            const changePct = 1 + (Math.random() - 0.5) * 0.001;
            activePrice = parseFloat((activePrice * (conf.basePrice / COMMODITY_CONFIGS[commoditySelect.value].basePrice) * changePct).toFixed(2));
            basePrice = parseFloat((basePrice * (conf.basePrice / COMMODITY_CONFIGS[commoditySelect.value].basePrice)).toFixed(2));
        }

        const priceEl = document.getElementById(`ticker-${key}-price`);
        const changeEl = document.getElementById(`ticker-${key}-change`);

        if (priceEl && changeEl) {
            const prefix = conf.prefix;
            priceEl.textContent = `${prefix}${activePrice.toFixed(2)}`;

            const pct = ((activePrice - basePrice) / basePrice) * 100;
            const isUp = pct >= 0;
            changeEl.className = `ticker-change ${isUp ? 'up' : 'down'}`;
            changeEl.textContent = `${isUp ? '▲' : '▼'} ${Math.abs(pct).toFixed(2)}%`;
        }
    });
}

// Local State Persistence
function saveStateToStorage() {
    const commodity = commoditySelect.value;
    const state = {
        tfManualPoints,
        tfShowAuto
    };
    localStorage.setItem(`elliott_state_${commodity}`, JSON.stringify(state));
}

function getSavedState(commodity) {
    const data = localStorage.getItem(`elliott_state_${commodity}`);
    return data ? JSON.parse(data) : null;
}

// Help utility mapping notifications
function setInstruction(msg, status) {
    instructionText.textContent = msg;
    instructionBanner.className = `notification-banner ${status}`;
    
    const iconEl = instructionBanner.querySelector(".notification-icon");
    if (iconEl) {
        iconEl.textContent = status === "success" ? "✅" : "💡";
    }
}

// Start execution
init();
