import { generateCommodityData, validateElliottWaves } from './waveEngine.js';

// Application State
const timeframes = ["15m", "1h", "1d", "1w"];
const tfNames = { "15m": "15 Minutes Chart", "1h": "1 Hour Chart", "1d": "Daily Chart", "1w": "Weekly Chart" };

let chartInstances = { "15m": null, "1h": null, "1d": null, "1w": null };
let tfData = { "15m": null, "1h": null, "1d": null, "1w": null };
let tfManualPoints = { "15m": [], "1h": [], "1d": [], "1w": [] };
let tfShowAuto = { "15m": false, "1h": false, "1d": false, "1w": false };

let activeTf = "1d"; // Default active chart for editing
let activeLabel = null; // Currently selected label for manual placement

// DOM Elements
const commoditySelect = document.getElementById("commoditySelect");
const waveSelector = document.getElementById("waveSelector");
const btnValidate = document.getElementById("btnValidate");
const btnAutoDetect = document.getElementById("btnAutoDetect");
const btnClear = document.getElementById("btnClear");
const instructionText = document.getElementById("instructionText");
const activeTfText = document.getElementById("activeTfText");

// Sidebar Elements
const validationStatus = document.getElementById("validationStatus");
const validationMsg = document.getElementById("validationMsg");
const ruleChecklist = document.getElementById("ruleChecklist");

// Fibonacci Elements
const fib100 = document.getElementById("fib100");
const fib61 = document.getElementById("fib61");
const fib50 = document.getElementById("fib50");
const fib38 = document.getElementById("fib38");
const fib0 = document.getElementById("fib0");

// Initialize App
function init() {
    loadCommodityData();
    setupEventListeners();
}

// Load data based on commodity selector
function loadCommodityData() {
    const commodity = commoditySelect.value;
    
    timeframes.forEach(tf => {
        tfData[tf] = generateCommodityData(commodity, tf);
        tfManualPoints[tf] = [];
        tfShowAuto[tf] = false;
    });
    
    // Reset manual editing state
    activeLabel = null;
    document.querySelectorAll(".tool-btn").forEach(btn => btn.classList.remove("active"));
    
    // Update labels and sidebar for active chart
    setActiveTimeframe(activeTf);
    
    // Render all 4 timeframe charts
    timeframes.forEach(tf => renderChart(tf));
}

// Set active timeframe for interactive labeling and sidebar updates
function setActiveTimeframe(tf) {
    activeTf = tf;
    
    document.querySelectorAll(".chart-card").forEach(card => {
        if (card.getAttribute("data-tf") === tf) {
            card.classList.add("active-chart");
        } else {
            card.classList.remove("active-chart");
        }
    });
    
    if (activeTfText) {
        activeTfText.textContent = tfNames[tf];
    }
    
    updateFibonacciPanel();
    
    if (tfShowAuto[tf]) {
        const result = validateElliottWaves(tfData[tf].wavePoints.filter(p => ["Start", "1", "2", "3", "4", "5"].includes(p.label)));
        renderValidationResult(result);
    } else if (tfManualPoints[tf].length > 0) {
        const result = validateElliottWaves(tfManualPoints[tf]);
        renderValidationResult(result);
    } else {
        resetValidationStatus();
    }
}

// Update Fibonacci panel UI for active timeframe
function updateFibonacciPanel() {
    const tf = activeTf;
    const currentTfData = tfData[tf];
    const customPoints = tfManualPoints[tf];
    let fibSource = null;
    
    if (customPoints && customPoints.length > 0) {
        // Calculate based on manual Wave 1 if placed
        const startPt = customPoints.find(p => p.label === "Start");
        const w1Pt = customPoints.find(p => p.label === "1");
        if (startPt && w1Pt) {
            const diff = w1Pt.price - startPt.price;
            fibSource = {
                "100.0%": w1Pt.price,
                "61.8%": startPt.price + diff * 0.618,
                "50.0%": startPt.price + diff * 0.5,
                "38.2%": startPt.price + diff * 0.382,
                "0.0%": startPt.price
            };
        }
    }
    
    if (!fibSource && tfShowAuto[tf] && currentTfData) {
        // Use auto-detect levels
        fibSource = currentTfData.fibonacci.wave1.levels;
    }
    
    const prefix = currentTfData ? currentTfData.prefix : "$";
    
    if (fibSource) {
        fib100.textContent = `${prefix}${fibSource["100.0%"].toFixed(2)}`;
        fib61.textContent = `${prefix}${fibSource["61.8%"].toFixed(2)}`;
        fib50.textContent = `${prefix}${fibSource["50.0%"].toFixed(2)}`;
        fib38.textContent = `${prefix}${fibSource["38.2%"].toFixed(2)}`;
        fib0.textContent = `${prefix}${fibSource["0.0%"].toFixed(2)}`;
    } else {
        fib100.textContent = "-";
        fib61.textContent = "-";
        fib50.textContent = "-";
        fib38.textContent = "-";
        fib0.textContent = "-";
    }
}

// Setup Event listeners
function setupEventListeners() {
    commoditySelect.addEventListener("change", loadCommodityData);
    
    // Chart Card Selection
    document.querySelectorAll(".chart-card").forEach(card => {
        card.addEventListener("click", () => {
            const tf = card.getAttribute("data-tf");
            if (tf && tf !== activeTf) {
                setActiveTimeframe(tf);
            }
        });
    });
    
    // Wave Selector Buttons
    waveSelector.addEventListener("click", (e) => {
        const btn = e.target.closest(".tool-btn");
        if (!btn) return;
        
        // Remove active class from all
        document.querySelectorAll(".tool-btn").forEach(b => b.classList.remove("active"));
        
        // Set new active label
        activeLabel = btn.getAttribute("data-wave");
        btn.classList.add("active");
        
        instructionText.innerHTML = `
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="16" x2="12" y2="12"></line>
                <line x1="12" y1="8" x2="12.01" y2="8"></line>
            </svg>
            <span>Placement Active: Click on any point on the active chart to place label <strong>Wave ${activeLabel}</strong>.</span>
        `;
    });
    
    btnValidate.addEventListener("click", () => {
        const tf = activeTf;
        if (tfShowAuto[tf]) {
            const result = validateElliottWaves(tfData[tf].wavePoints.filter(p => ["Start", "1", "2", "3", "4", "5"].includes(p.label)));
            renderValidationResult(result);
            return;
        }
        
        const result = validateElliottWaves(tfManualPoints[tf]);
        renderValidationResult(result);
    });
    
    btnAutoDetect.addEventListener("click", () => {
        timeframes.forEach(tf => {
            tfShowAuto[tf] = true;
            tfManualPoints[tf] = [];
        });
        activeLabel = null;
        document.querySelectorAll(".tool-btn").forEach(btn => btn.classList.remove("active"));
        
        instructionText.innerHTML = `
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color: #10b981;">
                <circle cx="12" cy="12" r="10"></circle>
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
            <span>Auto-Analysis Enabled: Visually displaying the complete Elliott 5-3 Wave Cycle and Fibonacci Targets on all charts.</span>
        `;
        
        setActiveTimeframe(activeTf);
        timeframes.forEach(tf => renderChart(tf));
    });
    
    btnClear.addEventListener("click", () => {
        timeframes.forEach(tf => {
            tfShowAuto[tf] = false;
            tfManualPoints[tf] = [];
        });
        activeLabel = null;
        document.querySelectorAll(".tool-btn").forEach(btn => btn.classList.remove("active"));
        
        setActiveTimeframe(activeTf);
        
        instructionText.innerHTML = `
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="16" x2="12" y2="12"></line>
                <line x1="12" y1="8" x2="12.01" y2="8"></line>
            </svg>
            <span>All labels cleared. Select a label from the toolbar to start manual placement on the active chart.</span>
        `;
        
        timeframes.forEach(tf => renderChart(tf));
    });
}

function resetValidationStatus() {
    validationStatus.className = "status-badge status-incomplete";
    validationStatus.textContent = "Incomplete";
    validationMsg.textContent = "No waves placed yet. Place waves Start, 1, 2, 3, 4, 5 on the active chart manually to check them.";
    ruleChecklist.innerHTML = "";
}

function renderValidationResult(result) {
    validationStatus.className = `status-badge status-${result.status}`;
    validationStatus.textContent = result.status;
    validationMsg.textContent = result.message;
    
    ruleChecklist.innerHTML = "";
    result.errors.forEach(err => {
        const item = document.createElement("div");
        item.className = `rule-item ${err.passed ? "rule-passed" : "rule-failed"}`;
        
        const icon = err.passed ? "✓" : "✗";
        
        item.innerHTML = `
            <span class="rule-icon">${icon}</span>
            <span class="rule-text">${err.text}</span>
        `;
        ruleChecklist.appendChild(item);
    });
}

// Render chart using Chart.js with High, Low, Close bars
function renderChart(tf) {
    const canvasId = `chart-${tf}`;
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    if (chartInstances[tf]) {
        chartInstances[tf].destroy();
    }
    
    const dataObj = tfData[tf];
    const highPrices = dataObj.prices.map(p => p.h);
    const lowPrices = dataObj.prices.map(p => p.l);
    const closePrices = dataObj.prices.map(p => p.c);
    
    // Prepare High, Low, Close bar datasets
    const datasets = [
        {
            type: 'bar',
            label: `High`,
            data: highPrices,
            backgroundColor: 'rgba(16, 185, 129, 0.85)',
            borderColor: '#10b981',
            borderWidth: 1,
            barPercentage: 0.9,
            categoryPercentage: 0.8
        },
        {
            type: 'bar',
            label: `Low`,
            data: lowPrices,
            backgroundColor: 'rgba(239, 68, 68, 0.85)',
            borderColor: '#ef4444',
            borderWidth: 1,
            barPercentage: 0.9,
            categoryPercentage: 0.8
        },
        {
            type: 'bar',
            label: `Close`,
            data: closePrices,
            backgroundColor: 'rgba(56, 189, 248, 0.85)',
            borderColor: '#38bdf8',
            borderWidth: 1,
            barPercentage: 0.9,
            categoryPercentage: 0.8
        }
    ];
    
    // Auto Waves dataset (Line overlay)
    if (tfShowAuto[tf]) {
        const autoLineData = new Array(closePrices.length).fill(null);
        dataObj.wavePoints.forEach(p => {
            autoLineData[p.index] = p.price;
        });
        
        datasets.push({
            type: 'line',
            label: 'Elliott Wave Cycle (Auto)',
            data: autoLineData,
            borderColor: '#f59e0b',
            borderWidth: 2,
            borderDash: [5, 5],
            pointBackgroundColor: '#f59e0b',
            pointBorderColor: '#ffffff',
            pointRadius: 6,
            pointHoverRadius: 8,
            showLine: true,
            spanGaps: true
        });
    }
    
    // Manual Waves dataset (Line overlay)
    if (tfManualPoints[tf].length > 0) {
        const sortedManual = [...tfManualPoints[tf]].sort((a, b) => a.index - b.index);
        
        const manualLineData = new Array(closePrices.length).fill(null);
        sortedManual.forEach(p => {
            manualLineData[p.index] = p.price;
        });
        
        datasets.push({
            type: 'line',
            label: 'My Placed Waves',
            data: manualLineData,
            borderColor: '#10b981',
            borderWidth: 2,
            borderDash: [3, 3],
            pointBackgroundColor: '#10b981',
            pointBorderColor: '#ffffff',
            pointRadius: 7,
            pointHoverRadius: 9,
            showLine: true,
            spanGaps: true
        });
    }
    
    chartInstances[tf] = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: dataObj.labels,
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.03)' },
                    ticks: { color: '#94a3b8', font: { size: 9 } }
                },
                y: {
                    grid: { color: 'rgba(255, 255, 255, 0.03)' },
                    ticks: { color: '#94a3b8', font: { size: 10 } }
                }
            },
            plugins: {
                legend: {
                    labels: { color: '#f1f5f9', font: { size: 11, weight: 'bold' } }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            let label = context.dataset.label || '';
                            if (label) label += ': ';
                            if (context.parsed.y !== null) {
                                label += dataObj.prefix + context.parsed.y.toFixed(2);
                            }
                            return label;
                        }
                    }
                }
            },
            onClick: (evt, elements, chart) => handleChartClick(tf, evt, elements, chart)
        },
        plugins: [{
            id: 'waveLabelsRenderer',
            afterDatasetsDraw: (chart) => {
                const { ctx } = chart;
                ctx.save();
                
                // Draw Auto labels (0, 1, 2, 3, 4, 5, A, B, C)
                if (tfShowAuto[tf]) {
                    const dsIdx = chart.data.datasets.findIndex(ds => ds.label === 'Elliott Wave Cycle (Auto)');
                    if (dsIdx !== -1) {
                        const datasetMeta = chart.getDatasetMeta(dsIdx);
                        dataObj.wavePoints.forEach((p) => {
                            const pointMeta = datasetMeta.data[p.index];
                            if (pointMeta && pointMeta.x !== undefined && pointMeta.y !== undefined) {
                                ctx.fillStyle = '#ffffff';
                                ctx.font = 'bold 12px Arial';
                                ctx.textAlign = 'center';
                                
                                const yOffset = p.type === 'peak' ? -18 : 22;
                                
                                ctx.beginPath();
                                ctx.arc(pointMeta.x, pointMeta.y + yOffset - 4, 10, 0, 2 * Math.PI);
                                ctx.fillStyle = '#f59e0b';
                                ctx.fill();
                                ctx.fillStyle = '#0f172a';
                                ctx.fillText(p.label === "Start" ? "0" : p.label, pointMeta.x, pointMeta.y + yOffset);
                            }
                        });
                    }
                }
                
                // Draw Manual Labels
                if (tfManualPoints[tf].length > 0) {
                    const dsIdx = chart.data.datasets.findIndex(ds => ds.label === 'My Placed Waves');
                    if (dsIdx !== -1) {
                        const datasetMeta = chart.getDatasetMeta(dsIdx);
                        tfManualPoints[tf].forEach(p => {
                            const pointMeta = datasetMeta.data[p.index];
                            if (pointMeta && pointMeta.x !== undefined && pointMeta.y !== undefined) {
                                ctx.fillStyle = '#ffffff';
                                ctx.font = 'bold 12px Arial';
                                ctx.textAlign = 'center';
                                
                                const isTrough = ["Start", "2", "4", "A", "C"].includes(p.label);
                                const yOffset = isTrough ? 22 : -18;
                                
                                ctx.beginPath();
                                ctx.arc(pointMeta.x, pointMeta.y + yOffset - 4, 10, 0, 2 * Math.PI);
                                ctx.fillStyle = '#10b981';
                                ctx.fill();
                                ctx.fillStyle = '#ffffff';
                                ctx.fillText(p.label === "Start" ? "0" : p.label, pointMeta.x, pointMeta.y + yOffset);
                            }
                        });
                    }
                }
                
                ctx.restore();
            }
        }]
    });
}

// Handle chart click for label placement and active selection
function handleChartClick(tf, evt, elements, chart) {
    if (tf !== activeTf) {
        setActiveTimeframe(tf);
    }
    
    if (!activeLabel) return;
    
    const points = chart.getElementsAtEventForMode(evt, 'nearest', { intersect: false }, true);
    if (points && points.length > 0) {
        const firstPoint = points[0];
        const index = firstPoint.index;
        const price = tfData[tf].prices[index].c;
        
        // Remove existing point with the same label if present
        tfManualPoints[tf] = tfManualPoints[tf].filter(p => p.label !== activeLabel);
        
        // Add new point
        tfManualPoints[tf].push({
            label: activeLabel,
            index: index,
            price: price
        });
        
        tfShowAuto[tf] = false;
        
        setActiveTimeframe(tf);
        renderChart(tf);
    }
}

// Start App
init();
