#!/usr/bin/env python3
"""
Fetch real historical multi-timeframe OHLCV commodity & index futures data from Yahoo Finance
and write compact static JSON files to ./data/ for the Elliott Wave Analyzer dashboard.
"""

import json
import os
import sys
import time
import urllib.request
from datetime import datetime, timezone

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data")

# Categorized futures watchlist matching Grains, Softs, Indices, Livestock, and Metals & Energy
COMMODITIES = {
    # --- Grains ---
    "corn": {
        "symbol": "ZC=F", "code": "ZC", "name": "Corn", "category": "Grains",
        "prefix": "¢", "unit": "USX/bu", "decimals": 2
    },
    "wheat": {
        "symbol": "ZW=F", "code": "ZW", "name": "Wheat", "category": "Grains",
        "prefix": "¢", "unit": "USX/bu", "decimals": 2
    },
    "soybeans": {
        "symbol": "ZS=F", "code": "ZS", "name": "Soybean", "category": "Grains",
        "prefix": "¢", "unit": "USX/bu", "decimals": 2
    },
    "soybean_oil": {
        "symbol": "ZL=F", "code": "ZL", "name": "Soybean Oil", "category": "Grains",
        "prefix": "¢", "unit": "USX/lb", "decimals": 2
    },
    "soybean_meal": {
        "symbol": "ZM=F", "code": "ZM", "name": "Soybean Meal", "category": "Grains",
        "prefix": "$", "unit": "USD/ton", "decimals": 1
    },
    "kc_wheat": {
        "symbol": "KE=F", "code": "KE", "name": "KC Wheat", "category": "Grains",
        "prefix": "¢", "unit": "USX/bu", "decimals": 2
    },
    "rough_rice": {
        "symbol": "ZR=F", "code": "ZR", "name": "Rough Rice", "category": "Grains",
        "prefix": "$", "unit": "USD/cwt", "decimals": 3
    },

    # --- Softs ---
    "cocoa": {
        "symbol": "CC=F", "fallbackSymbols": ["CCH27.NYB", "CCK27.NYB"], "code": "CC", "name": "Cocoa", "category": "Softs",
        "prefix": "$", "unit": "USD/ton", "decimals": 0
    },
    "coffee": {
        "symbol": "KC=F", "code": "KC", "name": "Coffee", "category": "Softs",
        "prefix": "¢", "unit": "USX/lb", "decimals": 2
    },
    "cotton": {
        "symbol": "CT=F", "code": "CT", "name": "Cotton #2", "category": "Softs",
        "prefix": "¢", "unit": "USX/lb", "decimals": 2
    },
    "sugar": {
        "symbol": "SB=F", "code": "SB", "name": "Sugar #11", "category": "Softs",
        "prefix": "¢", "unit": "USX/lb", "decimals": 2
    },
    "orange_juice": {
        "symbol": "OJ=F", "code": "OJ", "name": "Orange Juice", "category": "Softs",
        "prefix": "¢", "unit": "USX/lb", "decimals": 2
    },

    # --- Indices ---
    "sp500": {
        "symbol": "ES=F", "code": "ES", "name": "E-Mini S&P 500", "category": "Indices",
        "prefix": "", "unit": "pts", "decimals": 2
    },
    "nasdaq": {
        "symbol": "NQ=F", "code": "NQ", "name": "Nasdaq-100", "category": "Indices",
        "prefix": "", "unit": "pts", "decimals": 2
    },
    "dow": {
        "symbol": "YM=F", "code": "YM", "name": "Mini Dow", "category": "Indices",
        "prefix": "", "unit": "pts", "decimals": 0
    },
    "russell": {
        "symbol": "RTY=F", "code": "RTY", "name": "Russell 2000", "category": "Indices",
        "prefix": "", "unit": "pts", "decimals": 1
    },
    "dxy": {
        "symbol": "DX-Y.NYB", "code": "DX", "name": "US Dollar Index", "category": "Indices",
        "prefix": "", "unit": "idx", "decimals": 2
    },

    # --- Livestock ---
    "lean_hogs": {
        "symbol": "HE=F", "code": "HE", "name": "Lean Hogs", "category": "Livestock",
        "prefix": "¢", "unit": "USX/lb", "decimals": 3
    },
    "feeder_cattle": {
        "symbol": "GF=F", "code": "GF", "name": "Feeder Cattle", "category": "Livestock",
        "prefix": "¢", "unit": "USX/lb", "decimals": 3
    },
    "live_cattle": {
        "symbol": "LE=F", "code": "LE", "name": "Live Cattle", "category": "Livestock",
        "prefix": "¢", "unit": "USX/lb", "decimals": 3
    },

    # --- Metals & Energy ---
    "gold": {
        "symbol": "GC=F", "code": "GC", "name": "Gold", "category": "Metals & Energy",
        "prefix": "$", "unit": "USD/oz", "decimals": 2
    },
    "silver": {
        "symbol": "SI=F", "code": "SI", "name": "Silver", "category": "Metals & Energy",
        "prefix": "$", "unit": "USD/oz", "decimals": 2
    },
    "copper": {
        "symbol": "HG=F", "code": "HG", "name": "Copper", "category": "Metals & Energy",
        "prefix": "$", "unit": "USD/lb", "decimals": 3
    },
    "crude": {
        "symbol": "CL=F", "code": "CL", "name": "Crude Oil", "category": "Metals & Energy",
        "prefix": "$", "unit": "USD/bbl", "decimals": 2
    },
    "natgas": {
        "symbol": "NG=F", "code": "NG", "name": "Natural Gas", "category": "Metals & Energy",
        "prefix": "$", "unit": "USD/MMBtu", "decimals": 3
    },
}

# Timeframe fetch definitions: (yahoo_interval, yahoo_range, max_bars)
TIMEFRAMES = {
    "15m": ("15m", "1mo", 160),   # ~2-3 trading days of 15-minute bars
    "1h": ("60m", "1mo", 180),    # ~2-3 weeks of hourly bars
    "1d": ("1d", "1y", 265),      # Full 1 year of daily trading bars (~252 bars)
    "1w": ("1wk", "5y", 270),     # Full 5 years of weekly bars (~262 bars)
}

HOSTS = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"]
_host_idx = 0


def format_label(ts, tf):
    dt = datetime.fromtimestamp(ts, tz=timezone.utc)
    if tf in ("15m", "1h"):
        return dt.strftime("%b %d %H:%M")
    if tf == "1d":
        return dt.strftime("%b %d '%y")
    if tf == "1w":
        return dt.strftime("%b '%y")
    return dt.strftime("%Y-%m-%d")


def format_full_date(ts, tf):
    dt = datetime.fromtimestamp(ts, tz=timezone.utc)
    if tf in ("15m", "1h"):
        return dt.strftime("%Y-%m-%d %H:%M UTC")
    return dt.strftime("%Y-%m-%d")


def format_last_time(ts):
    dt = datetime.fromtimestamp(ts, tz=timezone.utc)
    return dt.strftime("%H:%M:%S")


def fetch_yahoo_chart(symbol, interval, rng, retries=4):
    global _host_idx
    headers = {"User-Agent": "Mozilla/5.0"}
    last_err = None
    for attempt in range(retries):
        host = HOSTS[(_host_idx + attempt) % len(HOSTS)]
        _host_idx += 1
        url = f"https://{host}/v8/finance/chart/{symbol}?interval={interval}&range={rng}"
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=15) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
            results = payload.get("chart", {}).get("result")
            if not results:
                raise RuntimeError(f"Empty Yahoo response for {symbol} {interval}/{rng}")
            return results[0]
        except Exception as exc:
            last_err = exc
            if attempt < retries - 1:
                time.sleep(2.0 * (attempt + 1))
    raise RuntimeError(f"Failed fetching {symbol} {interval}/{rng}: {last_err}")


def parse_candles(result, tf, max_bars, decimals=2):
    timestamps = result.get("timestamp") or []
    quote_list = result.get("indicators", {}).get("quote") or []
    if not timestamps or not quote_list:
        return []

    q = quote_list[0]
    opens = q.get("open") or []
    highs = q.get("high") or []
    lows = q.get("low") or []
    closes = q.get("close") or []
    volumes = q.get("volume") or []

    prec = max(2, decimals)
    candles = []
    for i, ts in enumerate(timestamps):
        if i >= len(opens) or i >= len(highs) or i >= len(lows) or i >= len(closes):
            break
        o, h, l, c = opens[i], highs[i], lows[i], closes[i]
        if o is None or h is None or l is None or c is None:
            continue
        if o <= 0 or h <= 0 or l <= 0 or c <= 0:
            continue
        v = volumes[i] if i < len(volumes) and volumes[i] is not None else 0
        candles.append({
            "ts": int(ts),
            "time": format_label(ts, tf),
            "date": format_full_date(ts, tf),
            "o": round(float(o), prec),
            "h": round(float(h), prec),
            "l": round(float(l), prec),
            "c": round(float(c), prec),
            "v": int(v),
        })

    if max_bars and len(candles) > max_bars:
        candles = candles[-max_bars:]
    return candles


def fetch_with_fallbacks(cfg, tf, interval, rng, max_bars):
    symbols = [cfg["symbol"]] + list(cfg.get("fallbackSymbols", []))
    best_candles = []
    used_symbol = cfg["symbol"]
    last_err = None

    for sym in symbols:
        try:
            raw = fetch_yahoo_chart(sym, interval, rng)
            candles = parse_candles(raw, tf, max_bars, cfg.get("decimals", 2))
            if len(candles) > len(best_candles):
                best_candles = candles
                used_symbol = sym
            if len(best_candles) >= 20:
                return best_candles, used_symbol
        except Exception as exc:
            last_err = exc
        time.sleep(0.45)

    if best_candles:
        return best_candles, used_symbol
    raise RuntimeError(f"No candles for {cfg['symbol']} {tf}: {last_err}")


def main():
    os.makedirs(DATA_DIR, exist_ok=True)
    updated_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    summary = {"updatedAt": updated_at, "source": "Yahoo Finance", "commodities": {}}

    failures = []

    for key, cfg in COMMODITIES.items():
        symbol = cfg["symbol"]
        decimals = cfg.get("decimals", 2)
        print(f"Fetching [{cfg['category']}] {cfg['name']} ({symbol})...")
        tf_payload = {}

        out_path = os.path.join(DATA_DIR, f"{key}.json")
        existing_tfs = {}
        if os.path.exists(out_path):
            try:
                with open(out_path, "r", encoding="utf-8") as f:
                    existing_tfs = json.load(f).get("timeframes", {})
            except Exception:
                existing_tfs = {}

        for tf, (interval, rng, max_bars) in TIMEFRAMES.items():
            try:
                candles, used_sym = fetch_with_fallbacks(cfg, tf, interval, rng, max_bars)
                tf_payload[tf] = candles
                note = f" (via {used_sym})" if used_sym != symbol else ""
                print(
                    f"  {tf:>3}: {len(candles):>3} bars | "
                    f"{candles[0]['date']} -> {candles[-1]['date']} | "
                    f"last={cfg['prefix']}{candles[-1]['c']:.{decimals}f}{note}"
                )
            except Exception as exc:
                print(f"  ERROR {symbol} {tf}: {exc}", file=sys.stderr)
                failures.append(f"{symbol}:{tf}")
                if tf in existing_tfs:
                    tf_payload[tf] = existing_tfs[tf]
                    print(f"  Kept cached {tf} ({len(existing_tfs[tf])} bars)")
            time.sleep(0.45)

        if not tf_payload:
            continue

        # Summary metrics: prefer intraday latest price/time if newer, daily prev close & daily high
        daily = tf_payload.get("1d") or next(iter(tf_payload.values()))
        intraday = tf_payload.get("15m") or tf_payload.get("1h") or daily

        last_bar = intraday[-1] if intraday else daily[-1]
        last_price = last_bar["c"]
        prev_close = daily[-2]["c"] if len(daily) >= 2 else daily[0]["o"]
        day_high = max(daily[-1]["h"], last_bar["h"])
        change_abs = last_price - prev_close
        change_pct = (change_abs / prev_close * 100.0) if prev_close else 0.0

        prec = max(2, decimals)
        summary["commodities"][key] = {
            "key": key,
            "code": cfg["code"],
            "symbol": symbol,
            "name": cfg["name"],
            "category": cfg["category"],
            "prefix": cfg["prefix"],
            "unit": cfg["unit"],
            "decimals": decimals,
            "price": round(last_price, prec),
            "prevClose": round(prev_close, prec),
            "change": round(change_abs, prec),
            "changePct": round(change_pct, 2),
            "high": round(day_high, prec),
            "lastTime": format_last_time(last_bar["ts"]),
            "asOf": last_bar["date"],
        }

        commodity_doc = {
            "key": key,
            "code": cfg["code"],
            "symbol": symbol,
            "commodityName": f"{cfg['name']} ({cfg['code']})",
            "name": cfg["name"],
            "category": cfg["category"],
            "prefix": cfg["prefix"],
            "unit": cfg["unit"],
            "decimals": decimals,
            "source": "Yahoo Finance",
            "updatedAt": updated_at,
            "timeframes": tf_payload,
        }

        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(commodity_doc, f, separators=(",", ":"))

    summary_path = os.path.join(DATA_DIR, "summary.json")
    with open(summary_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)

    print(f"\nWrote {len(summary['commodities'])} commodities to {DATA_DIR} (updatedAt={updated_at})")
    if failures:
        print(f"Warnings/failures ({len(failures)}): {', '.join(failures)}", file=sys.stderr)
        if len(failures) == len(COMMODITIES) * len(TIMEFRAMES):
            sys.exit(1)


if __name__ == "__main__":
    main()
