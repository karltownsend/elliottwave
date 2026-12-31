#!/usr/bin/env python3
"""
Fetch real historical multi-timeframe OHLCV commodity futures data from Yahoo Finance
and write compact static JSON files to ./data/ for the Elliott Wave Analyzer dashboard.
"""

import json
import os
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data")

COMMODITIES = {
    "gold": {"symbol": "GC=F", "name": "Gold (GC)", "prefix": "$", "unit": "USD/oz"},
    "silver": {"symbol": "SI=F", "name": "Silver (SI)", "prefix": "$", "unit": "USD/oz"},
    "crude": {"symbol": "CL=F", "name": "Crude Oil (CL)", "prefix": "$", "unit": "USD/bbl"},
    "soybeans": {"symbol": "ZS=F", "name": "Soybeans (ZS)", "prefix": "¢", "unit": "USX/bu"},
    "wheat": {"symbol": "ZW=F", "name": "Wheat (ZW)", "prefix": "¢", "unit": "USX/bu"},
}

# Timeframe fetch definitions: (yahoo_interval, yahoo_range, max_bars)
TIMEFRAMES = {
    "15m": ("15m", "1mo", 160),   # ~2-3 trading days of 15-minute bars
    "1h": ("60m", "1mo", 180),    # ~2-3 weeks of hourly bars
    "1d": ("1d", "1y", 265),      # Full 1 year of daily trading bars (~252 bars)
    "1w": ("1wk", "5y", 270),     # Full 5 years of weekly bars (~260 bars)
}


def format_label(ts, tf):
    dt = datetime.fromtimestamp(ts, tz=timezone.utc)
    if tf == "15m":
        return dt.strftime("%b %d %H:%M")
    if tf == "1h":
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


HOSTS = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"]
_host_idx = 0


def fetch_yahoo_chart(symbol, interval, rng, retries=4):
    global _host_idx
    headers = {
        "User-Agent": "Mozilla/5.0",
    }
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
                time.sleep(2.5 * (attempt + 1))
    raise RuntimeError(f"Failed fetching {symbol} {interval}/{rng}: {last_err}")


def parse_candles(result, tf, max_bars):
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
            "o": round(float(o), 2),
            "h": round(float(h), 2),
            "l": round(float(l), 2),
            "c": round(float(c), 2),
            "v": int(v),
        })

    if max_bars and len(candles) > max_bars:
        candles = candles[-max_bars:]
    return candles


def main():
    os.makedirs(DATA_DIR, exist_ok=True)
    updated_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    summary = {"updatedAt": updated_at, "source": "Yahoo Finance", "commodities": {}}

    failures = []

    for key, cfg in COMMODITIES.items():
        symbol = cfg["symbol"]
        print(f"Fetching {cfg['name']} ({symbol})...")
        tf_payload = {}

        # Load any existing data so a transient single-timeframe failure preserves prior candles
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
                raw = fetch_yahoo_chart(symbol, interval, rng)
                candles = parse_candles(raw, tf, max_bars)
                if not candles:
                    raise RuntimeError("No valid candles parsed")
                tf_payload[tf] = candles
                print(
                    f"  {tf:>3}: {len(candles):>3} bars | "
                    f"{candles[0]['date']} -> {candles[-1]['date']} | "
                    f"last={cfg['prefix']}{candles[-1]['c']:.2f}"
                )
            except Exception as exc:
                print(f"  ERROR {symbol} {tf}: {exc}", file=sys.stderr)
                failures.append(f"{symbol}:{tf}")
                if tf in existing_tfs:
                    tf_payload[tf] = existing_tfs[tf]
                    print(f"  Kept cached {tf} ({len(existing_tfs[tf])} bars)")
            time.sleep(0.8)

        if not tf_payload:
            continue

        # Compute ticker summary from daily candles (fallback to any available tf)
        ref_candles = tf_payload.get("1d") or next(iter(tf_payload.values()))
        last_price = ref_candles[-1]["c"]
        prev_price = ref_candles[-2]["c"] if len(ref_candles) >= 2 else ref_candles[0]["o"]
        change_pct = ((last_price - prev_price) / prev_price * 100.0) if prev_price else 0.0

        summary["commodities"][key] = {
            "symbol": symbol,
            "name": cfg["name"],
            "prefix": cfg["prefix"],
            "price": round(last_price, 2),
            "prevClose": round(prev_price, 2),
            "changePct": round(change_pct, 2),
            "asOf": ref_candles[-1]["date"],
        }

        commodity_doc = {
            "key": key,
            "symbol": symbol,
            "commodityName": cfg["name"],
            "prefix": cfg["prefix"],
            "unit": cfg["unit"],
            "source": "Yahoo Finance",
            "updatedAt": updated_at,
            "timeframes": tf_payload,
        }

        out_path = os.path.join(DATA_DIR, f"{key}.json")
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(commodity_doc, f, separators=(",", ":"))

    summary_path = os.path.join(DATA_DIR, "summary.json")
    with open(summary_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)

    print(f"\nWrote market data to {DATA_DIR} (updatedAt={updated_at})")
    if failures:
        print(f"Warnings/failures: {', '.join(failures)}", file=sys.stderr)
        if len(failures) == len(COMMODITIES) * len(TIMEFRAMES):
            sys.exit(1)


if __name__ == "__main__":
    main()
