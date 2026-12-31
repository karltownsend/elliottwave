// Elliott Wave Analysis Engine - Commodity Simulator & Rule Validator

export const COMMODITY_CONFIGS = {
    gold: { name: "Gold (GC)", basePrice: 2000, vol: 0.012, prefix: "$", trend: 0.0002 },
    silver: { name: "Silver (SI)", basePrice: 28.50, vol: 0.018, prefix: "$", trend: 0.0001 },
    crude: { name: "Crude Oil (CL)", basePrice: 78.0, vol: 0.022, prefix: "$", trend: -0.00015 },
    soybeans: { name: "Soybeans (ZS)", basePrice: 1180, vol: 0.014, prefix: "¢", trend: 0.0001 },
    wheat: { name: "Wheat (ZW)", basePrice: 560, vol: 0.016, prefix: "¢", trend: 0.00008 }
};

/**
 * Generates simulated time timestamps.
 */
function generateTimeLabels(timeframe, count, startDate = new Date()) {
    const labels = [];
    for (let i = count - 1; i >= 0; i--) {
        let date = new Date(startDate);
        if (timeframe === "15m") {
            date.setMinutes(startDate.getMinutes() - i * 15);
            labels.push(date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        } else if (timeframe === "1h") {
            date.setHours(startDate.getHours() - i);
            labels.push(date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        } else if (timeframe === "1d") {
            date.setDate(startDate.getDate() - i);
            labels.push(date.toLocaleDateString([], { month: 'short', day: 'numeric' }));
        } else if (timeframe === "1w") {
            date.setDate(startDate.getDate() - i * 7);
            labels.push(date.toLocaleDateString([], { month: 'short', day: 'numeric' }));
        }
    }
    return labels;
}

/**
 * Generates commodity price data containing an underlying Elliott Wave structure,
 * overlaid with Geometric Brownian Motion noise and volume metrics.
 */
export function generateCommodityData(commodityKey, timeframe) {
    const config = COMMODITY_CONFIGS[commodityKey] || COMMODITY_CONFIGS.gold;
    const count = 80;
    
    // Seed pivots
    const waveIndices = {
        start: 10,
        w1: 22,
        w2: 30,
        w3: 45,
        w4: 52,
        w5: 62,
        wa: 68,
        wb: 72,
        wc: 77
    };
    
    const base = config.basePrice;
    const vol = config.vol;
    
    // Calculate wave size scaling
    const w1_diff = base * vol * 6.5;
    const w2_diff = w1_diff * 0.618;
    const w3_diff = w1_diff * 1.618; // Wave 3 extension
    const w4_diff = w3_diff * 0.382; // Wave 4 shallow retrace
    const w5_diff = w1_diff * 1.05;  // Wave 5 equality
    
    const wa_diff = w5_diff * 0.618;
    const wb_diff = wa_diff * 0.5;   // 50% retrace
    const wc_diff = wa_diff * 1.618; // Wave C extension
    
    // Set pivot baseline prices
    const pricesTrend = new Array(count);
    const startPrice = base;
    const w1Price = startPrice + w1_diff;
    const w2Price = w1Price - w2_diff;
    const w3Price = w2Price + w3_diff;
    const w4Price = w3Price - w4_diff;
    const w5Price = w4Price + w5_diff;
    const waPrice = w5Price - wa_diff;
    const wbPrice = waPrice + wb_diff;
    const wcPrice = wbPrice - wc_diff;
    
    // Interpolate trend baseline
    function interpolate(startIdx, endIdx, startVal, endVal) {
        for (let i = startIdx; i <= endIdx; i++) {
            const t = (i - startIdx) / (endIdx - startIdx);
            pricesTrend[i] = startVal + t * (endVal - startVal);
        }
    }
    
    // Initial noise before Wave 0
    for (let i = 0; i < waveIndices.start; i++) {
        pricesTrend[i] = startPrice + (Math.random() - 0.5) * base * vol * 0.3;
    }
    
    interpolate(waveIndices.start, waveIndices.w1, startPrice, w1Price);
    interpolate(waveIndices.w1, waveIndices.w2, w1Price, w2Price);
    interpolate(waveIndices.w2, waveIndices.w3, w2Price, w3Price);
    interpolate(waveIndices.w3, waveIndices.w4, w3Price, w4Price);
    interpolate(waveIndices.w4, waveIndices.w5, w4Price, w5Price);
    interpolate(waveIndices.w5, waveIndices.wa, w5Price, waPrice);
    interpolate(waveIndices.wa, waveIndices.wb, waPrice, wbPrice);
    interpolate(waveIndices.wb, waveIndices.wc, wbPrice, wcPrice);
    
    // Post Wave action
    for (let i = waveIndices.wc + 1; i < count; i++) {
        pricesTrend[i] = wcPrice + (Math.random() - 0.5) * base * vol * 0.4;
    }
    
    // Generate Candles with Stochastic walk and Volume
    const prices = [];
    const labels = generateTimeLabels(timeframe, count);
    
    for (let i = 0; i < count; i++) {
        // Cyclic sub-waves
        const cycle = Math.sin(i * 1.8) * base * vol * 0.25;
        
        // GBM style noise
        const noise = (Math.random() - 0.5) * base * vol * 0.4;
        
        const close = pricesTrend[i] + cycle + noise;
        const prevClose = i > 0 ? prices[i - 1].c : close - (Math.random() - 0.5) * base * vol * 0.1;
        const open = prevClose;
        
        const high = Math.max(open, close) + Math.random() * base * vol * 0.35;
        const low = Math.min(open, close) - Math.random() * base * vol * 0.35;
        
        // Volume dynamics
        let volMultiplier = 1.0;
        if (i >= waveIndices.w2 && i <= waveIndices.w3) volMultiplier = 2.2; // Wave 3 breakout
        else if (i >= waveIndices.w3 && i <= waveIndices.w4) volMultiplier = 0.7; // Wave 4 consolidates
        else if (i >= waveIndices.wb && i <= waveIndices.wc) volMultiplier = 1.8; // Wave C panic sell
        
        const volume = Math.floor((1000 + Math.random() * 2000) * volMultiplier);
        
        prices.push({
            o: parseFloat(open.toFixed(2)),
            h: parseFloat(high.toFixed(2)),
            l: parseFloat(low.toFixed(2)),
            c: parseFloat(close.toFixed(2)),
            v: volume,
            time: labels[i]
        });
    }
    
    // Perfect wave points matching simulated pivots
    const wavePoints = [
        { label: "Start", index: waveIndices.start, price: prices[waveIndices.start].l, type: "trough" },
        { label: "1", index: waveIndices.w1, price: prices[waveIndices.w1].h, type: "peak" },
        { label: "2", index: waveIndices.w2, price: prices[waveIndices.w2].l, type: "trough" },
        { label: "3", index: waveIndices.w3, price: prices[waveIndices.w3].h, type: "peak" },
        { label: "4", index: waveIndices.w4, price: prices[waveIndices.w4].l, type: "trough" },
        { label: "5", index: waveIndices.w5, price: prices[waveIndices.w5].h, type: "peak" },
        { label: "A", index: waveIndices.wa, price: prices[waveIndices.wa].l, type: "trough" },
        { label: "B", index: waveIndices.wb, price: prices[waveIndices.wb].h, type: "peak" },
        { label: "C", index: waveIndices.wc, price: prices[waveIndices.wc].l, type: "trough" }
    ];
    
    // Auto-calculate Fibonacci on perfect wave 1 (Start to 1)
    const fibonacci = calculateFibLevels(wavePoints[0].price, wavePoints[1].price);
    
    return {
        commodityName: config.name,
        prefix: config.prefix,
        labels,
        prices,
        wavePoints,
        fibonacci
    };
}

/**
 * Calculates Fibonacci levels.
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
 * Simulates a single tick update to the last candlestick in the chart.
 */
export function tickLastCandle(candle, config) {
    const change = (Math.random() - 0.5) * config.basePrice * config.vol * 0.08;
    const newClose = parseFloat((candle.c + change).toFixed(2));
    const newHigh = parseFloat((Math.max(candle.h, newClose)).toFixed(2));
    const newLow = parseFloat((Math.min(candle.l, newClose)).toFixed(2));
    const newVol = candle.v + Math.floor(Math.random() * 50);
    
    return {
        ...candle,
        c: newClose,
        h: newHigh,
        l: newLow,
        v: newVol
    };
}

/**
 * Spawns a new candle based on the last closed candle.
 */
export function spawnNewCandle(lastCandle, config, timeframe) {
    const open = lastCandle.c;
    const close = open;
    const high = open;
    const low = open;
    
    // Increment timestamp labels
    let newTimeStr = "";
    const parseTime = (str) => {
        // e.g. "09:30 AM" or "Jun 28"
        if (str.includes(":")) {
            const [hPart, mPart] = str.split(":");
            let h = parseInt(hPart);
            let m = parseInt(mPart.slice(0, 2));
            const isPM = str.toUpperCase().includes("PM");
            if (isPM && h < 12) h += 12;
            if (!isPM && h === 12) h = 0;
            
            const d = new Date();
            d.setHours(h, m, 0, 0);
            return d;
        } else {
            return new Date(str + " " + new Date().getFullYear());
        }
    };
    
    const d = parseTime(lastCandle.time);
    if (timeframe === "15m") {
        d.setMinutes(d.getMinutes() + 15);
        newTimeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (timeframe === "1h") {
        d.setHours(d.getHours() + 1);
        newTimeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else {
        d.setDate(d.getDate() + 1);
        // Skip weekends
        if (d.getDay() === 0) d.setDate(d.getDate() + 1);
        if (d.getDay() === 6) d.setDate(d.getDate() + 2);
        newTimeStr = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
    
    return {
        o: open,
        h: high,
        l: low,
        c: close,
        v: Math.floor(500 + Math.random() * 1000),
        time: newTimeStr
    };
}

/**
 * ZigZag Pivot Point Detector:
 * Identifies local peaks and troughs in high/low data using a threshold deviation.
 */
export function detectPivots(prices, deviationPct = 1.0) {
    const pivots = [];
    if (prices.length < 5) return pivots;

    let isSearchingPeak = true;
    let extremeVal = prices[0].l;
    let extremeIdx = 0;

    // First scan to determine trend
    pivots.push({ index: 0, price: prices[0].c, type: "trough" });

    for (let i = 1; i < prices.length; i++) {
        const high = prices[i].h;
        const low = prices[i].l;

        if (isSearchingPeak) {
            if (high > extremeVal) {
                extremeVal = high;
                extremeIdx = i;
            }
            // Check if reversal threshold is met
            const dropPct = ((extremeVal - low) / extremeVal) * 100;
            if (dropPct >= deviationPct && extremeIdx !== pivots[pivots.length - 1].index) {
                pivots.push({ index: extremeIdx, price: extremeVal, type: "peak" });
                isSearchingPeak = false;
                extremeVal = low;
                extremeIdx = i;
            }
        } else {
            if (low < extremeVal) {
                extremeVal = low;
                extremeIdx = i;
            }
            // Check if reversal threshold is met
            const risePct = ((high - extremeVal) / extremeVal) * 100;
            if (risePct >= deviationPct && extremeIdx !== pivots[pivots.length - 1].index) {
                pivots.push({ index: extremeIdx, price: extremeVal, type: "trough" });
                isSearchingPeak = true;
                extremeVal = high;
                extremeIdx = i;
            }
        }
    }

    // Always append the last candle to close the loop
    const lastIdx = prices.length - 1;
    const lastType = isSearchingPeak ? "peak" : "trough";
    pivots.push({
        index: lastIdx,
        price: lastType === "peak" ? prices[lastIdx].h : prices[lastIdx].l,
        type: lastType
    });

    return pivots;
}

/**
 * Validates a user's placed Elliott Wave coordinates against the three core rules
 * of Impulse waves (Start to 5) and Corrective waves (A to C).
 */
export function validateElliottWaves(manualPoints) {
    const errors = [];
    
    // Ensure we have wave points
    const pts = {};
    manualPoints.forEach(p => {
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
    
    // Core Rules Checks
    // --- Rule 1: Wave 2 never retraces more than 100% of Wave 1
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

    // --- Rule 2: Wave 4 never enters Wave 1 territory (Overlap)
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
            ? "Passed: Wave 4 bottom remains clear of Wave 1 peak."
            : "Violated: Wave 4 overlaps with the price level of Wave 1.",
        metrics: {
            overlapZoneStart: w1_end,
            overlapZoneEnd: w4_end
        }
    });

    // --- Rule 3: Wave 3 is never the shortest wave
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

    // --- Corrective Wave Checks (A-B-C)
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
            // Uptrend Correction should move DOWN overall
            if (wa_end >= w5_end) aPassed = false; // A must go down
            if (wb_end <= wa_end) bPassed = false; // B must go up relative to A
            if (wb_end >= w5_end) bPassed = false; // B must not exceed Wave 5 peak (for standard zigzag)
            if (wc_end >= wb_end) cPassed = false; // C must go down
        } else {
            // Downtrend Correction should move UP overall
            if (wa_end <= w5_end) aPassed = false; // A must go up
            if (wb_end >= wa_end) bPassed = false; // B must go down relative to A
            if (wb_end <= w5_end) bPassed = false; // B must not exceed Wave 5 low (for standard zigzag)
            if (wc_end <= wb_end) cPassed = false; // C must go up
        }

        correctivePassed = aPassed && bPassed && cPassed;

        errors.push({
            rule: "Corrective Pattern",
            passed: correctivePassed,
            title: "A-B-C Corrective Sequence",
            desc: correctivePassed
                ? "Passed: Corrective structure conforms to Zigzag guidelines."
                : `Violated: Corrective waves do not trace a valid counter-trend path (A:${aPassed?"OK":"FAIL"}, B:${bPassed?"OK":"FAIL"}, C:${cPassed?"OK":"FAIL"}).`
        });
    }

    const isValid = rule1Passed && rule2Passed && rule3Passed && correctivePassed;

    return {
        isValid,
        status: isValid ? "valid" : "invalid",
        message: isValid
            ? "Conforms perfectly to all active Elliott Wave Rules!"
            : "Rule Violation: The drawn waves violate strict Elliott Wave principles.",
        errors
    };
}
