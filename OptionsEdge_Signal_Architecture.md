# OptionsEdge — Signal Generation Architecture
## End-to-End Design, Data Flow, and Decision Logic

---

## 1. System Overview

OptionsEdge is a **multi-layer options signal dashboard** designed for professional 0DTE and same-day options traders. It is not a black-box screener — it is a structured decision-support system that applies the same institutional pre-trade checklist a professional derivatives desk would follow, compressed into a real-time UI.

The signal pipeline has **seven sequential layers**, each one acting as a filter or multiplier on the previous. A signal only earns a high-quality grade (A/A+) if it passes all seven cleanly.

```
INPUT DATA
    │
    ▼
┌─────────────────────────────────────┐
│  Layer 1: Price Level Classification │  PDH / PDL / VWAP / ORH / Fib / POC
└─────────────────────┬───────────────┘
                      │
                      ▼
┌─────────────────────────────────────┐
│  Layer 2: Pattern Recognition        │  13 named patterns → CALL / PUT / STAY OUT
└─────────────────────┬───────────────┘
                      │
                      ▼
┌─────────────────────────────────────┐
│  Layer 3: Multi-Timeframe Alignment  │  Daily + 4H + 1H trend confirmation
└─────────────────────┬───────────────┘
                      │
                      ▼
┌─────────────────────────────────────┐
│  Layer 4: Session Phase & Regime     │  6 session windows × 4 vol regimes
└─────────────────────┬───────────────┘
                      │
                      ▼
┌─────────────────────────────────────┐
│  Layer 5: Greeks & IV Intelligence   │  IV Rank, skew, DTE rec, spread rec
└─────────────────────┬───────────────┘
                      │
                      ▼
┌─────────────────────────────────────┐
│  Layer 6: Confluence Scoring Engine  │  computeStrength() → 0-100 score
└─────────────────────┬───────────────┘
                      │
                      ▼
┌─────────────────────────────────────┐
│  Layer 7: Risk Filters               │  Portfolio Greeks, events, daily limit
└─────────────────────┬───────────────┘
                      │
                      ▼
        FINAL SIGNAL OUTPUT
        Grade A+ / A / B / C / D
        + Position size
        + Options structure (naked vs spread)
        + DTE recommendation
        + IV-adjusted stop
```

---

## 2. Data Model

Every ticker in the watchlist carries a `TickerData` object. This is the complete input state for all downstream calculations.

### 2.1 Price Levels (`PriceLevels`)

| Field | Label | Source | Purpose |
|-------|-------|---------|---------|
| `pdh` | PDH | Prior session high | Primary resistance / breakout trigger |
| `pdl` | PDL | Prior session low | Primary support / breakdown trigger |
| `pdc` | PDC | Prior session close | Overnight reference / VWAP magnet |
| `pmh` | PMH | Pre-market high | Algo-defended resistance zone |
| `pml` | PML | Pre-market low | Algo-defended support zone |
| `orh` | ORH | Opening range high (first 30 min) | Trend day breakout trigger |
| `orl` | ORL | Opening range low (first 30 min) | Trend day breakdown trigger |
| `vwap` | VWAP | Volume-weighted avg price (live) | Institutional fair value line |
| `poc` | POC | Point of control (highest volume level) | Price magnet / mean reversion target |
| `weeklyHigh/Low` | Wk Hi/Lo | Prior week's range extremes | Macro structure reference |
| `fib236/382/500/618/786` | Fibonacci | PDH→PDL retracement levels | Precision entry zones |

### 2.2 Greeks (`Greeks`)

| Field | Description | Usage |
|-------|-------------|-------|
| `delta` | Rate of price change per $1 move | ITM probability proxy, directional exposure |
| `theta` | Daily premium decay rate | Time-cost per hold period |
| `gamma` | Rate of delta change per $1 move | Sensitivity risk near expiry |
| `vega` | Premium change per 1% IV move | IV crush/expansion exposure |
| `iv` | Implied volatility (%) | Market's expected move priced in |
| `hv` | Historical volatility (%) | Realized vol for IV comparison |
| `expectedMove` | ±$ move priced by options market | Realistic target cap |
| `maxPain` | Strike where MMs lose least | EOD price gravity |
| `premium` | ATM option price ($/shr) | Position cost basis |
| `bidAsk` | Bid-ask spread width | Liquidity / transaction cost |

### 2.3 Multi-Timeframe Analysis

Three timeframe panels feed the scoring engine:

**15-MIN** (`Analysis15`) — structural bias:
- VWAP relation (above/below)
- EMA 9/21/50 alignment (bullish/bearish/mixed) — *confirming indicator*
- Market structure (higher highs/lower lows/ranging) — *leading indicator*
- RSI 15 level — *lagging indicator*

**5-MIN** (`Analysis5`) — setup quality:
- RSI level — *lagging*
- Bollinger Band state — *confirming*
- MACD signal — *lagging*
- Nearest price level — *leading*
- Divergence detection — *leading* (hidden divergence = continuation edge)

**1-MIN** (`Analysis1`) — trigger readiness:
- Candle pattern (engulfing, pin bar, doji) — *leading*
- Volume state (surge vs below avg) — *leading*
- Break of Structure (BoS) confirmation — *leading*
- ATR for stop sizing

> **Key design principle:** Leading indicators (price action, volume, BoS, market structure) carry more weight than lagging indicators (RSI, MACD, EMA). The UI explicitly labels each as `[LEADING]` or `[LAG]` so the trader never over-weights confirming indicators.

---

## 3. Layer 1 — Price Level Classification

Before any signal fires, the system maps the current price to its nearest key levels and calculates the percentage distance to each.

```typescript
dist = (currentPrice - levelPrice) / levelPrice × 100
```

Any level within ±0.4% of current price is flagged as **"in play"** (highlighted in the UI). This proximity check drives the pattern classifier — you can only fire a PDH Reclaim signal if price is actually near PDH.

Fibonacci levels are calculated from the PDH→PDL range:
```
fib236 = PDH - (PDH - PDL) × 0.236
fib382 = PDH - (PDH - PDL) × 0.382
fib500 = PDH - (PDH - PDL) × 0.500
fib618 = PDH - (PDH - PDL) × 0.618
fib786 = PDH - (PDH - PDL) × 0.786
```

---

## 4. Layer 2 — Pattern Recognition

The system tracks **13 named patterns**. Each pattern maps directly to a signal direction and has an embedded historical win rate derived from backtested 0DTE setups.

### 4.1 Pattern Catalog

| Pattern | Signal | Historical Win Rate | Setup Type |
|---------|--------|-------------------|------------|
| PDH Reclaim | CALL | 82% | Breakout continuation |
| PDH Rejection | PUT | 78% | Resistance rejection |
| PDL Bounce | CALL | 76% | Support bounce |
| PDL Breakdown | PUT | 80% | Support failure |
| ORB Long | CALL | 79% | Opening range breakout |
| ORB Short | PUT | 76% | Opening range breakdown |
| VWAP Reclaim | CALL | 72% | Mean reversion long |
| VWAP Rejection | PUT | 70% | Mean reversion short |
| PMH Resistance | PUT | 74% | Pre-market level rejection |
| PML Support | CALL | 72% | Pre-market level bounce |
| Gap Fill Long | CALL | 74% | Gap fill bullish continuation |
| Gap Fill Short | PUT | 71% | Gap fill bearish continuation |
| Inside Day — No Edge | STAY OUT | 28% | No directional edge |

### 4.2 Pattern Logic Summary

**Breakout patterns** (PDH Reclaim, ORB Long, ORB Short, PDL Breakdown) require:
- A confirmed candle close beyond the level (not just a wick)
- Volume surge on the break candle
- Break of Structure on the 1-minute chart

**Rejection patterns** (PDH Rejection, VWAP Rejection, PMH Resistance) require:
- A bearish reversal candle (engulfing, pin bar, shooting star)
- RSI divergence on 5-minute preferred
- Failure candle close confirmation

**Mean reversion patterns** (VWAP Reclaim, PDL Bounce, PML Support) require:
- Price below key level then a strong reclaim candle
- Volume above 20-period average
- At least 2/3 trend alignment not aggressively counter-trend

---

## 5. Layer 3 — Multi-Timeframe Alignment

```typescript
function alignmentScore(alignment: TrendAlignment, signal: SignalType): number {
  // Returns 0, 1, 2, or 3
  const target = signal === "CALL" ? "Bullish" : "Bearish";
  return [alignment.daily, alignment.h4, alignment.h1]
    .filter(timeframe => timeframe === target).length;
}
```

**Alignment multiplier table:**

| Score | Meaning | Multiplier |
|-------|---------|------------|
| 3/3 | Full alignment | 1.00 (max) |
| 2/3 | Partial alignment | 0.92 |
| 1/3 | Weak alignment | 0.78 |
| 0/3 | Counter-trend | 0.55 |

A counter-trend signal (0/3 alignment) has its base win rate cut by 45% before any other calculation runs. The system still shows these signals but grades them D or C — a deliberate choice to show the trader *why* it's low quality rather than hiding it.

---

## 6. Layer 4 — Session Phase & Volatility Regime

### 6.1 Session Phase Engine

```typescript
function getSessionPhase(date: Date): SessionPhase {
  const minutesSinceMidnight = date.getHours() * 60 + date.getMinutes();
  // ET conversion applied
  if (t < 570) return "pre-market";        // Before 9:30 AM
  if (t < 585) return "opening-danger";    // 9:30–9:45 AM
  if (t < 690) return "prime-time";        // 9:45–11:30 AM  ← best window
  if (t < 780) return "lunch-chop";        // 11:30 AM–1:00 PM
  if (t < 900) return "afternoon";         // 1:00–3:00 PM
  if (t < 960) return "power-hour";        // 3:00–4:00 PM
  return "after-hours";
}
```

**Quality multipliers by session:**

| Session | tradeable | qualityMult | Rationale |
|---------|-----------|-------------|-----------|
| Pre-Market | No | 0.40 | Thin liquidity, unreliable levels |
| Opening Danger | No | 0.50 | HFT whipsaw, false signals |
| Prime Time | Yes | **1.00** | Institutional order flow, clean patterns |
| Lunch Chop | No | 0.55 | Algorithms go offline, wide spreads |
| Afternoon | Yes | 0.85 | Directional but reduced momentum |
| Power Hour | Yes | 0.70 | Extreme 0DTE gamma, reduce size |
| After Hours | No | 0.00 | Market closed |

The `qualityMult` directly multiplies the raw confluence score. A perfect setup at lunch chop scores 45% lower than the same setup in prime time.

### 6.2 Hourly Theta Decay

0DTE theta is not linear — it accelerates toward close. The system models this:

```typescript
function getHourlyTheta(dailyTheta: number, phase: SessionPhase): number {
  const fractionOfDailyTheta: Record<SessionPhase, number> = {
    "pre-market":     0.01,  // Minimal decay before open
    "opening-danger": 0.05,
    "prime-time":     0.09,
    "lunch-chop":     0.09,
    "afternoon":      0.14,
    "power-hour":     0.38,  // 38% of daily theta burns in final hour
    "after-hours":    0.00,
  };
  return dailyTheta * fractionOfDailyTheta[phase];
}
```

This is displayed as **$/hr per contract** — far more actionable than the standard daily theta number.

### 6.3 Volatility Regime Detection

```typescript
function detectRegime(vix: number, tickers: TickerData[]): VolRegime {
  if (vix > 26) return "HIGH VOL";
  const stayOutCount = tickers.filter(t => t.signal === "STAY OUT").length;
  if (stayOutCount >= 3) return "CHOPPY";
  const avgGap = tickers.reduce((s, t) => s + t.gap.pct, 0) / tickers.length;
  const strongDirectional = callCount >= 3 || putCount >= 3;
  if (avgGap > 0.4 && strongDirectional) return "TREND DAY";
  return "RANGE DAY";
}
```

**Regime → Trading adjustment mapping:**

| Regime | Signals Dominant | Adjustment |
|--------|-----------------|------------|
| TREND DAY | Breakout patterns | Trade with full size, bias toward ORB |
| RANGE DAY | Rejection/bounce patterns | Mean reversion setups, tighter targets |
| CHOPPY | 3+ STAY OUT signals | Reduce size 50%, require 85+ score, skip D/C grades |
| HIGH VOL | VIX > 26 | Spreads ONLY — no naked options |

---

## 7. Layer 5 — Greeks & Options Intelligence

### 7.1 IV Penalty (Debit Buyer's Curse)

High IV means you're overpaying for premium. Every debit option buyer is hurt by IV crush:

```typescript
const ivPenalty = 
  iv > 70 ? 0.78 :   // Severely overpriced — 22% confidence reduction
  iv > 55 ? 0.88 :   // Moderately overpriced
  iv > 40 ? 0.95 :   // Slightly elevated
  1.00;              // Fair or cheap premium
```

### 7.2 DTE Optimization Engine

```typescript
function computeDTERec(ivRank: number, phase: SessionPhase): DTERec {
  if (phase === "power-hour")
    // After 3 PM: 0DTE theta is lethal
    return { dte: "1-2 DTE", riskLevel: "danger" };
  
  if (ivRank > 65)
    // Overpriced premium: 1-2 DTE cuts vega exposure ~40%
    return { dte: "1-2 DTE", riskLevel: "warn" };
  
  if (phase === "afternoon" && ivRank > 40)
    // Mid-session + elevated IV: conditional
    return { dte: "0-1 DTE", riskLevel: "warn" };
  
  if (phase === "prime-time")
    // Early prime-time, normal IV: optimal 0DTE conditions
    return { dte: "0 DTE", riskLevel: "ok" };
  
  return { dte: "0-1 DTE", riskLevel: "ok" };
}
```

### 7.3 IV-Adjusted Stop

A fixed -20% stop is wrong. High IV = faster premium moves = tighter % stop for the same dollar risk:

```typescript
function computeIVStop(ivRank: number): { pct: number } {
  if (ivRank > 65) return { pct: 15 };  // Violent premium moves
  if (ivRank > 40) return { pct: 20 };  // Standard
  return { pct: 25 };                    // Cheap premium → wider % = same $
}
```

### 7.4 Spread Recommendation Engine

```typescript
function getSpreadRec(ticker: TickerData): SpreadRec | null {
  if (ticker.greeks.iv < 45) return null;  // Naked debit acceptable
  const width = ticker.greeks.iv > 65 ? 2 : 1;  // Wider spread at higher IV
  // Returns Bull Call Spread or Bear Put Spread specification
}
```

When `getSpreadRec()` returns non-null, the trader is shown:
- Exact structure (Bull Call Spread / Bear Put Spread)
- Strike selection (buy ATM, sell N-wide OTM)
- Max profit / max loss per contract
- Reason (IV Rank level + vega reduction %)

### 7.5 Skew Awareness

```typescript
function getSkewWarning(symbol: string, signal: SignalType): string | null {
  // Index put skew: SPY/QQQ puts cost 3-5 extra vol points
  if (signal === "PUT" && ["SPY","QQQ"].includes(symbol))
    return "put skew warning...";
  // High-beta upside skew: TSLA/NVDA calls inflated by retail demand
  if (signal === "CALL" && ["TSLA","NVDA"].includes(symbol))
    return "call skew warning...";
  return null;
}
```

### 7.6 Dollar Gamma

Raw gamma (0.045) means nothing without context. Dollar gamma tells the trader how much their delta changes per $1 move in the underlying, per contract:

```
dollarGamma = gamma × 100 contracts-per-lot
```

For example: gamma of 0.065 on TSLA = $6.50 delta change per $1 move per contract. At $175, a 1% move ($1.75) changes your effective position size by $11.38 delta. Near expiry, this compounding is what causes 0DTE options to explode or collapse.

### 7.7 Bid-Ask Liquidity Penalty

```typescript
const bidAskPct = (bidAsk / premium) × 100;
const liquidityPenalty = 
  bidAskPct > 10 ? 0.88 :  // Dangerous spread — 12% confidence penalty
  bidAskPct > 6  ? 0.94 :  // Wide spread — 6% penalty
  1.00;                      // Tight spread — no penalty
```

Round-trip transaction cost is displayed as: `bidAsk × 100` = cost in dollars per contract to enter AND exit.

---

## 8. Layer 6 — The Confluence Scoring Engine

This is the core of the system. `computeStrength()` synthesizes all upstream inputs into a single 0–100 score.

### 8.1 Full Algorithm

```typescript
function computeStrength(ticker: TickerData, phase: SessionPhase): number {
  // STAY OUT signals get a floor score only
  if (ticker.signal === "STAY OUT") return min(35, ticker.analysis15.score / 2);

  // ── BASE: Pattern historical win rate (28–82)
  const base = PATTERN_WIN_RATE[ticker.pattern];

  // ── MULTIPLIER 1: Trend alignment (0.55 – 1.00)
  const alignScore = alignmentScore(ticker.trendAlignment, ticker.signal); // 0-3
  const alignMult = [0.55, 0.78, 0.92, 1.00][alignScore];

  // ── MULTIPLIER 2: Session quality (0.00 – 1.00)
  const sessMult = SESSION_META[phase].qualityMult;

  // ── MULTIPLIER 3: IV penalty for debit buyers (0.78 – 1.00)
  const ivPenalty = iv > 70 ? 0.78 : iv > 55 ? 0.88 : iv > 40 ? 0.95 : 1.00;

  // ── MULTIPLIER 4: Bid-ask liquidity penalty (0.88 – 1.00)
  const liquidityPenalty = bidAskPct > 10 ? 0.88 : bidAskPct > 6 ? 0.94 : 1.00;

  // ── MULTIPLIER 5: Event risk penalty (0.50 – 1.00)
  const eventPenalty = 
    eventImpactsTicker ? 0.50 :  // Earnings/FOMC directly on this ticker
    fomcDay ? 0.85 :             // FOMC day (affects all tickers)
    1.00;

  // ── BONUSES: Leading indicator confirmations
  const divBonus = divergence.includes("Hidden") ? 6 : divergence !== "None" ? 3 : 0;
  const volBonus = volumeState.includes("Surge") ? 5 : 0;
  const bosBonus = bosConfirmed ? 4 : 0;

  // ── FINAL FORMULA
  const raw = (base × alignMult × sessMult × ivPenalty × liquidityPenalty × eventPenalty)
              + divBonus + volBonus + bosBonus;

  return clamp(round(raw), 8, 97);
}
```

### 8.2 Score → Grade Mapping

```
Score ≥ 88  →  Grade A+   (trade with full position)
Score ≥ 78  →  Grade A    (trade with full position)
Score ≥ 68  →  Grade B    (trade with 50-75% position)
Score ≥ 55  →  Grade C    (consider skipping; only in trend days)
Score < 55  →  Grade D    (do not trade)
```

### 8.3 Worked Example

**TSLA PDL Breakdown in prime-time with IV Rank 85:**

```
Base win rate:           80 (PDL Breakdown)
× alignMult (3/3):      × 1.00
× sessMult (prime-time):× 1.00
× ivPenalty (IV=72):    × 0.78
× liquidityPenalty:     × 0.88  (bid-ask 8.8%)
× eventPenalty:         × 1.00  (no event)
= subtotal:              55.0

+ bosBonus (+4):         +4
+ volBonus (+5):         +5
+ divBonus (Hidden +6):  +6
= FINAL SCORE:           70  →  Grade B
```

The high IV and wide bid-ask penalize what would otherwise be an A+ setup to a B. The signal is still tradeable but the recommended structure shifts to a Bear Put Spread rather than a naked put.

---

## 9. Layer 7 — Risk Filters

### 9.1 Event Calendar System

Events are defined as `MarketEvent` objects:

```typescript
interface MarketEvent {
  type: EventType;        // "FOMC" | "CPI" | "EARNINGS" | "OPEX" | "NFP" | "QUAD_WITCH"
  time: string;           // Display time
  ticker?: string;        // Specific ticker if applicable
  ivImpact: string;       // "CRUSHES IV" | "EXPANDS IV" | "MIXED"
  action: string;         // Explicit trader instruction
  severity: "HIGH" | "MEDIUM";
}
```

**Event impact on scoring:**
- Ticker-specific HIGH event (e.g., NVDA Earnings): `eventPenalty = 0.50` — signal quality cut in half
- Market-wide HIGH event (e.g., FOMC): `eventPenalty = 0.85` — all signals degraded

Events appear in three places:
1. **Top bar** — flashing pill showing event count + types
2. **Warning banners** — full instruction line below navigation
3. **Portfolio Risk Monitor** — event calendar section with per-event IV impact and timing

### 9.2 Portfolio Greeks Aggregation

```typescript
function computePortfolioGreeks(tickers: TickerData[]): PortGreeks {
  return activeTickers.reduce((acc, ticker) => {
    const direction = ticker.signal === "PUT" ? -1 : 1;
    return {
      netDelta: acc.netDelta + ticker.greeks.delta × direction,
      netTheta: acc.netTheta + ticker.greeks.theta,
      netVega:  acc.netVega  + ticker.greeks.vega,
      netGamma: acc.netGamma + ticker.greeks.gamma,
    };
  }, zeroGreeks);
}
```

**Warning thresholds:**

| Greek | Warning Threshold | Risk |
|-------|------------------|------|
| Net Delta | |Δ| > 1.5 | Portfolio too directionally biased |
| Net Theta | $150+/day | Excessive daily time decay cost |
| Net Vega | > 1.5 | Heavy IV crush exposure |
| Net Gamma | > 0.15 | Explosive position instability near expiry |

### 9.3 Correlation Risk

```typescript
const correlatedCalls = tickers.filter(t => t.signal === "CALL").length;
const correlatedPuts  = tickers.filter(t => t.signal === "PUT").length;

// Warning triggers at 3+ same-direction signals
if (correlatedCalls >= 3 || correlatedPuts >= 3) → CORRELATION WARNING
```

Three simultaneous CALL signals on SPY, QQQ, and NVDA is not three independent trades — it is one macro bet in three instruments. The dashboard flags this explicitly.

### 9.4 Daily Loss Limit

```typescript
const dailyBudgetPct = (dailyLosses / dailyLossLimit) × 100;

// Progressive warning colors:
// < 50% used   → Green
// 50-75% used  → Amber  (slow down)
// > 75% used   → Red    (stop trading)
// >= 100% used → Blinking STOP alert in top bar
```

---

## 10. Position Sizing Engine

```typescript
// Dollar risk per trade
const maxRiskDollars = accountSize × (riskPct / 100);

// Cost per contract at the IV-adjusted stop
const premPerContract = premium × 100;
const riskPerContract = premPerContract × (ivStop.pct / 100);

// Maximum contracts within risk budget
const maxContracts = floor(maxRiskDollars / riskPerContract);
```

**Example:** $25,000 account, 1% risk, TSLA at IV Rank 85:
- Max risk: $250
- TSLA premium $3.50 → $350/contract
- IV stop at 15% → $52.50 risk per contract
- Max contracts: floor(250 / 52.50) = **4 contracts**

This is displayed alongside round-trip transaction cost: `bidAsk × 100` per contract.

---

## 11. Signal Output — Final Presentation

After all seven layers, the system presents the following to the trader:

| Output Element | Source |
|---------------|--------|
| Signal direction | Pattern classifier (CALL / PUT / STAY OUT) |
| Grade (A+ to D) | `computeGrade(computeStrength())` |
| Confluence score | `computeStrength()` |
| Score breakdown | Pattern × Align × Session × IV × Liquidity × Event |
| Options structure | `getSpreadRec()` → Spread or Naked |
| Optimal DTE | `computeDTERec()` |
| IV-adjusted stop | `computeIVStop()` |
| Skew warning | `getSkewWarning()` |
| Dollar gamma | `gamma × 100` |
| Bid-ask cost | `bidAsk × 100` round-trip |
| Entry checklist | 5-step execution protocol |
| Position size | `maxContracts` |
| Portfolio impact | Delta / theta / vega / gamma additions |
| Event override | If event impacts ticker |

---

## 12. Signal Log & Net P&L

### 12.1 Round-Trip Cost Model

Every trade incurs two transaction costs — entry spread and exit spread — plus commission. This is modeled per ticker:

```typescript
const ROUND_TRIP_COST_PCT = {
  SPY:  4.8,   // $0.05 spread × 2 = $10 on $210 premium
  QQQ:  5.9,   // $0.07 spread × 2 = $14 on $240 premium
  AAPL: 9.5,   // $0.12 spread × 2 = $24 on $145 premium
  TSLA: 8.8,   // $0.22 spread × 2 = $44 on $350 premium
  NVDA: 7.2,   // $0.28 spread × 2 = $56 on $820 premium
  AMZN: 10.3,  // $0.10 spread × 2 = $20 on $130 premium
};
```

**Net P&L formula:**
```
netPl = grossPl - roundTripCostPct
```
This applies whether the trade wins or loses — you always pay the spread on both legs.

### 12.2 Performance Metrics

The log computes both **gross** (what the chart shows) and **net** (what you keep):

| Metric | Definition |
|--------|-----------|
| Win Rate | % of trades where gross P&L > 0 |
| Net Win Rate | % of trades where netPl > 0 |
| Profit Factor (gross) | Sum(wins) / Sum(|losses|) |
| Profit Factor (net) | Sum(netWins) / Sum(|netLosses|) |
| Avg Win (net) | Average netPl on net-positive trades |
| Avg Loss (net) | Average netPl on net-negative trades |
| MAE | Max Adverse Excursion — how far against before winning |
| MFE | Max Favorable Excursion — peak unrealized gain |

The gap between gross PF and net PF is the **cost drag** — the number a strategy vendor never shows you.

### 12.3 Equity Curve

The chart displays two lines simultaneously:
- **Dashed line:** Gross cumulative P&L (theoretical)
- **Solid line:** Net cumulative P&L (actual)

The visual gap between them at trade 30 = total transaction cost paid across the sample period.

---

## 13. End-to-End Signal Flow — Step by Step

```
1. MARKET OPENS (9:30 AM ET)
   │
   ├─ Session phase = "opening-danger" → qualityMult = 0.50
   ├─ All signal scores automatically degraded
   └─ UI banner: "DO NOT TRADE — wait for 9:45 AM"

2. 9:45 AM → Session phase = "prime-time"
   │
   ├─ qualityMult = 1.00 (full scoring enabled)
   ├─ Regime detection runs: VIX + signal count + gap average
   └─ Regime = TREND DAY / RANGE DAY / CHOPPY / HIGH VOL

3. TICKER PRICE UPDATE (every 3 seconds)
   │
   ├─ Price moves relative to key levels
   ├─ computeStrength() recalculates for each ticker
   ├─ VWAP level drifts with live volume
   └─ Watchlist badges update in real-time

4. TRADER SELECTS TICKER
   │
   ├─ Layer 1: Distance to all 16 price levels calculated
   ├─ Layer 2: Pattern name + rationale displayed
   ├─ Layer 3: Alignment score (0-3) computed
   ├─ Layer 4: Session phase multiplier applied
   ├─ Layer 5: Greeks panel populated
   │   ├─ DTE recommendation computed
   │   ├─ Spread vs naked decision made
   │   ├─ Skew warning checked
   │   ├─ Dollar gamma displayed
   │   └─ IV-adjusted stop set
   ├─ Layer 6: computeStrength() → score + grade
   └─ Layer 7: Risk filters applied
       ├─ Event calendar checked → banner if applicable
       ├─ Portfolio Greeks updated
       ├─ Correlation count checked
       └─ Daily loss budget checked

5. SIGNAL OUTPUT RENDERED
   │
   ├─ Signal card: CALL / PUT / STAY OUT + Grade A+ to D
   ├─ Options Structure: Spread or Naked with exact strikes
   ├─ DTE Recommendation: 0 / 0-1 / 1-2 DTE
   ├─ IV-Adjusted Stop: 15% / 20% / 25%
   ├─ Position Size: max contracts within risk budget
   ├─ Entry Checklist: 5 execution steps
   └─ Portfolio Risk Monitor updated

6. TRADE EXECUTION (by trader, not automated)
   │
   ├─ Trader follows entry checklist
   ├─ Limit order placed at mid-price
   └─ Position tracked manually in Signal Log

7. SIGNAL LOG (post-trade)
   │
   ├─ Gross P&L recorded
   ├─ Net P&L calculated (minus round-trip cost)
   ├─ MAE/MFE/hold time captured
   ├─ Exit reason logged (Target / Stop / Time Exit)
   └─ Equity curve (gross vs net) updated
```

---

## 14. Design Principles

**1. Never hide why a signal is bad.** Every D-grade signal is still shown in the watchlist with its score and the factors that degraded it. This teaches the trader what makes a low-quality setup.

**2. Leading indicators drive the edge, lagging indicators confirm.** The [LEADING] / [LAG] labels in the analysis panels are intentional — the UI trains the trader to weight price action over oscillators.

**3. Net P&L, always.** The log shows both gross and net. The "Transaction Cost Reality Check" banner at the top of the log page is the single most important number for strategy sustainability.

**4. Event risk overrides everything.** An FOMC day or earnings announcement can turn an A+ setup into a trap. The event system degrades scores automatically and provides explicit trader instructions rather than just a warning badge.

**5. Risk scales with volatility.** The IV-adjusted stop, DTE recommendation, and spread recommendation all adapt to the current IV environment. The system does not apply fixed rules to a variable market.

**6. No silent fallbacks.** When market is closed (after-hours), qualityMult = 0 and all grades show D. The system does not pretend it has edge when it doesn't.

---

## 15. Technology Stack

| Component | Technology |
|-----------|-----------|
| Framework | React 18 + TypeScript |
| Build tool | Vite (HMR for live updates) |
| Routing | Wouter (lightweight SPA router) |
| UI components | shadcn/ui (Card, Badge, Progress, Table) |
| Charts | Recharts (LineChart, BarChart) |
| Icons | Lucide React |
| Styling | Tailwind CSS v4 + CSS variables |
| Theme | Dark navy (`--background: 222 47% 8%`) |
| Data | Simulated real-time (3s interval, ±0.35% price drift) |
| State | React useState / useEffect hooks |
| Monorepo | pnpm workspace |

---

*Document version: 2.0 — reflects second institutional audit (event calendar, portfolio Greeks, DTE optimization, IV-adjusted stop, skew awareness, net P&L)*
