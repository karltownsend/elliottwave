// Elliott Wave Analysis Engine - Real Market Data Adapter, Pivot Scanner & Rule Validator

export const CATEGORY_ORDER = [
    { name: "Grains", defaultOpen: true },
    { name: "Softs", defaultOpen: true },
    { name: "Indices", defaultOpen: false },
    { name: "Livestock", defaultOpen: true },
    { name: "Metals & Energy", defaultOpen: true }
];

export const COMMODITY_CONFIGS = {
    // Grains
    corn:          { symbol: "ZC=F", code: "ZC", name: "Corn",           category: "Grains",          basePrice: 442.25,  vol: 0.015, prefix: "¢", unit: "USX/bu",   decimals: 2 },
    wheat:         { symbol: "ZW=F", code: "ZW", name: "Wheat",          category: "Grains",          basePrice: 547.75,  vol: 0.016, prefix: "¢", unit: "USX/bu",   decimals: 2 },
    soybeans:      { symbol: "ZS=F", code: "ZS", name: "Soybean",        category: "Grains",          basePrice: 1269.75, vol: 0.014, prefix: "¢", unit: "USX/bu",   decimals: 2 },
    soybean_oil:   { symbol: "ZL=F", code: "ZL", name: "Soybean Oil",    category: "Grains",          basePrice: 59.56,   vol: 0.018, prefix: "¢", unit: "USX/lb",   decimals: 2 },
    soybean_meal:  { symbol: "ZM=F", code: "ZM", name: "Soybean Meal",   category: "Grains",          basePrice: 342.8,   vol: 0.016, prefix: "$", unit: "USD/ton",  decimals: 1 },
    kc_wheat:      { symbol: "KE=F", code: "KE", name: "KC Wheat",       category: "Grains",          basePrice: 588.25,  vol: 0.017, prefix: "¢", unit: "USX/bu",   decimals: 2 },
    rough_rice:    { symbol: "ZR=F", code: "ZR", name: "Rough Rice",     category: "Grains",          basePrice: 19.55,   vol: 0.015, prefix: "$", unit: "USD/cwt",  decimals: 3 },

    // Softs
    cocoa:         { symbol: "CC=F", code: "CC", name: "Cocoa",          category: "Softs",           basePrice: 5167,    vol: 0.025, prefix: "$", unit: "USD/ton",  decimals: 0 },
    coffee:        { symbol: "KC=F", code: "KC", name: "Coffee",         category: "Softs",           basePrice: 281.45,  vol: 0.022, prefix: "¢", unit: "USX/lb",   decimals: 2 },
    cotton:        { symbol: "CT=F", code: "CT", name: "Cotton #2",      category: "Softs",           basePrice: 84.29,   vol: 0.018, prefix: "¢", unit: "USX/lb",   decimals: 2 },
    sugar:         { symbol: "SB=F", code: "SB", name: "Sugar #11",      category: "Softs",           basePrice: 17.00,   vol: 0.020, prefix: "¢", unit: "USX/lb",   decimals: 2 },
    orange_juice:  { symbol: "OJ=F", code: "OJ", name: "Orange Juice",   category: "Softs",           basePrice: 121.80,  vol: 0.024, prefix: "¢", unit: "USX/lb",   decimals: 2 },

    // Indices
    sp500:         { symbol: "ES=F",     code: "ES",  name: "E-Mini S&P 500", category: "Indices",    basePrice: 7295.50, vol: 0.011, prefix: "",  unit: "pts",      decimals: 2 },
    nasdaq:        { symbol: "NQ=F",     code: "NQ",  name: "Nasdaq-100",     category: "Indices",    basePrice: 27384,   vol: 0.014, prefix: "",  unit: "pts",      decimals: 2 },
    dow:           { symbol: "YM=F",     code: "YM",  name: "Mini Dow",       category: "Indices",    basePrice: 49699,   vol: 0.010, prefix: "",  unit: "pts",      decimals: 0 },
    russell:       { symbol: "RTY=F",    code: "RTY", name: "Russell 2000",   category: "Indices",    basePrice: 2626.6,  vol: 0.015, prefix: "",  unit: "pts",      decimals: 1 },
    dxy:           { symbol: "DX-Y.NYB", code: "DX",  name: "US Dollar",      category: "Indices",    basePrice: 107.42,  vol: 0.007, prefix: "",  unit: "idx",      decimals: 2 },

    // Livestock
    lean_hogs:     { symbol: "HE=F", code: "HE", name: "Lean Hogs",      category: "Livestock",       basePrice: 55.700,  vol: 0.018, prefix: "¢", unit: "USX/lb",   decimals: 3 },
    feeder_cattle: { symbol: "GF=F", code: "GF", name: "Feeder Cattle",  category: "Livestock",       basePrice: 326.450, vol: 0.014, prefix: "¢", unit: "USX/lb",   decimals: 3 },
    live_cattle:   { symbol: "LE=F", code: "LE", name: "Live Cattle",    category: "Livestock",       basePrice: 228.100, vol: 0.012, prefix: "¢", unit: "USX/lb",   decimals: 3 },

    // Metals & Energy
    gold:          { symbol: "GC=F", code: "GC", name: "Gold",           category: "Metals & Energy", basePrice: 3550.00, vol: 0.012, prefix: "$", unit: "USD/oz",   decimals: 2 },
    silver:        { symbol: "SI=F", code: "SI", name: "Silver",         category: "Metals & Energy", basePrice: 42.00,   vol: 0.018, prefix: "$", unit: "USD/oz",   decimals: 2 },
    copper:        { symbol: "HG=F", code: "HG", name: "Copper",         category: "Metals & Energy", basePrice: 6.036,   vol: 0.016, prefix: "$", unit: "USD/lb",   decimals: 3 },
    crude:         { symbol: "CL=F", code: "CL", name: "Crude Oil",      category: "Metals & Energy", basePrice: 80.00,   vol: 0.022, prefix: "$", unit: "USD/bbl",  decimals: 2 },
    natgas:        { symbol: "NG=F", code: "NG", name: "Natural Gas",    category: "Metals & Energy", basePrice: 2.685,   vol: 0.032, prefix: "$", unit: "USD/MMBtu", decimals: 3 }
};

export function formatCommodityPrice(val, decimals = 2) {
    if (val === null || val === undefined || isNaN(val)) return "-";
    return Number(val).toFixed(decimals);
}

export const TIMEFRAME_META = {
    "15m": { name: "15 Minutes", badge: "Intraday • ~2 Days" },
    "1h":  { name: "Hourly",     badge: "Swing • ~2 Weeks" },
    "1d":  { name: "Daily",      badge: "Primary • 1 Year" },
    "1w":  { name: "Weekly",     badge: "Macro • 5 Years" }
};

/**
 * Wraps real fetched OHLCV candles for a single timeframe into the dashboard's chart data structure
 * and runs automated ZigZag + Elliott Wave impulse/correction detection on the real price history.
 */
export function buildTimeframeData(commodityKey, timeframe, candles, meta = {}) {
    const config = COMMODITY_CONFIGS[commodityKey] || COMMODITY_CONFIGS.gold;
    const cleanCandles = (candles || []).map(c => ({
        ts: c.ts,
        time: c.time,
        date: c.date || c.time,
        o: Number(c.o),
        h: Number(c.h),
        l: Number(c.l),
        c: Number(c.c),
        v: Number(c.v || 0)
    }));

    const labels = cleanCandles.map(c => c.time);
    const wavePoints = detectElliottWaves(cleanCandles);

    const startPt = wavePoints.find(p => p.label === "Start");
    const w1Pt = wavePoints.find(p => p.label === "1");
    const fibonacci = (startPt && w1Pt)
        ? calculateFibLevels(startPt.price, w1Pt.price)
        : null;

    return {
        commodityName: meta.commodityName || `${config.name} (${config.code})`,
        symbol: meta.symbol || config.symbol,
        code: meta.code || config.code,
        category: meta.category || config.category,
        prefix: meta.prefix !== undefined ? meta.prefix : config.prefix,
        unit: meta.unit || config.unit,
        decimals: meta.decimals !== undefined ? meta.decimals : (config.decimals ?? 2),
        source: meta.source || "Yahoo Finance",
        updatedAt: meta.updatedAt || null,
        timeframe,
        labels,
        prices: cleanCandles,
        wavePoints,
        fibonacci
    };
}

/**
 * ZigZag Pivot Point Detector:
 * Identifies alternating swing peaks (candle highs) and troughs (candle lows)
 * using a percentage reversal threshold.
 */
export function detectPivots(prices, deviationPct = 2.0) {
    if (!prices || prices.length < 5) return [];

    const pivots = [];
    let trend = 0; // 1 = seeking peak, -1 = seeking trough
    let extremeIdx = 0;
    let extremeHigh = prices[0].h;
    let extremeLow = prices[0].l;
    let highIdx = 0;
    let lowIdx = 0;

    // Determine initial swing direction
    for (let i = 1; i < prices.length; i++) {
        if (prices[i].h > extremeHigh) {
            extremeHigh = prices[i].h;
            highIdx = i;
        }
        if (prices[i].l < extremeLow) {
            extremeLow = prices[i].l;
            lowIdx = i;
        }

        const risePct = ((prices[i].h - extremeLow) / extremeLow) * 100;
        const dropPct = ((extremeHigh - prices[i].l) / extremeHigh) * 100;

        if (risePct >= deviationPct && risePct >= dropPct) {
            pivots.push({ index: lowIdx, price: extremeLow, type: "trough" });
            trend = 1;
            extremeHigh = prices[i].h;
            extremeIdx = i;
            break;
        } else if (dropPct >= deviationPct) {
            pivots.push({ index: highIdx, price: extremeHigh, type: "peak" });
            trend = -1;
            extremeLow = prices[i].l;
            extremeIdx = i;
            break;
        }
    }

    if (trend === 0) return [];

    const startScan = extremeIdx + 1;
    for (let i = startScan; i < prices.length; i++) {
        const { h, l } = prices[i];
        if (trend === 1) {
            if (h >= extremeHigh) {
                extremeHigh = h;
                extremeIdx = i;
            }
            const dropPct = ((extremeHigh - l) / extremeHigh) * 100;
            if (dropPct >= deviationPct && extremeIdx > pivots[pivots.length - 1].index) {
                pivots.push({ index: extremeIdx, price: extremeHigh, type: "peak" });
                trend = -1;
                extremeLow = l;
                extremeIdx = i;
            }
        } else {
            if (l <= extremeLow) {
                extremeLow = l;
                extremeIdx = i;
            }
            const risePct = ((h - extremeLow) / extremeLow) * 100;
            if (risePct >= deviationPct && extremeIdx > pivots[pivots.length - 1].index) {
                pivots.push({ index: extremeIdx, price: extremeLow, type: "trough" });
                trend = 1;
                extremeHigh = h;
                extremeIdx = i;
            }
        }
    }

    // Append final active swing extreme if distinct
    if (extremeIdx > pivots[pivots.length - 1].index) {
        pivots.push({
            index: extremeIdx,
            price: trend === 1 ? extremeHigh : extremeLow,
            type: trend === 1 ? "peak" : "trough"
        });
    }

    return pivots;
}

/**
 * Automated Elliott Wave Scanner for real historical OHLCV series.
 * Sweeps adaptive ZigZag thresholds to locate the strongest valid 5-wave motive impulse
 * (plus optional A-B-C correction if present). Falls back to major structural pivots
 * if the market is currently choppy/corrective.
 */
export function detectElliottWaves(prices) {
    if (!prices || prices.length < 10) return [];

    let minL = Infinity;
    let maxH = -Infinity;
    for (const c of prices) {
        if (c.l < minL) minL = c.l;
        if (c.h > maxH) maxH = c.h;
    }
    const totalRangePct = minL > 0 ? ((maxH - minL) / minL) * 100 : 5;
    const totalRangeAbs = Math.max(maxH - minL, 0.01);

    // Build adaptive ZigZag deviation thresholds relative to this chart's actual volatility
    const multipliers = [0.22, 0.18, 0.15, 0.12, 0.10, 0.08, 0.065, 0.05, 0.04, 0.03, 0.022, 0.015];
    const thresholds = multipliers
        .map(m => Math.max(0.15, totalRangePct * m))
        .filter((v, idx, arr) => idx === 0 || Math.abs(v - arr[idx - 1]) > 0.02);

    let bestValid = null;
    let bestValidScore = -Infinity;
    let bestFallbackPivots = null;
    let bestFallbackDist = Infinity;

    for (const dev of thresholds) {
        const pivots = detectPivots(prices, dev);
        if (pivots.length < 6) continue;

        // Track a clean fallback set (~7-9 pivots) in case no strict impulse exists
        const distFromIdeal = Math.abs(pivots.length - 8);
        if (distFromIdeal < bestFallbackDist) {
            bestFallbackDist = distFromIdeal;
            bestFallbackPivots = pivots;
        }

        for (let i = 0; i <= pivots.length - 6; i++) {
            const p0 = pivots[i];
            const p1 = pivots[i + 1];
            const p2 = pivots[i + 2];
            const p3 = pivots[i + 3];
            const p4 = pivots[i + 4];
            const p5 = pivots[i + 5];

            const isUptrend = p1.price > p0.price;
            if (isUptrend) {
                // Bullish impulse structure checks
                if (!(p0.type === "trough" && p1.type === "peak" && p2.type === "trough" &&
                      p3.type === "peak" && p4.type === "trough" && p5.type === "peak")) continue;
                if (p2.price <= p0.price) continue; // Rule 1
                if (p4.price <= p1.price) continue; // Rule 2
                if (p3.price <= p1.price) continue; // Wave 3 exceeds Wave 1
                if (p5.price <= p3.price) continue; // Standard non-truncated Wave 5
            } else {
                // Bearish impulse structure checks
                if (!(p0.type === "peak" && p1.type === "trough" && p2.type === "peak" &&
                      p3.type === "trough" && p4.type === "peak" && p5.type === "trough")) continue;
                if (p2.price >= p0.price) continue; // Rule 1
                if (p4.price >= p1.price) continue; // Rule 2
                if (p3.price >= p1.price) continue; // Wave 3 exceeds Wave 1
                if (p5.price >= p3.price) continue; // Standard non-truncated Wave 5
            }

            const w1 = Math.abs(p1.price - p0.price);
            const w2 = Math.abs(p2.price - p1.price);
            const w3 = Math.abs(p3.price - p2.price);
            const w4 = Math.abs(p4.price - p3.price);
            const w5 = Math.abs(p5.price - p4.price);

            // Rule 3: Wave 3 never shortest
            if (w3 < w1 && w3 < w5) continue;

            // Score candidate: reward broad chart coverage, strong price amplitude, Fib ratios & recency
            const spanRatio = (p5.index - p0.index) / prices.length;
            const ampRatio = Math.abs(p5.price - p0.price) / totalRangeAbs;
            const recencyBonus = (p5.index / prices.length) * 0.25;

            const w2Retrace = w1 > 0 ? w2 / w1 : 1;
            const w4Retrace = w3 > 0 ? w4 / w3 : 1;
            const fibScore =
                (w2Retrace >= 0.25 && w2Retrace <= 0.786 ? 0.25 : 0) +
                (w4Retrace >= 0.2 && w4Retrace <= 0.55 ? 0.20 : 0) +
                (w3 >= w1 * 1.15 ? 0.25 : 0);

            const score = spanRatio * 2.2 + ampRatio * 2.0 + fibScore + recencyBonus;

            if (score > bestValidScore) {
                bestValidScore = score;
                const sequence = [
                    { label: "Start", index: p0.index, price: p0.price, type: p0.type },
                    { label: "1",     index: p1.index, price: p1.price, type: p1.type },
                    { label: "2",     index: p2.index, price: p2.price, type: p2.type },
                    { label: "3",     index: p3.index, price: p3.price, type: p3.type },
                    { label: "4",     index: p4.index, price: p4.price, type: p4.type },
                    { label: "5",     index: p5.index, price: p5.price, type: p5.type }
                ];

                // Attach valid A-B-C correction if 3 subsequent pivots form a clean zigzag
                if (i + 8 < pivots.length) {
                    const pa = pivots[i + 6];
                    const pb = pivots[i + 7];
                    const pc = pivots[i + 8];
                    const validABC = isUptrend
                        ? (pa.price < p5.price && pb.price > pa.price && pb.price < p5.price && pc.price < pb.price)
                        : (pa.price > p5.price && pb.price < pa.price && pb.price > p5.price && pc.price > pb.price);
                    if (validABC) {
                        sequence.push(
                            { label: "A", index: pa.index, price: pa.price, type: pa.type },
                            { label: "B", index: pb.index, price: pb.price, type: pb.type },
                            { label: "C", index: pc.index, price: pc.price, type: pc.type }
                        );
                    }
                }
                bestValid = sequence;
            }
        }
    }

    if (bestValid) return bestValid;

    // Fallback: label the cleanest major swing pivots so the user sees real turning points
    if (bestFallbackPivots && bestFallbackPivots.length >= 6) {
        const labels = ["Start", "1", "2", "3", "4", "5", "A", "B", "C"];
        const takeCount = bestFallbackPivots.length >= 9 ? 9 : 6;
        const startOffset = bestFallbackPivots.length - takeCount;
        const slice = bestFallbackPivots.slice(startOffset, startOffset + takeCount);
        return slice.map((p, idx) => ({
            label: labels[idx],
            index: p.index,
            price: p.price,
            type: p.type
        }));
    }

    return [];
}

/**
 * Fallback simulated generator (used only if static JSON files cannot be fetched, e.g., offline file://).
 * Uses distinct bar counts, volatility scaling, and seeds per timeframe so charts do not look identical.
 */
export function generateCommodityData(commodityKey, timeframe) {
    const config = COMMODITY_CONFIGS[commodityKey] || COMMODITY_CONFIGS.gold;
    const tfSpecs = {
        "15m": { count: 140, stepScale: 0.25, seedShift: 1.1 },
        "1h":  { count: 160, stepScale: 0.55, seedShift: 2.3 },
        "1d":  { count: 252, stepScale: 1.40, seedShift: 3.7 },
        "1w":  { count: 260, stepScale: 3.20, seedShift: 5.1 }
    };
    const spec = tfSpecs[timeframe] || tfSpecs["1d"];
    const count = spec.count;

    const now = new Date();
    const prices = [];
    let current = config.basePrice * (1 - 0.08 * spec.stepScale);
    const vol = config.vol * Math.sqrt(spec.stepScale);

    for (let i = 0; i < count; i++) {
        const dt = new Date(now);
        let timeStr = "";
        if (timeframe === "15m") {
            dt.setMinutes(now.getMinutes() - (count - 1 - i) * 15);
            timeStr = dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        } else if (timeframe === "1h") {
            dt.setHours(now.getHours() - (count - 1 - i));
            timeStr = dt.toLocaleDateString([], { month: "short", day: "numeric" }) + " " +
                dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        } else if (timeframe === "1d") {
            dt.setDate(now.getDate() - Math.round((count - 1 - i) * 1.45));
            timeStr = dt.toLocaleDateString([], { month: "short", day: "numeric", year: "2-digit" });
        } else {
            dt.setDate(now.getDate() - (count - 1 - i) * 7);
            timeStr = dt.toLocaleDateString([], { month: "short", year: "2-digit" });
        }

        const wave = Math.sin(i / (count / (5 + spec.seedShift))) * vol * current * 0.45;
        const drift = (0.0005 * spec.stepScale) * current;
        const shock = (Math.random() - 0.49) * vol * current * 0.85;

        const open = current;
        const close = Math.max(config.basePrice * 0.2, open + drift + wave * 0.15 + shock);
        const high = Math.max(open, close) + Math.random() * vol * current * 0.45;
        const low = Math.min(open, close) - Math.random() * vol * current * 0.45;
        current = close;

        prices.push({
            ts: Math.floor(dt.getTime() / 1000),
            time: timeStr,
            date: dt.toISOString().slice(0, 10),
            o: parseFloat(open.toFixed(2)),
            h: parseFloat(high.toFixed(2)),
            l: parseFloat(low.toFixed(2)),
            c: parseFloat(close.toFixed(2)),
            v: Math.floor(800 + Math.random() * 2500)
        });
    }

    return buildTimeframeData(commodityKey, timeframe, prices, {
        source: "Simulated Fallback",
        updatedAt: new Date().toISOString()
    });
}

/**
 * Calculates Fibonacci levels from Wave 1 start and end.
 */
export function calculateFibLevels(start, end) {
    const diff = end - start;
    return {
        "161.8%": start + diff * 1.618,
        "100.0%": start + diff,
        "61.8%": start + diff * 0.618,
        "50.0%": start + diff * 0.5,
        "38.2%": start + diff * 0.382,
        "0.0%": start
    };
}

/**
 * Simulates a single tick update to the last candlestick (when optional Simulate Ticks mode is enabled).
 */
export function tickLastCandle(candle, config) {
    const change = (Math.random() - 0.5) * candle.c * config.vol * 0.08;
    const newClose = parseFloat((candle.c + change).toFixed(2));
    const newHigh = parseFloat((Math.max(candle.h, newClose)).toFixed(2));
    const newLow = parseFloat((Math.min(candle.l, newClose)).toFixed(2));
    const newVol = (candle.v || 0) + Math.floor(Math.random() * 50);

    return {
        ...candle,
        c: newClose,
        h: newHigh,
        l: newLow,
        v: newVol
    };
}

/**
 * Spawns a new simulated candle from the last candle.
 */
export function spawnNewCandle(lastCandle, config, timeframe) {
    const open = lastCandle.c;
    const stepSeconds = timeframe === "15m" ? 900 : timeframe === "1h" ? 3600 : timeframe === "1d" ? 86400 : 604800;
    const nextTs = (lastCandle.ts || Math.floor(Date.now() / 1000)) + stepSeconds;
    const dt = new Date(nextTs * 1000);

    let timeStr;
    if (timeframe === "15m" || timeframe === "1h") {
        timeStr = dt.toLocaleDateString([], { month: "short", day: "numeric" }) + " " +
            dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
    } else if (timeframe === "1d") {
        timeStr = dt.toLocaleDateString([], { month: "short", day: "numeric", year: "2-digit" });
    } else {
        timeStr = dt.toLocaleDateString([], { month: "short", year: "2-digit" });
    }

    return {
        ts: nextTs,
        time: timeStr,
        date: dt.toISOString().slice(0, 10),
        o: open,
        h: open,
        l: open,
        c: open,
        v: Math.floor(500 + Math.random() * 1000)
    };
}

/**
 * Validates placed Elliott Wave coordinates against the three core rules
 * of Impulse waves (Start to 5) and Corrective waves (A to C).
 */
export function validateElliottWaves(manualPoints) {
    const errors = [];

    const pts = {};
    (manualPoints || []).forEach(p => {
        pts[p.label] = p;
    });

    const isPlacingMotive = ["Start", "1", "2", "3", "4", "5"].every(lbl => lbl in pts);
    const isPlacingCorrection = ["A", "B", "C"].every(lbl => lbl in pts);

    if (!isPlacingMotive) {
        const required = ["Start", "1", "2", "3", "4", "5"];
        const missing = required.filter(r => !(r in pts));
        return {
            isValid: false,
            status: "incomplete",
            message: `Draw the 5-Wave motive cycle. Missing points: ${missing.join(", ")}`,
            errors: required.map(r => ({
                rule: r,
                passed: false,
                pending: true,
                text: `${r} point is not placed yet.`
            }))
        };
    }

    // 1. Chronology Verification
    const chronologicalOrder = ["Start", "1", "2", "3", "4", "5"];
    if (isPlacingCorrection) chronologicalOrder.push("A", "B", "C");

    let isChronologyPassed = true;
    for (let i = 0; i < chronologicalOrder.length - 1; i++) {
        const curr = chronologicalOrder[i];
        const next = chronologicalOrder[i + 1];
        if (pts[curr].index >= pts[next].index) {
            isChronologyPassed = false;
        }
    }

    if (!isChronologyPassed) {
        return {
            isValid: false,
            status: "invalid",
            message: "Chronology Error: Waves must progress sequentially in time (left-to-right).",
            errors: [{
                rule: "Chronology",
                passed: false,
                title: "Temporal Sequence",
                desc: "Wave indexes must be in increasing order."
            }]
        };
    }

    const isUptrend = pts["1"].price > pts["Start"].price;

    // Rule 1: Wave 2 never retraces more than 100% of Wave 1
    const w1_start = pts["Start"].price;
    const w2_end = pts["2"].price;
    let rule1Passed = true;

    if (isUptrend) {
        if (w2_end <= w1_start) rule1Passed = false;
    } else {
        if (w2_end >= w1_start) rule1Passed = false;
    }

    errors.push({
        rule: "Rule 1",
        passed: rule1Passed,
        title: "Wave 2 Retracement Limit",
        desc: rule1Passed
            ? "Passed: Wave 2 does not exceed the start of Wave 1."
            : "Violated: Wave 2 retraced more than 100% of Wave 1.",
        metrics: {
            limitLine: w1_start,
            violatorVal: w2_end
        }
    });

    // Rule 2: Wave 4 never enters Wave 1 territory (Overlap)
    const w1_end = pts["1"].price;
    const w4_end = pts["4"].price;
    let rule2Passed = true;

    if (isUptrend) {
        if (w4_end <= w1_end) rule2Passed = false;
    } else {
        if (w4_end >= w1_end) rule2Passed = false;
    }

    errors.push({
        rule: "Rule 2",
        passed: rule2Passed,
        title: "Wave 4 & Wave 1 Overlap Rule",
        desc: rule2Passed
            ? "Passed: Wave 4 remains clear of Wave 1 price territory."
            : "Violated: Wave 4 overlaps with the price level of Wave 1.",
        metrics: {
            overlapZoneStart: w1_end,
            overlapZoneEnd: w4_end
        }
    });

    // Rule 3: Wave 3 is never the shortest wave
    const w1_len = Math.abs(pts["1"].price - pts["Start"].price);
    const w3_len = Math.abs(pts["3"].price - pts["2"].price);
    const w5_len = Math.abs(pts["5"].price - pts["4"].price);

    let rule3Passed = true;
    if (w3_len < w1_len && w3_len < w5_len) {
        rule3Passed = false;
    }

    errors.push({
        rule: "Rule 3",
        passed: rule3Passed,
        title: "Wave 3 Shortest Restriction",
        desc: rule3Passed
            ? `Passed: Wave 3 is not the shortest wave (W1=${w1_len.toFixed(2)}, W3=${w3_len.toFixed(2)}, W5=${w5_len.toFixed(2)}).`
            : `Violated: Wave 3 is the shortest among motive waves (W1=${w1_len.toFixed(2)}, W3=${w3_len.toFixed(2)}, W5=${w5_len.toFixed(2)}).`,
        metrics: {
            w1_len, w3_len, w5_len
        }
    });

    // Corrective Wave Checks (A-B-C)
    let correctivePassed = true;
    if (isPlacingCorrection) {
        const w5_end = pts["5"].price;
        const wa_end = pts["A"].price;
        const wb_end = pts["B"].price;
        const wc_end = pts["C"].price;

        let aPassed = true;
        let bPassed = true;
        let cPassed = true;

        if (isUptrend) {
            if (wa_end >= w5_end) aPassed = false;
            if (wb_end <= wa_end) bPassed = false;
            if (wb_end >= w5_end) bPassed = false;
            if (wc_end >= wb_end) cPassed = false;
        } else {
            if (wa_end <= w5_end) aPassed = false;
            if (wb_end >= wa_end) bPassed = false;
            if (wb_end <= w5_end) bPassed = false;
            if (wc_end <= wb_end) cPassed = false;
        }

        correctivePassed = aPassed && bPassed && cPassed;

        errors.push({
            rule: "Corrective Pattern",
            passed: correctivePassed,
            title: "A-B-C Corrective Sequence",
            desc: correctivePassed
                ? "Passed: Corrective structure conforms to Zigzag guidelines."
                : `Violated: Corrective waves do not trace a valid counter-trend path (A:${aPassed ? "OK" : "FAIL"}, B:${bPassed ? "OK" : "FAIL"}, C:${cPassed ? "OK" : "FAIL"}).`
        });
    }

    const isValid = rule1Passed && rule2Passed && rule3Passed && correctivePassed;

    return {
        isValid,
        status: isValid ? "valid" : "invalid",
        message: isValid
            ? "Conforms perfectly to all active Elliott Wave Rules!"
            : "Rule Violation: The wave count violates strict Elliott Wave principles.",
        errors
    };
}
