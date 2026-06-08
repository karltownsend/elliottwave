// Elliott Wave Analysis Engine - Commodity Price Simulator & Rule Validator

// Configuration for commodities base values and typical volatility
const COMMODITY_CONFIGS = {
    gold: { name: "Gold (GC)", basePrice: 1900, vol: 0.015, prefix: "$" },
    silver: { name: "Silver (SI)", basePrice: 23.50, vol: 0.025, prefix: "$" },
    crude: { name: "Crude Oil (CL)", basePrice: 75.0, vol: 0.03, prefix: "$" },
    soybeans: { name: "Soybeans (ZS)", basePrice: 1350, vol: 0.018, prefix: "¢" },
    wheat: { name: "Wheat (ZW)", basePrice: 620, vol: 0.022, prefix: "¢" }
};

// Generate simulated timeframe labels
function generateTimeLabels(timeframe, count) {
    const labels = [];
    let now = new Date();
    
    for (let i = count - 1; i >= 0; i--) {
        let date = new Date(now);
        if (timeframe === "15m") {
            date.setMinutes(now.getMinutes() - i * 15);
            labels.push(date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        } else if (timeframe === "1h") {
            date.setHours(now.getHours() - i);
            labels.push(date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        } else if (timeframe === "1d") {
            date.setDate(now.getDate() - i);
            labels.push(date.toLocaleDateString([], { month: 'short', day: 'numeric' }));
        } else if (timeframe === "1w") {
            date.setDate(now.getDate() - i * 7);
            labels.push(date.toLocaleDateString([], { month: 'short', day: 'numeric' }));
        } else if (timeframe === "1m") {
            date.setMonth(now.getMonth() - i);
            labels.push(date.toLocaleDateString([], { month: 'short', year: '2-digit' }));
        }
    }
    return labels;
}

/**
 * Generates commodity price data containing a mathematically perfect Elliott Wave pattern
 * overlaid with realistic market noise and minor sub-waves.
 */
export function generateCommodityData(commodityKey, timeframe) {
    const config = COMMODITY_CONFIGS[commodityKey] || COMMODITY_CONFIGS.gold;
    const count = 75; // Total candles
    
    // Define the key wave pivots (indices)
    // 0: Start, 1: Wave 1, 2: Wave 2, 3: Wave 3, 4: Wave 4, 5: Wave 5, 6: Wave A, 7: Wave B, 8: Wave C
    const waveIndices = {
        start: 5,
        w1: 15,
        w2: 22,
        w3: 38,
        w4: 46,
        w5: 56,
        wa: 62,
        wb: 67,
        wc: 72
    };
    
    // Seed price levels matching Elliott / Fibonacci ratios
    const base = config.basePrice;
    const volFactor = config.vol;
    
    // Calculate perfect wave heights relative to base
    // Wave 3 extends (commonly 1.618 of Wave 1)
    // Wave 2 retraces 61.8% of Wave 1
    // Wave 4 retraces 38.2% of Wave 3
    // Wave C is 1.618 of Wave A
    const w1_diff = base * volFactor * 8.0;
    const w2_diff = w1_diff * 0.618;
    const w3_diff = w1_diff * 1.618;
    const w4_diff = w3_diff * 0.382;
    const w5_diff = w1_diff * 1.0; // Wave 5 equals Wave 1 (equality rule)
    
    const wa_diff = w5_diff * 0.8;
    const wb_diff = wa_diff * 0.5; // 50% retracement
    const wc_diff = wa_diff * 1.618; // Wave C extends 1.618 of Wave A
    
    // Coordinates mapping
    const startPrice = base;
    const w1Price = startPrice + w1_diff;
    const w2Price = w1Price - w2_diff;
    const w3Price = w2Price + w3_diff;
    const w4Price = w3Price - w4_diff;
    const w5Price = w4Price + w5_diff;
    const waPrice = w5Price - wa_diff;
    const wbPrice = waPrice + wb_diff;
    const wcPrice = wbPrice - wc_diff;
    
    // Interpolate baseline trend
    const baseline = new Array(count);
    
    // Helper to linear interpolate between two indices
    function interpolate(startIndex, endIndex, startVal, endVal) {
        for (let i = startIndex; i <= endIndex; i++) {
            const t = (i - startIndex) / (endIndex - startIndex);
            baseline[i] = startVal + t * (endVal - startVal);
        }
    }
    
    // Fill pre-wave flat action
    for (let i = 0; i < waveIndices.start; i++) {
        baseline[i] = startPrice + (Math.random() - 0.5) * base * volFactor * 0.5;
    }
    
    interpolate(waveIndices.start, waveIndices.w1, startPrice, w1Price);
    interpolate(waveIndices.w1, waveIndices.w2, w1Price, w2Price);
    interpolate(waveIndices.w2, waveIndices.w3, w2Price, w3Price);
    interpolate(waveIndices.w3, waveIndices.w4, w3Price, w4Price);
    interpolate(waveIndices.w4, waveIndices.w5, w4Price, w5Price);
    interpolate(waveIndices.w5, waveIndices.wa, w5Price, waPrice);
    interpolate(waveIndices.wa, waveIndices.wb, waPrice, wbPrice);
    interpolate(waveIndices.wb, waveIndices.wc, wbPrice, wcPrice);
    
    // Fill post-wave flat action
    for (let i = waveIndices.wc + 1; i < count; i++) {
        baseline[i] = wcPrice + (Math.random() - 0.5) * base * volFactor * 0.5;
    }
    
    // Add subwave noise and high-frequency fluctuations
    const ohlcData = [];
    const labels = generateTimeLabels(timeframe, count);
    
    for (let i = 0; i < count; i++) {
        // Add a cyclic subwave component (minor wiggle)
        const subwave = Math.sin(i * 1.5) * base * volFactor * 0.3;
        
        // Random walk noise
        const noise = (Math.random() - 0.5) * base * volFactor * 0.8;
        
        const close = baseline[i] + subwave + noise;
        
        // Open is close of previous index with small variance
        const prevClose = i > 0 ? ohlcData[i-1].c : close * 0.995;
        const open = prevClose + (Math.random() - 0.5) * base * volFactor * 0.2;
        
        // Low and High
        const maxOC = Math.max(open, close);
        const minOC = Math.min(open, close);
        const high = maxOC + Math.random() * base * volFactor * 0.4;
        const low = minOC - Math.random() * base * volFactor * 0.4;
        
        ohlcData.push({
            o: parseFloat(open.toFixed(2)),
            h: parseFloat(high.toFixed(2)),
            l: parseFloat(low.toFixed(2)),
            c: parseFloat(close.toFixed(2))
        });
    }
    
    // Extract actual wave point details for drawing overlays
    const wavePoints = [
        { label: "Start", index: waveIndices.start, price: ohlcData[waveIndices.start].l, type: "trough" },
        { label: "1", index: waveIndices.w1, price: ohlcData[waveIndices.w1].h, type: "peak" },
        { label: "2", index: waveIndices.w2, price: ohlcData[waveIndices.w2].l, type: "trough" },
        { label: "3", index: waveIndices.w3, price: ohlcData[waveIndices.w3].h, type: "peak" },
        { label: "4", index: waveIndices.w4, price: ohlcData[waveIndices.w4].l, type: "trough" },
        { label: "5", index: waveIndices.w5, price: ohlcData[waveIndices.w5].h, type: "peak" },
        { label: "A", index: waveIndices.wa, price: ohlcData[waveIndices.wa].l, type: "trough" },
        { label: "B", index: waveIndices.wb, price: ohlcData[waveIndices.wb].h, type: "peak" },
        { label: "C", index: waveIndices.wc, price: ohlcData[waveIndices.wc].l, type: "trough" }
    ];
    
    // Calculate Fibonacci levels on Wave 1 and Wave 3
    const fibonacci = {
        wave1: {
            start: wavePoints[0].price,
            end: wavePoints[1].price,
            levels: calculateFibLevels(wavePoints[0].price, wavePoints[1].price)
        },
        wave3: {
            start: wavePoints[2].price,
            end: wavePoints[3].price,
            levels: calculateFibLevels(wavePoints[2].price, wavePoints[3].price)
        }
    };
    
    return {
        commodityName: config.name,
        prefix: config.prefix,
        labels,
        prices: ohlcData,
        wavePoints,
        fibonacci
    };
}

function calculateFibLevels(start, end) {
    const diff = end - start;
    return {
        "100.0%": start + diff,
        "61.8%": start + diff * 0.618,
        "50.0%": start + diff * 0.5,
        "38.2%": start + diff * 0.382,
        "0.0%": start
    };
}

/**
 * Validates a user's placed Elliott Wave coordinates against the three core rules.
 * 
 * Expectations for `manualPoints` array:
 * [
 *   { label: "Start", index, price },
 *   { label: "1", index, price },
 *   { label: "2", index, price },
 *   { label: "3", index, price },
 *   { label: "4", index, price },
 *   { label: "5", index, price }
 * ]
 */
export function validateElliottWaves(manualPoints) {
    const errors = [];
    
    // Ensure we have all 6 points placed
    const required = ["Start", "1", "2", "3", "4", "5"];
    const placedLabels = manualPoints.map(p => p.label);
    const missing = required.filter(r => !placedLabels.includes(r));
    
    if (missing.length > 0) {
        return {
            isValid: false,
            status: "incomplete",
            message: `Please place all 5 waves to validate. Missing: ${missing.join(", ")}`,
            errors: []
        };
    }
    
    // Sort points in order of required sequence
    const pts = {};
    manualPoints.forEach(p => {
        pts[p.label] = p;
    });
    
    // Chronological order validation
    if (pts["Start"].index >= pts["1"].index ||
        pts["1"].index >= pts["2"].index ||
        pts["2"].index >= pts["3"].index ||
        pts["3"].index >= pts["4"].index ||
        pts["4"].index >= pts["5"].index) {
        return {
            isValid: false,
            status: "chronology_error",
            message: "Chronological error: Waves must be placed in sequential order from left to right (Start -> 1 -> 2 -> 3 -> 4 -> 5).",
            errors: [{ rule: "Chronology", passed: false, text: "Waves must progress sequentially in time." }]
        };
    }
    
    // Rule 1: Wave 2 never retraces more than 100% of Wave 1
    const w1_start = pts["Start"].price;
    const w1_end = pts["1"].price;
    const w2_end = pts["2"].price;
    
    const isUptrend = w1_end > w1_start;
    let rule1Passed = true;
    if (isUptrend) {
        if (w2_end <= w1_start) {
            rule1Passed = false;
            errors.push({
                rule: "Rule 1",
                passed: false,
                text: "Wave 2 retraced more than 100% of Wave 1! Wave 2 low went below the start of Wave 1."
            });
        }
    } else {
        if (w2_end >= w1_start) {
            rule1Passed = false;
            errors.push({
                rule: "Rule 1",
                passed: false,
                text: "Wave 2 retraced more than 100% of Wave 1! Wave 2 high went above the start of Wave 1."
            });
        }
    }
    
    if (rule1Passed) {
        errors.push({ rule: "Rule 1", passed: true, text: "Rule 1 Passed: Wave 2 does not retrace Wave 1 fully." });
    }
    
    // Rule 2: Wave 4 never enters the price territory of Wave 1 (Overlap rule)
    const w4_end = pts["4"].price;
    let rule2Passed = true;
    if (isUptrend) {
        if (w4_end <= w1_end) {
            rule2Passed = false;
            errors.push({
                rule: "Rule 2",
                passed: false,
                text: "Overlap error: Wave 4 low entered the territory of Wave 1 high! Price overlap is not allowed in impulse waves."
            });
        }
    } else {
        if (w4_end >= w1_end) {
            rule2Passed = false;
            errors.push({
                rule: "Rule 2",
                passed: false,
                text: "Overlap error: Wave 4 high entered the territory of Wave 1 low! Price overlap is not allowed in impulse waves."
            });
        }
    }
    
    if (rule2Passed) {
        errors.push({ rule: "Rule 2", passed: true, text: "Rule 2 Passed: Wave 4 does not overlap into Wave 1 territory." });
    }
    
    // Rule 3: Wave 3 is never the shortest wave
    const w1_len = Math.abs(w1_end - w1_start);
    const w3_len = Math.abs(pts["3"].price - w2_end);
    const w5_len = Math.abs(pts["5"].price - w4_end);
    
    let rule3Passed = true;
    if (w3_len < w1_len && w3_len < w5_len) {
        rule3Passed = false;
        errors.push({
            rule: "Rule 3",
            passed: false,
            text: `Wave 3 is the shortest wave! (Lengths: W1=${w1_len.toFixed(2)}, W3=${w3_len.toFixed(2)}, W5=${w5_len.toFixed(2)}). Wave 3 must be longer than at least one of the other impulse waves.`
        });
    }
    
    if (rule3Passed) {
        errors.push({ rule: "Rule 3", passed: true, text: `Rule 3 Passed: Wave 3 is not the shortest wave. (Lengths: W1=${w1_len.toFixed(2)}, W3=${w3_len.toFixed(2)}, W5=${w5_len.toFixed(2)}).` });
    }
    
    const isValid = rule1Passed && rule2Passed && rule3Passed;
    
    return {
        isValid,
        status: isValid ? "valid" : "invalid",
        message: isValid ? "Perfect! Your wave count conforms to all strict rules of the Elliott Wave Principle." : "Rule Violation: The placed waves violate one or more core Elliott Wave rules.",
        errors
    };
}
