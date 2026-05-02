import { useState, useEffect } from "react";
import {
  ArrowUpRight, ArrowDownRight, TrendingUp, TrendingDown,
  AlertTriangle, Minus, Activity, Crosshair, BarChart2, Zap,
  Layers, Target, Clock, Shield, Calculator, Gauge, AlertCircle,
  CheckCircle2, XCircle, CalendarDays
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

// ── Types ──────────────────────────────────────────────────────────────────
type SignalType = "CALL" | "PUT" | "STAY OUT";
type PatternType =
  | "PDH Reclaim" | "PDH Rejection"
  | "PDL Bounce" | "PDL Breakdown"
  | "ORB Long" | "ORB Short"
  | "VWAP Reclaim" | "VWAP Rejection"
  | "PMH Resistance" | "PML Support"
  | "Gap Fill Long" | "Gap Fill Short"
  | "Inside Day — No Edge";
type TrendDir = "Bullish" | "Bearish" | "Neutral";
type DivType = "Bullish Hidden" | "Bearish Hidden" | "Bullish Regular" | "Bearish Regular" | "None";
type QualityGrade = "A+" | "A" | "B" | "C" | "D";
type SessionPhase = "pre-market" | "opening-danger" | "prime-time" | "lunch-chop" | "afternoon" | "power-hour" | "after-hours";
type VolRegime = "TREND DAY" | "RANGE DAY" | "CHOPPY" | "HIGH VOL";
type EventType = "FOMC" | "CPI" | "EARNINGS" | "OPEX" | "NFP" | "QUAD_WITCH";

interface MarketEvent {
  type: EventType; time: string; ticker?: string;
  ivImpact: "CRUSHES IV" | "EXPANDS IV" | "MIXED";
  action: string; severity: "HIGH" | "MEDIUM";
}

// ── Simulated today's events — connect to calendar/earnings API in production ──
const TODAY_EVENTS: MarketEvent[] = [
  {
    type: "FOMC", time: "2:00 PM ET", severity: "HIGH",
    ivImpact: "CRUSHES IV",
    action: "Close ALL option longs by 1:30 PM. IV collapses immediately post-announcement — direction doesn't matter. Long vega into FOMC = donating premium.",
  },
  {
    type: "EARNINGS", time: "After Close", ticker: "NVDA", severity: "HIGH",
    ivImpact: "CRUSHES IV",
    action: "NVDA IV will crush 40-60% post-earnings. Buying NVDA calls today means you own IV that evaporates at close. This event OVERRIDES any NVDA CALL signal.",
  },
];

interface PriceLevels {
  pdh: number; pdl: number; pdc: number;
  pmh: number; pml: number;
  orh: number; orl: number; vwap: number;
  weeklyHigh: number; weeklyLow: number;
  poc: number;
  fib236: number; fib382: number; fib500: number; fib618: number; fib786: number;
}
interface Greeks {
  delta: number; theta: number; gamma: number; vega: number;
  iv: number; hv: number; expectedMove: number; maxPain: number; premium: number;
  bidAsk: number;
}
interface GapData { pct: number; type: "up" | "down" | "flat"; }
interface TrendAlignment { daily: TrendDir; h4: TrendDir; h1: TrendDir; }
interface Analysis15 { score: number; vwapRelation: "above" | "below"; emaAlignment: "bullish" | "bearish" | "mixed"; structure: string; rsi15: number; }
interface Analysis5 { score: number; rsi: number; bbState: string; macd: string; nearLevel: string; divergence: DivType; }
interface Analysis1 { score: number; candlePattern: string; volumeState: string; bosConfirmed: boolean; atr: number; }
interface TickerData {
  symbol: string; price: number; changePct: number; ivRank: number;
  signal: SignalType; pattern: PatternType; triggerLevel: string;
  levels: PriceLevels; greeks: Greeks; gap: GapData;
  trendAlignment: TrendAlignment;
  analysis15: Analysis15; analysis5: Analysis5; analysis1: Analysis1;
}
interface SignalLog {
  id: string; ticker: string; type: SignalType; pattern: PatternType;
  time: string; score: number; result: "WON" | "LOST" | "PENDING"; pl: string;
}
interface PortGreeks { netDelta: number; netTheta: number; netVega: number; netGamma: number; activeCount: number; }
interface DTERec { dte: string; reason: string; riskLevel: "ok" | "warn" | "danger"; }
interface SpreadRec { structure: string; buy: string; sell: string; maxProfit: string; maxLoss: string; reason: string; }

// ── Constants ──────────────────────────────────────────────────────────────
const MARKET = { vix: 18.4, pcr: 0.85, tick: 420, adLine: "2,140 / 820" };

const PATTERN_WIN_RATE: Record<PatternType, number> = {
  "PDH Reclaim": 82, "PDH Rejection": 78,
  "PDL Bounce": 76, "PDL Breakdown": 80,
  "ORB Long": 79, "ORB Short": 76,
  "VWAP Reclaim": 72, "VWAP Rejection": 70,
  "PMH Resistance": 74, "PML Support": 72,
  "Gap Fill Long": 74, "Gap Fill Short": 71,
  "Inside Day — No Edge": 28,
};

// ── Session phase ──────────────────────────────────────────────────────────
function getSessionPhase(d: Date): SessionPhase {
  const t = d.getHours() * 60 + d.getMinutes();
  if (t < 570) return "pre-market";
  if (t < 585) return "opening-danger";
  if (t < 690) return "prime-time";
  if (t < 780) return "lunch-chop";
  if (t < 900) return "afternoon";
  if (t < 960) return "power-hour";
  return "after-hours";
}
const SESSION_META: Record<SessionPhase, { label: string; color: string; advice: string; tradeable: boolean; qualityMult: number }> = {
  "pre-market":     { label: "Pre-Market",            color: "text-purple-400",       advice: "Watch levels — no trades yet",                  tradeable: false, qualityMult: 0.4 },
  "opening-danger": { label: "Opening Danger Zone",   color: "text-rose-500",         advice: "DO NOT TRADE — wait for 9:45 AM clarity",       tradeable: false, qualityMult: 0.5 },
  "prime-time":     { label: "Prime Time 9:45-11:30", color: "text-emerald-400",      advice: "Best window — highest-quality setups only",     tradeable: true,  qualityMult: 1.0 },
  "lunch-chop":     { label: "Lunch Chop 11:30-1:00", color: "text-amber-400",        advice: "AVOID — choppy, algos off, wide spreads",       tradeable: false, qualityMult: 0.55 },
  "afternoon":      { label: "Afternoon 1:00-3:00",   color: "text-cyan-400",         advice: "Selective — confirmed breakouts only",          tradeable: true,  qualityMult: 0.85 },
  "power-hour":     { label: "Power Hour 3:00-4:00",  color: "text-orange-400",       advice: "Extreme Gamma on 0DTE — reduce size 50%",       tradeable: true,  qualityMult: 0.7 },
  "after-hours":    { label: "After Hours",            color: "text-muted-foreground", advice: "Market closed — review your trades",            tradeable: false, qualityMult: 0 },
};

// ── Dynamic scoring ────────────────────────────────────────────────────────
function alignmentScore(a: TrendAlignment, signal: SignalType): number {
  if (signal === "STAY OUT") return 0;
  const target = signal === "CALL" ? "Bullish" : "Bearish";
  return [a.daily, a.h4, a.h1].filter(d => d === target).length;
}
function computeStrength(tk: TickerData, phase: SessionPhase): number {
  if (tk.signal === "STAY OUT") return Math.min(35, tk.analysis15.score / 2);
  const base = PATTERN_WIN_RATE[tk.pattern];
  const aScore = alignmentScore(tk.trendAlignment, tk.signal);
  const alignMult = [0.55, 0.78, 0.92, 1.0][aScore];
  const sessMult = SESSION_META[phase].qualityMult;
  const ivPenalty = tk.greeks.iv > 70 ? 0.78 : tk.greeks.iv > 55 ? 0.88 : tk.greeks.iv > 40 ? 0.95 : 1.0;
  const bidAskPct = (tk.greeks.bidAsk / tk.greeks.premium) * 100;
  const liquidityPenalty = bidAskPct > 10 ? 0.88 : bidAskPct > 6 ? 0.94 : 1.0;
  const divBonus = tk.analysis5.divergence.includes("Hidden") ? 6 : tk.analysis5.divergence !== "None" ? 3 : 0;
  const volBonus = tk.analysis1.volumeState.includes("Surge") ? 5 : 0;
  const bosBonus = tk.analysis1.bosConfirmed ? 4 : 0;
  // Event penalty — option buying on event days is structurally penalized
  const eventTicker = TODAY_EVENTS.some(e => e.ticker === tk.symbol && e.severity === "HIGH");
  const fomcDay = TODAY_EVENTS.some(e => e.type === "FOMC");
  const eventPenalty = eventTicker ? 0.5 : fomcDay ? 0.85 : 1.0;
  const raw = (base * alignMult * sessMult * ivPenalty * liquidityPenalty * eventPenalty) + divBonus + volBonus + bosBonus;
  return Math.min(97, Math.max(8, Math.round(raw)));
}
function computeGrade(strength: number): QualityGrade {
  if (strength >= 88) return "A+";
  if (strength >= 78) return "A";
  if (strength >= 68) return "B";
  if (strength >= 55) return "C";
  return "D";
}

// ── Time-weighted theta ────────────────────────────────────────────────────
function getHourlyTheta(dailyTheta: number, phase: SessionPhase): number {
  const hourlyFrac: Record<SessionPhase, number> = {
    "pre-market": 0.01, "opening-danger": 0.05, "prime-time": 0.09,
    "lunch-chop": 0.09, "afternoon": 0.14, "power-hour": 0.38, "after-hours": 0,
  };
  return dailyTheta * hourlyFrac[phase];
}

// ── Vol regime ─────────────────────────────────────────────────────────────
function detectRegime(vix: number, tickers: TickerData[]): VolRegime {
  if (vix > 26) return "HIGH VOL";
  const stayOut = tickers.filter(t => t.signal === "STAY OUT").length;
  if (stayOut >= 3) return "CHOPPY";
  const callCnt = tickers.filter(t => t.signal === "CALL").length;
  const putCnt = tickers.filter(t => t.signal === "PUT").length;
  const avgGap = tickers.reduce((s, t) => s + t.gap.pct, 0) / tickers.length;
  if (avgGap > 0.4 && (callCnt >= 3 || putCnt >= 3)) return "TREND DAY";
  return "RANGE DAY";
}
const REGIME_META: Record<VolRegime, { color: string; advice: string; best: string }> = {
  "TREND DAY": { color: "text-emerald-400", advice: "ORB and PDH/PDL breakouts have maximum edge", best: "ORB Long / ORB Short / PDH Reclaim / PDL Breakdown" },
  "RANGE DAY": { color: "text-cyan-400",    advice: "Mean-reversion setups at key levels work best", best: "PDH Rejection / PDL Bounce / VWAP Reclaim / VWAP Rejection" },
  "CHOPPY":    { color: "text-amber-400",   advice: "Reduce size 50%. Require 85+ score only", best: "A+ setups at PDH/PDL extremes only" },
  "HIGH VOL":  { color: "text-rose-400",    advice: "Spreads ONLY. Naked options = extreme Gamma risk", best: "Debit spreads only — no naked options" },
};

// ── Portfolio Greeks aggregation ───────────────────────────────────────────
function computePortfolioGreeks(tickers: TickerData[]): PortGreeks {
  const active = tickers.filter(t => t.signal !== "STAY OUT");
  return active.reduce((acc, tk) => {
    const dir = tk.signal === "PUT" ? -1 : 1;
    return {
      netDelta: acc.netDelta + tk.greeks.delta * dir,
      netTheta: acc.netTheta + tk.greeks.theta,
      netVega: acc.netVega + tk.greeks.vega,
      netGamma: acc.netGamma + tk.greeks.gamma,
      activeCount: acc.activeCount + 1,
    };
  }, { netDelta: 0, netTheta: 0, netVega: 0, netGamma: 0, activeCount: 0 });
}

// ── DTE optimization ───────────────────────────────────────────────────────
function computeDTERec(ivRank: number, phase: SessionPhase): DTERec {
  if (phase === "power-hour")
    return { dte: "1-2 DTE", reason: "After 3 PM — 0DTE exponential theta kill. 1 DTE preserves position value overnight.", riskLevel: "danger" };
  if (ivRank > 65)
    return { dte: "1-2 DTE", reason: `IV Rank ${ivRank} — premium severely overpriced. 1-2 DTE cuts vega exposure ~40%.`, riskLevel: "warn" };
  if (phase === "afternoon" && ivRank > 40)
    return { dte: "0-1 DTE", reason: "Mid-session + elevated IV. 1 DTE if target is >1 ATR away.", riskLevel: "warn" };
  if (phase === "prime-time")
    return { dte: "0 DTE", reason: "Prime-time entry + normal IV — 0DTE captures maximum directional leverage.", riskLevel: "ok" };
  return { dte: "0-1 DTE", reason: "Standard conditions — 0DTE for momentum, 1 DTE for more room.", riskLevel: "ok" };
}

// ── Skew awareness ─────────────────────────────────────────────────────────
function getSkewWarning(symbol: string, signal: SignalType): string | null {
  if (signal === "STAY OUT") return null;
  if (signal === "PUT" && ["SPY", "QQQ"].includes(symbol))
    return "Index put skew: SPY/QQQ puts cost 3-5 extra vol points vs equivalent calls. Crash protection demand is baked into your premium cost.";
  if (signal === "CALL" && ["TSLA", "NVDA"].includes(symbol))
    return "High-beta call skew: retail lottery demand inflates upside call premium. Compare to same-delta put to see your actual skew cost before entry.";
  return null;
}

// ── IV-adjusted stop ───────────────────────────────────────────────────────
function computeIVStop(ivRank: number): { pct: number; note: string; color: string } {
  if (ivRank > 65) return { pct: 15, note: "High IV — options move violently. Tight stop limits dollar destruction per contract.", color: "text-rose-400" };
  if (ivRank > 40) return { pct: 20, note: "Moderate IV — standard stop is appropriate.", color: "text-amber-400" };
  return { pct: 25, note: "Low IV — cheap premium allows wider % stop at the same dollar risk.", color: "text-emerald-400" };
}

// ── Regime-conditioned win rates ───────────────────────────────────────────
// Audit finding: stated historical win rates (82%, 80%...) are regime-dependent.
// In CHOPPY or RANGE DAY conditions, breakout patterns degrade 20-40%.
// These are the REAL expected win rates you trade with — not the backtest headline.
const REGIME_WIN_RATE_MULT: Record<VolRegime, number> = {
  "TREND DAY":  1.00,  // Breakout/breakdown patterns at full historical strength
  "RANGE DAY":  0.82,  // False breakouts common — mean-reversion works, breakouts fail
  "CHOPPY":     0.60,  // 40% edge erosion — most signals are structural noise in chop
  "HIGH VOL":   0.72,  // IV overpricing erodes all debit buyer edge regardless of direction
};
function computeRegimeAdjustedWinRate(pattern: PatternType, regime: VolRegime): number {
  return Math.round(PATTERN_WIN_RATE[pattern] * REGIME_WIN_RATE_MULT[regime]);
}

// ── Break-even win rate — minimum WR to be net-profitable after all costs ──
// Audit finding: you need to WIN enough to overcome the round-trip spread cost.
// Formula: WR = netLoss / (netWin + netLoss)
// where netWin = targetPct − roundTripCost, netLoss = stopPct + roundTripCost
function computeBreakevenWR(targetPct: number, stopPct: number, roundTripCostPct: number): number {
  const netWin = Math.max(0.1, targetPct - roundTripCostPct);
  const netLoss = stopPct + roundTripCostPct;
  return Math.round((netLoss / (netWin + netLoss)) * 1000) / 10;
}

// ── Worst-case simultaneous stop-out (correlation tail risk) ──────────────
// Audit finding: SPY+QQQ+NVDA long = one macro bet in three instruments.
// If FOMC surprise / flash crash hits → all positions stop simultaneously.
function computeWorstCaseStress(tickers: TickerData[], riskPct: number, accountSize: number): number {
  return tickers
    .filter(tk => tk.signal !== "STAY OUT")
    .reduce((total, tk) => {
      const stop = computeIVStop(tk.ivRank);
      const prem = tk.greeks.premium * 100;
      const maxRisk = accountSize * (riskPct / 100);
      const contracts = Math.max(1, Math.floor(maxRisk / (prem * stop.pct / 100)));
      return total + contracts * prem * (stop.pct / 100);
    }, 0);
}

// ── Bid-ask warning ────────────────────────────────────────────────────────
function getBidAskWarning(bidAsk: number, premium: number): { pct: number; level: "ok" | "warn" | "danger" } {
  const pct = (bidAsk / premium) * 100;
  return { pct, level: pct > 10 ? "danger" : pct > 5 ? "warn" : "ok" };
}

// ── Spread recommendation ──────────────────────────────────────────────────
function getSpreadRec(tk: TickerData): SpreadRec | null {
  if (tk.signal === "STAY OUT") return null;
  if (tk.greeks.iv < 45) return null;
  const width = tk.greeks.iv > 65 ? 2 : 1;
  const debit = +(tk.greeks.premium * 0.52).toFixed(2);
  const maxP = +((width - debit)).toFixed(2);
  return {
    structure: tk.signal === "CALL" ? `Bull Call Spread (${width}-wide)` : `Bear Put Spread (${width}-wide)`,
    buy: `Buy ATM ${tk.signal} (${tk.greeks.delta > 0 ? "+" : ""}${tk.greeks.delta.toFixed(2)}Δ)`,
    sell: `Sell ${width}-strike OTM ${tk.signal}`,
    maxProfit: `$${(maxP * 100).toFixed(0)}/contract`,
    maxLoss: `$${(debit * 100).toFixed(0)}/contract`,
    reason: `IV Rank ${tk.ivRank} — naked premium is ${tk.greeks.iv > 65 ? "severely" : "moderately"} overpriced. Spread cuts vega exposure by ~60%.`,
  };
}

function getCorrelatedCount(tickers: TickerData[], signal: SignalType): number {
  return tickers.filter(t => t.signal === signal && t.signal !== "STAY OUT").length;
}

// ── Color helpers ──────────────────────────────────────────────────────────
function gradeColor(g: QualityGrade) {
  if (g === "A+" || g === "A") return "text-emerald-400 border-emerald-500/30 bg-emerald-500/10";
  if (g === "B") return "text-cyan-400 border-cyan-500/30 bg-cyan-500/10";
  if (g === "C") return "text-amber-400 border-amber-500/30 bg-amber-500/10";
  return "text-rose-400 border-rose-500/30 bg-rose-500/10";
}
function trendColor(t: TrendDir) {
  return t === "Bullish" ? "text-emerald-400 bg-emerald-500/10" : t === "Bearish" ? "text-rose-400 bg-rose-500/10" : "text-muted-foreground bg-secondary/40";
}
function divColor(d: DivType) { return d === "None" ? "text-muted-foreground" : d.includes("Bullish") ? "text-emerald-400" : "text-rose-400"; }
function signalColor(s: SignalType) {
  if (s === "CALL") return "text-emerald-500 bg-emerald-500/10 border-emerald-500/30";
  if (s === "PUT") return "text-rose-500 bg-rose-500/10 border-rose-500/30";
  return "text-amber-500 bg-amber-500/10 border-amber-500/30";
}
function patternColor(p: PatternType) {
  const bull = ["PDH Reclaim","PDL Bounce","ORB Long","VWAP Reclaim","PML Support","Gap Fill Long"];
  const bear = ["PDH Rejection","PDL Breakdown","ORB Short","VWAP Rejection","PMH Resistance","Gap Fill Short"];
  if (bull.includes(p)) return "text-emerald-400 border-emerald-500/20 bg-emerald-500/10";
  if (bear.includes(p)) return "text-rose-400 border-rose-500/20 bg-rose-500/10";
  return "text-amber-400 border-amber-500/20 bg-amber-500/10";
}
function levelColor(key: string) {
  if (key==="pdh"||key==="pdl") return "text-yellow-400";
  if (key==="pdc") return "text-slate-300";
  if (key==="pmh"||key==="pml") return "text-purple-400";
  if (key==="orh"||key==="orl") return "text-orange-400";
  if (key==="vwap") return "text-cyan-400";
  if (key==="poc") return "text-violet-400";
  if (key.startsWith("fib")) return "text-blue-400";
  if (key==="weeklyHigh"||key==="weeklyLow") return "text-indigo-400";
  return "text-muted-foreground";
}
function levelLabel(key: string) {
  const m: Record<string,string> = { pdh:"PDH",pdl:"PDL",pdc:"PDC",pmh:"PMH",pml:"PML",orh:"ORH",orl:"ORL",vwap:"VWAP",weeklyHigh:"Wk Hi",weeklyLow:"Wk Lo",poc:"POC",fib236:"0.236",fib382:"0.382",fib500:"0.500",fib618:"0.618",fib786:"0.786" };
  return m[key] || key;
}
function patternReason(p: PatternType): string {
  const m: Record<PatternType,string> = {
    "PDH Reclaim":"PDH broke and held on pullback. Trapped shorts covering + new longs entering. 82% hist. win rate.",
    "PDH Rejection":"Smart money sold into PDH resistance. Rejection candle = sellers in control. 78% win rate.",
    "PDL Bounce":"Buyers stepped in at proven demand zone. High-probability bounce to VWAP/PDC. 76% win rate.",
    "PDL Breakdown":"Major support failed. Trapped longs exiting accelerates move. Do NOT buy the dip. 80% win rate.",
    "ORB Long":"ORH break on volume = institutions buying. Trend day setup. 79% win rate.",
    "ORB Short":"ORL break = bears in control from open. Trend day short. 76% win rate.",
    "VWAP Reclaim":"Buyers re-established control at institutional fair value. VWAP flip = continuation. 72% win rate.",
    "VWAP Rejection":"Sellers defending fair value. VWAP rejection with bearish candle. 70% win rate.",
    "PMH Resistance":"Pre-market sellers positioned here. Rejection = puts. 74% win rate.",
    "PML Support":"Pre-market buyers defending overnight level. Bounce = calls. 72% win rate.",
    "Gap Fill Long":"Gap up with bullish continuation once gap is filled. 74% win rate.",
    "Gap Fill Short":"Gap down with bearish continuation. 71% win rate.",
    "Inside Day — No Edge":"Price inside prior range. NO edge. Wait for PDH or PDL break. 28% hist. success.",
  };
  return m[p] || "";
}

// ── Ticker data ────────────────────────────────────────────────────────────
const INITIAL_TICKERS: TickerData[] = [
  { symbol:"SPY",  price:512.45, changePct:0.45,  ivRank:24, signal:"CALL",     pattern:"VWAP Reclaim",        triggerLevel:"VWAP @ $511.20",
    levels:{pdh:515.20,pdl:508.30,pdc:511.80,pmh:513.10,pml:510.40,orh:513.50,orl:509.80,vwap:511.20,weeklyHigh:516.80,weeklyLow:505.40,poc:511.50,fib236:509.93,fib382:510.94,fib500:511.75,fib618:512.57,fib786:513.72},
    greeks:{delta:0.52,theta:-0.28,gamma:0.045,vega:0.18,iv:18,hv:14,expectedMove:4.20,maxPain:513.00,premium:2.10,bidAsk:0.05},
    gap:{pct:0.13,type:"up"}, trendAlignment:{daily:"Bullish",h4:"Bullish",h1:"Bullish"},
    analysis15:{score:84,vwapRelation:"above",emaAlignment:"bullish",structure:"Higher highs & higher lows",rsi15:58},
    analysis5:{score:78,rsi:61,bbState:"Mid-band neutral",macd:"Zero-line hold bullish",nearLevel:"Testing PMH @ $513.10",divergence:"None"},
    analysis1:{score:82,candlePattern:"Bullish engulfing on VWAP reclaim",volumeState:"Surge above 20-period avg",bosConfirmed:true,atr:1.24} },
  { symbol:"QQQ",  price:445.12, changePct:0.82,  ivRank:32, signal:"CALL",     pattern:"ORB Long",            triggerLevel:"ORH @ $444.60",
    levels:{pdh:447.30,pdl:441.50,pdc:444.20,pmh:446.10,pml:442.80,orh:444.60,orl:442.20,vwap:443.90,weeklyHigh:449.20,weeklyLow:438.10,poc:443.80,fib236:442.87,fib382:443.72,fib500:444.40,fib618:445.09,fib786:446.06},
    greeks:{delta:0.54,theta:-0.32,gamma:0.042,vega:0.22,iv:22,hv:18,expectedMove:4.50,maxPain:445.00,premium:2.40,bidAsk:0.07},
    gap:{pct:0.21,type:"up"}, trendAlignment:{daily:"Bullish",h4:"Bullish",h1:"Bullish"},
    analysis15:{score:92,vwapRelation:"above",emaAlignment:"bullish",structure:"Higher highs & higher lows",rsi15:65},
    analysis5:{score:88,rsi:67,bbState:"At upper band — extended",macd:"Bullish crossover",nearLevel:"Pushing toward PDH @ $447.30",divergence:"None"},
    analysis1:{score:90,candlePattern:"ORH breakout — clean close above on volume",volumeState:"Surge above 20-period avg",bosConfirmed:true,atr:1.08} },
  { symbol:"AAPL", price:172.50, changePct:-0.15, ivRank:45, signal:"STAY OUT", pattern:"Inside Day — No Edge",triggerLevel:"Between PDL $171.40 & PDC $173.80",
    levels:{pdh:175.20,pdl:171.40,pdc:173.80,pmh:174.10,pml:172.20,orh:174.30,orl:172.10,vwap:173.20,weeklyHigh:176.50,weeklyLow:169.80,poc:173.50,fib236:172.30,fib382:172.85,fib500:173.30,fib618:173.75,fib786:174.39},
    greeks:{delta:0.48,theta:-0.22,gamma:0.038,vega:0.16,iv:32,hv:24,expectedMove:2.10,maxPain:172.50,premium:1.45,bidAsk:0.12},
    gap:{pct:0.75,type:"down"}, trendAlignment:{daily:"Neutral",h4:"Bearish",h1:"Bearish"},
    analysis15:{score:42,vwapRelation:"below",emaAlignment:"mixed",structure:"Ranging — no trend",rsi15:46},
    analysis5:{score:38,rsi:48,bbState:"Mid-band neutral",macd:"Zero-line hold bearish",nearLevel:"Stuck below PDC & VWAP",divergence:"Bearish Regular"},
    analysis1:{score:35,candlePattern:"Doji — indecision, no trade",volumeState:"Below avg — weak confirmation",bosConfirmed:false,atr:0.88} },
  { symbol:"TSLA", price:175.22, changePct:-2.30, ivRank:85, signal:"PUT",      pattern:"PDL Breakdown",       triggerLevel:"PDL $176.40 broke — retested as resistance",
    levels:{pdh:180.40,pdl:176.40,pdc:179.50,pmh:178.30,pml:175.80,orh:177.20,orl:175.40,vwap:177.80,weeklyHigh:182.10,weeklyLow:172.30,poc:177.20,fib236:177.34,fib382:177.93,fib500:178.40,fib618:178.87,fib786:179.54},
    greeks:{delta:-0.55,theta:-0.45,gamma:0.065,vega:0.38,iv:72,hv:58,expectedMove:6.80,maxPain:180.00,premium:3.50,bidAsk:0.22},
    gap:{pct:2.38,type:"down"}, trendAlignment:{daily:"Bearish",h4:"Bearish",h1:"Bearish"},
    analysis15:{score:91,vwapRelation:"below",emaAlignment:"bearish",structure:"Lower highs & lower lows",rsi15:32},
    analysis5:{score:89,rsi:29,bbState:"At lower band — extended",macd:"Bearish crossover",nearLevel:"PDL $176.40 = new resistance",divergence:"Bearish Hidden"},
    analysis1:{score:94,candlePattern:"Bearish engulfing on PDL retest rejection",volumeState:"Surge above 20-period avg",bosConfirmed:true,atr:2.15} },
  { symbol:"NVDA", price:895.10, changePct:1.20,  ivRank:65, signal:"CALL",     pattern:"PDH Reclaim",         triggerLevel:"PDH $892.30 reclaimed with volume",
    levels:{pdh:892.30,pdl:878.50,pdc:888.70,pmh:893.50,pml:882.30,orh:891.20,orl:880.40,vwap:887.60,weeklyHigh:910.00,weeklyLow:872.40,poc:886.40,fib236:881.76,fib382:883.77,fib500:885.40,fib618:887.03,fib786:889.35},
    greeks:{delta:0.56,theta:-0.92,gamma:0.012,vega:0.65,iv:48,hv:36,expectedMove:18.50,maxPain:900.00,premium:8.20,bidAsk:0.28},
    gap:{pct:0.72,type:"up"}, trendAlignment:{daily:"Bullish",h4:"Bullish",h1:"Bullish"},
    analysis15:{score:95,vwapRelation:"above",emaAlignment:"bullish",structure:"Higher highs & higher lows",rsi15:71},
    analysis5:{score:92,rsi:69,bbState:"At upper band — momentum ride",macd:"Zero-line hold bullish",nearLevel:"Above PDH — new high territory",divergence:"None"},
    analysis1:{score:95,candlePattern:"PDH breakout candle — high volume thrust",volumeState:"Surge above 20-period avg",bosConfirmed:true,atr:4.80} },
  { symbol:"AMZN", price:178.44, changePct:0.10,  ivRank:22, signal:"STAY OUT", pattern:"Inside Day — No Edge",triggerLevel:"Below VWAP $178.80 & PDC $179.10",
    levels:{pdh:180.20,pdl:176.30,pdc:179.10,pmh:179.50,pml:177.80,orh:179.80,orl:177.20,vwap:178.80,weeklyHigh:181.50,weeklyLow:174.20,poc:178.60,fib236:177.22,fib382:177.79,fib500:178.25,fib618:178.71,fib786:179.36},
    greeks:{delta:0.49,theta:-0.26,gamma:0.041,vega:0.20,iv:18,hv:14,expectedMove:2.80,maxPain:179.00,premium:1.30,bidAsk:0.10},
    gap:{pct:0.37,type:"down"}, trendAlignment:{daily:"Neutral",h4:"Neutral",h1:"Bearish"},
    analysis15:{score:48,vwapRelation:"below",emaAlignment:"mixed",structure:"Ranging — no trend",rsi15:50},
    analysis5:{score:44,rsi:51,bbState:"Squeeze — direction unknown",macd:"Zero-line hold bearish",nearLevel:"Compressed between ORL/ORH",divergence:"None"},
    analysis1:{score:40,candlePattern:"Inside bar — awaiting breakout direction",volumeState:"Below avg — weak confirmation",bosConfirmed:false,atr:0.72} },
];

const INITIAL_LOGS: SignalLog[] = [
  { id:"1",ticker:"NVDA",type:"CALL",pattern:"PDH Reclaim",  time:"10:14 AM",score:91,result:"WON",  pl:"+34%" },
  { id:"2",ticker:"TSLA",type:"PUT", pattern:"PDL Breakdown",time:"09:58 AM",score:88,result:"WON",  pl:"+38%" },
  { id:"3",ticker:"QQQ", type:"CALL",pattern:"ORB Long",     time:"09:45 AM",score:85,result:"WON",  pl:"+28%" },
  { id:"4",ticker:"SPY", type:"CALL",pattern:"VWAP Reclaim", time:"09:32 AM",score:76,result:"LOST", pl:"-19%" },
  { id:"5",ticker:"NVDA",type:"CALL",pattern:"PMH Resistance",time:"09:18 AM",score:72,result:"WON",  pl:"+22%" },
];

export default function Dashboard() {
  const [tickers, setTickers] = useState<TickerData[]>(INITIAL_TICKERS);
  const [selected, setSelected] = useState<string>("SPY");
  const [logs] = useState<SignalLog[]>(INITIAL_LOGS);
  const [tick, setTick] = useState(0);
  const [now, setNow] = useState(new Date());
  const [accountSize, setAccountSize] = useState<number>(25000);
  const [riskPct, setRiskPct] = useState<number>(1);
  const [dailyLossLimit, setDailyLossLimit] = useState<number>(3);
  const [dailyLosses] = useState<number>(1.2);

  useEffect(() => {
    const iv = setInterval(() => {
      setTickers(prev => prev.map(tk => ({
        ...tk,
        price: +(tk.price + (Math.random() - 0.48) * 0.35).toFixed(2),
        changePct: +(tk.changePct + (Math.random() - 0.5) * 0.05).toFixed(2),
        levels: { ...tk.levels, vwap: +(tk.levels.vwap + (Math.random() - 0.5) * 0.06).toFixed(2) },
      })));
      setTick(n => n + 1);
      setNow(new Date());
    }, 3000);
    return () => clearInterval(iv);
  }, []);

  const t = tickers.find(x => x.symbol === selected) || tickers[0];
  const sessionPhase = getSessionPhase(now);
  const session = SESSION_META[sessionPhase];
  const timeStr = now.toLocaleTimeString("en-US", { hour:"2-digit", minute:"2-digit", second:"2-digit" });

  // ── All computed values ──────────────────────────────────────────────────
  const dynStrength = computeStrength(t, sessionPhase);
  const dynGrade = computeGrade(dynStrength);
  const regime = detectRegime(MARKET.vix, tickers);
  const regimeMeta = REGIME_META[regime];
  const hourlyTheta = getHourlyTheta(t.greeks.theta, sessionPhase);
  const spreadRec = getSpreadRec(t);
  const bidAskWarn = getBidAskWarning(t.greeks.bidAsk, t.greeks.premium);
  const bidAskCostPer = (t.greeks.bidAsk / 2) * 100;
  const alignScore = alignmentScore(t.trendAlignment, t.signal);
  const ivOverHV = t.greeks.iv - t.greeks.hv;
  const correlatedCalls = getCorrelatedCount(tickers, "CALL");
  const correlatedPuts = getCorrelatedCount(tickers, "PUT");
  const isDanger = sessionPhase === "opening-danger" || sessionPhase === "lunch-chop";
  const dailyBudgetPct = (dailyLosses / dailyLossLimit) * 100;
  const dailyLimitReached = dailyLosses >= dailyLossLimit;

  // ── Institutional risk computations ──────────────────────────────────────
  const portGreeks = computePortfolioGreeks(tickers);
  const dteRec = computeDTERec(t.ivRank, sessionPhase);
  const skewWarn = getSkewWarning(t.symbol, t.signal);
  const ivStop = computeIVStop(t.ivRank);
  const eventImpactsTicker = TODAY_EVENTS.some(e => e.ticker === t.symbol && e.severity === "HIGH");
  const hasFOMC = TODAY_EVENTS.some(e => e.type === "FOMC");
  const dollarGamma = +(t.greeks.gamma * 100).toFixed(3);

  // ── Audit-mandated: regime-adjusted edge analysis ─────────────────────
  const regimeWR = computeRegimeAdjustedWinRate(t.pattern, regime);
  const roundTripPct = (t.greeks.bidAsk / t.greeks.premium) * 200; // entry + exit spread
  const breakevenWR = computeBreakevenWR(35, ivStop.pct, roundTripPct);
  const edgeMargin = +(regimeWR - breakevenWR).toFixed(1); // positive = real edge exists

  // ── Audit-mandated: worst-case tail risk ──────────────────────────────
  const worstCaseStress = computeWorstCaseStress(tickers, riskPct, accountSize);

  // ── Audit-mandated: gamma convexity acceleration near expiry ──────────
  // Static gamma is a point-in-time estimate. Near 0DTE close, gamma roughly
  // doubles every 30 min. Using time-to-close as a convexity multiplier.
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const minsToClose = Math.max(0, 960 - nowMins); // 4:00 PM ET = 16:00 = 960 min
  const gammaAccelMult = minsToClose < 30 ? 4.0 : minsToClose < 60 ? 2.5 : minsToClose < 120 ? 1.5 : 1.0;
  const effectiveGamma = +(t.greeks.gamma * gammaAccelMult).toFixed(3);

  // ── Position sizing ──────────────────────────────────────────────────────
  const maxRiskDollars = accountSize * (riskPct / 100);
  const premPerContract = t.greeks.premium * 100;
  const riskPerContract = premPerContract * (ivStop.pct / 100);
  const maxContracts = Math.max(1, Math.floor(maxRiskDollars / riskPerContract));
  const totalPosition = maxContracts * premPerContract;

  // ── Level arrays ──────────────────────────────────────────────────────────
  const mainLevels = (Object.entries(t.levels) as [string,number][]).filter(([k]) => !k.startsWith("fib")).sort((a,b) => b[1]-a[1]);
  const fibLevels = (Object.entries(t.levels) as [string,number][]).filter(([k]) => k.startsWith("fib")).sort((a,b) => b[1]-a[1]);

  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* ── Top Bar ─────────────────────────────────────────────────────── */}
      <div className="h-10 border-b border-border bg-card flex items-center px-3 gap-3 shrink-0 overflow-x-auto text-xs">
        <div className="flex items-center gap-1 shrink-0">
          <Gauge className="h-3 w-3 text-muted-foreground" />
          <span className="text-muted-foreground">VIX</span>
          <span className={`font-bold font-mono ${MARKET.vix<15?"text-emerald-400":MARKET.vix<20?"text-cyan-400":MARKET.vix<25?"text-amber-400":"text-rose-500"}`}>{MARKET.vix}</span>
          <span className="text-muted-foreground/50 text-[9px]">{MARKET.vix<15?"low":MARKET.vix<20?"normal":MARKET.vix<25?"elevated":"HIGH FEAR"}</span>
        </div>
        <div className="w-px h-4 bg-border shrink-0" />
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-muted-foreground">P/C</span>
          <span className={`font-bold font-mono ${MARKET.pcr<0.7?"text-rose-400":MARKET.pcr>1.1?"text-emerald-400":"text-cyan-400"}`}>{MARKET.pcr}</span>
          <span className="text-muted-foreground/50 text-[9px]">{MARKET.pcr<0.7?"greed":MARKET.pcr>1.1?"fear":"neutral"}</span>
        </div>
        <div className="w-px h-4 bg-border shrink-0" />
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-muted-foreground">$TICK</span>
          <span className={`font-bold font-mono ${MARKET.tick>600?"text-emerald-400":MARKET.tick<-600?"text-rose-400":"text-cyan-400"}`}>{MARKET.tick>0?"+":""}{MARKET.tick}</span>
        </div>
        <div className="w-px h-4 bg-border shrink-0" />
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-muted-foreground">Regime</span>
          <span className={`font-bold ${regimeMeta.color}`}>{regime}</span>
        </div>
        <div className="w-px h-4 bg-border shrink-0" />
        {/* Event risk indicator */}
        {TODAY_EVENTS.length > 0 && (
          <>
            <div className="flex items-center gap-1 shrink-0 animate-pulse">
              <CalendarDays className="h-3 w-3 text-rose-400" />
              <span className="text-rose-400 font-bold text-[10px]">{TODAY_EVENTS.length} EVENT{TODAY_EVENTS.length > 1 ? "S" : ""}</span>
              <span className="text-rose-400/60 text-[9px]">{TODAY_EVENTS.map(e => e.type).join(" + ")}</span>
            </div>
            <div className="w-px h-4 bg-border shrink-0" />
          </>
        )}
        <div className="flex items-center gap-1 shrink-0">
          <Clock className="h-3 w-3 text-muted-foreground" />
          <span className={`font-bold ${session.color}`}>{session.label}</span>
        </div>
        <div className="w-px h-4 bg-border shrink-0" />
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-muted-foreground">W/L</span>
          <span className="font-bold text-emerald-400">4/1</span>
          <span className="text-muted-foreground/50 text-[9px]">80% today</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-muted-foreground">P&L</span>
          <span className="font-bold text-emerald-400">+${(1840 + tick * 8).toLocaleString()}</span>
        </div>
        {dailyLimitReached && (
          <div className="flex items-center gap-1 text-rose-500 font-bold animate-pulse shrink-0">
            <AlertCircle className="h-3 w-3" />DAILY LIMIT HIT
          </div>
        )}
        <div className="ml-auto flex items-center gap-1 shrink-0">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-mono text-muted-foreground">{timeStr}</span>
        </div>
      </div>

      {/* ── Warning banners ──────────────────────────────────────────────── */}
      {isDanger && (
        <div className="bg-rose-500/10 border-b border-rose-500/30 px-4 py-1 flex items-center gap-2 text-xs text-rose-400 shrink-0">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <strong>{session.label}:</strong> {session.advice}
        </div>
      )}
      {regime === "HIGH VOL" && (
        <div className="bg-rose-500/10 border-b border-rose-500/30 px-4 py-1 flex items-center gap-2 text-xs text-rose-400 shrink-0">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <strong>HIGH VOL REGIME:</strong> Use debit spreads only. Naked options carry extreme Gamma risk.
        </div>
      )}
      {/* Event calendar banners — highest priority warnings */}
      {TODAY_EVENTS.map((event, i) => (
        <div key={i} className={`border-b px-4 py-1.5 flex items-start gap-2 text-xs shrink-0 ${event.severity==="HIGH"?"bg-rose-500/10 border-rose-500/30 text-rose-400":"bg-amber-500/10 border-amber-500/30 text-amber-400"}`}>
          <CalendarDays className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold uppercase">{event.type}{event.ticker ? ` — ${event.ticker}` : ""} @ {event.time}:</span>
            {" "}<span className="font-semibold">{event.ivImpact}.</span>
            {" "}<span className="opacity-90">{event.action}</span>
          </div>
        </div>
      ))}

      <div className="flex-1 flex flex-col xl:flex-row overflow-hidden">

        {/* ── Watchlist ────────────────────────────────────────────────── */}
        <div className="w-full xl:w-60 border-r border-border bg-background flex flex-col shrink-0">
          <div className="px-3 py-2 border-b border-border flex items-center justify-between">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Watchlist</span>
            {correlatedCalls >= 3 && <span className="text-[9px] text-amber-400 font-bold">CORRELATION RISK</span>}
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {tickers.map(tk => {
              const s = computeStrength(tk, sessionPhase);
              const g = computeGrade(s);
              const hasEvent = TODAY_EVENTS.some(e => e.ticker === tk.symbol && e.severity === "HIGH");
              return (
                <button key={tk.symbol} onClick={() => setSelected(tk.symbol)} data-testid={`watchlist-${tk.symbol}`}
                  className={`w-full text-left p-2.5 rounded border transition-all ${selected===tk.symbol?"bg-secondary border-primary/50":"bg-card border-border hover:border-primary/30"}`}>
                  <div className="flex justify-between items-center mb-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold">{tk.symbol}</span>
                      {hasEvent && <span className="text-[8px] text-rose-400 font-bold">EVENT</span>}
                      <Badge variant="outline" className={`text-[9px] px-1 py-0 ${gradeColor(g)}`}>{g}</Badge>
                    </div>
                    <Badge variant="outline" className={`text-[9px] px-1 py-0 font-bold ${signalColor(tk.signal)}`}>{tk.signal}</Badge>
                  </div>
                  <div className="flex justify-between items-end">
                    <div>
                      <div className="font-mono text-sm">${tk.price.toFixed(2)}</div>
                      <div className={`text-[10px] flex items-center gap-0.5 ${tk.changePct>=0?"text-emerald-400":"text-rose-400"}`}>
                        {tk.changePct>=0?<ArrowUpRight className="h-2.5 w-2.5"/>:<ArrowDownRight className="h-2.5 w-2.5"/>}
                        {Math.abs(tk.changePct).toFixed(2)}%
                      </div>
                    </div>
                    <div className="text-right space-y-0.5">
                      <div className={`text-[9px] ${tk.gap.type==="up"?"text-emerald-400":tk.gap.type==="down"?"text-rose-400":"text-muted-foreground"}`}>
                        Gap {tk.gap.type==="up"?"+":tk.gap.type==="down"?"-":""}{tk.gap.pct.toFixed(2)}%
                      </div>
                      <div className="text-[9px] font-mono text-muted-foreground">Score {s}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className={`p-3 border-t border-border bg-secondary/20 text-[9px] leading-relaxed ${regimeMeta.color}`}>
            <div className="font-bold uppercase mb-1">{regime}:</div>
            <div className="text-muted-foreground">{regimeMeta.best}</div>
          </div>
        </div>

        {/* ── Center ───────────────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col overflow-y-auto bg-background p-3 space-y-3">

          {/* Ticker header */}
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold tracking-tighter">{t.symbol}</h1>
                <Badge variant="outline" className={`text-xs font-bold ${gradeColor(dynGrade)}`}>Grade {dynGrade}</Badge>
                {eventImpactsTicker && (
                  <Badge variant="outline" className="text-[10px] text-rose-400 border-rose-500/30 bg-rose-500/10 font-bold animate-pulse">
                    EVENT RISK — CHECK CALENDAR
                  </Badge>
                )}
                <Badge variant="outline" className={`text-[10px] ${t.gap.type==="up"?"text-emerald-400 border-emerald-500/20 bg-emerald-500/10":t.gap.type==="down"?"text-rose-400 border-rose-500/20 bg-rose-500/10":"text-muted-foreground border-border"}`}>
                  Gap {t.gap.type==="up"?"+":t.gap.type==="down"?"-":""}{t.gap.pct.toFixed(2)}%{t.gap.pct>1?" — likely to fill":""}
                </Badge>
              </div>
              <div className={`text-[11px] font-mono mt-0.5 ${patternColor(t.pattern)}`}>{t.triggerLevel}</div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-mono font-bold">${t.price.toFixed(2)}</div>
              <div className={`text-sm flex items-center justify-end gap-1 ${t.changePct>=0?"text-emerald-400":"text-rose-400"}`}>
                {t.changePct>=0?<ArrowUpRight className="h-4 w-4"/>:<ArrowDownRight className="h-4 w-4"/>}
                {Math.abs(t.changePct).toFixed(2)}%
              </div>
            </div>
          </div>

          {/* ── Signal Card ──────────────────────────────────────────── */}
          <Card className={`border-2 relative overflow-hidden ${t.signal==="CALL"?"border-emerald-500/40":t.signal==="PUT"?"border-rose-500/40":"border-amber-500/30"}`}>
            <div className={`absolute top-0 right-0 w-40 h-40 blur-3xl opacity-10 rounded-full ${t.signal==="CALL"?"bg-emerald-500":t.signal==="PUT"?"bg-rose-500":"bg-amber-500"}`}/>
            <CardContent className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">

                {/* Col 1: Signal + Confluence */}
                <div className="space-y-2">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-widest">Active Signal</div>
                  <div className={`text-4xl font-black tracking-tight ${t.signal==="CALL"?"text-emerald-500":t.signal==="PUT"?"text-rose-500":"text-amber-500"}`}>{t.signal}</div>
                  <Badge variant="outline" className={`text-xs font-bold ${patternColor(t.pattern)}`}>{t.pattern}</Badge>
                  <div className="text-[9px] text-muted-foreground font-mono">Pattern edge: ~{PATTERN_WIN_RATE[t.pattern]}% historical win rate</div>
                  <div className="text-[10px] text-muted-foreground leading-relaxed">{patternReason(t.pattern)}</div>
                  <div>
                    <div className="flex justify-between text-[10px] mb-1">
                      <span className="text-muted-foreground">Confluence Score</span>
                      <span className="font-mono font-bold">{dynStrength}/100</span>
                    </div>
                    <Progress value={dynStrength} className={`h-1 ${t.signal==="CALL"?"[&>div]:bg-emerald-500":t.signal==="PUT"?"[&>div]:bg-rose-500":"[&>div]:bg-amber-500"}`}/>
                    <div className="text-[9px] text-muted-foreground mt-1">
                      Base {PATTERN_WIN_RATE[t.pattern]}% × Align {alignScore}/3 × Session × IV × Liquidity{(eventImpactsTicker||hasFOMC)?" × Event":""}
                    </div>
                  </div>
                  {eventImpactsTicker && (
                    <div className="bg-rose-500/10 border border-rose-500/30 rounded p-2 text-[9px] text-rose-400">
                      <strong>SIGNAL OVERRIDDEN BY EVENT RISK.</strong> IV crush risk outweighs directional edge today.
                    </div>
                  )}

                  {/* ── Edge Reality Check (audit-mandated) ──────────────── */}
                  {t.signal !== "STAY OUT" && (
                    <div className={`rounded p-2 border text-[10px] space-y-1 ${edgeMargin < 0 ? "bg-rose-500/10 border-rose-500/30" : edgeMargin < 5 ? "bg-amber-500/10 border-amber-500/30" : "bg-secondary/30 border-border"}`}>
                      <div className="text-[9px] text-muted-foreground uppercase font-bold tracking-wide">Edge Reality Check</div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Win rate ({regime})</span>
                        <span className={`font-mono font-bold ${regimeWR >= 70 ? "text-emerald-400" : regimeWR >= 60 ? "text-amber-400" : "text-rose-400"}`}>{regimeWR}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Historical (all regimes)</span>
                        <span className="font-mono text-muted-foreground/50">{PATTERN_WIN_RATE[t.pattern]}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Break-even (after {roundTripPct.toFixed(1)}% cost)</span>
                        <span className="font-mono text-muted-foreground">{breakevenWR}%</span>
                      </div>
                      <div className="flex justify-between border-t border-border/50 pt-1">
                        <span className="font-bold text-muted-foreground">Your net edge</span>
                        <span className={`font-mono font-bold ${edgeMargin > 5 ? "text-emerald-400" : edgeMargin > 0 ? "text-amber-400" : "text-rose-500"}`}>{edgeMargin > 0 ? "+" : ""}{edgeMargin}%</span>
                      </div>
                      {edgeMargin <= 0 && (
                        <div className="text-[9px] text-rose-400 font-bold">No edge in {regime} after costs. Skip or wait.</div>
                      )}
                      {edgeMargin > 0 && edgeMargin < 5 && (
                        <div className="text-[9px] text-amber-400">Thin edge — one bad fill eliminates profitability. Limit orders only.</div>
                      )}
                    </div>
                  )}

                  {/* ── False precision disclaimer (audit-mandated) ──────── */}
                  <div className="text-[9px] text-muted-foreground/50 leading-relaxed pt-0.5 border-t border-border/40">
                    Score {dynStrength}/100 is a ranking heuristic, not a calibrated win probability. A score of 91 ≠ 91% chance of success.
                  </div>
                </div>

                {/* Col 2: Greeks */}
                <div className="space-y-2">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-widest">Greeks — ATM 0DTE</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="bg-secondary/30 rounded p-1.5 border border-border">
                      <div className="text-[9px] text-muted-foreground">Delta</div>
                      <div className={`font-mono font-bold text-sm ${Math.abs(t.greeks.delta)>0.5?"text-emerald-400":"text-amber-400"}`}>{t.greeks.delta>0?"+":""}{t.greeks.delta.toFixed(2)}</div>
                      <div className="text-[9px] text-muted-foreground">{Math.round(Math.abs(t.greeks.delta)*100)}% prob ITM*</div>
                    </div>
                    <div className="bg-secondary/30 rounded p-1.5 border border-border">
                      <div className="text-[9px] text-muted-foreground">Theta/day</div>
                      <div className="font-mono font-bold text-sm text-rose-400">{t.greeks.theta.toFixed(2)}</div>
                      <div className="text-[9px] text-rose-400/70">~${Math.abs(hourlyTheta*100).toFixed(0)}/hr now</div>
                    </div>
                    <div className={`rounded p-1.5 border ${t.greeks.gamma>0.05?"bg-amber-500/10 border-amber-500/30":"bg-secondary/30 border-border"}`}>
                      <div className="text-[9px] text-muted-foreground">Gamma</div>
                      <div className={`font-mono font-bold text-sm ${t.greeks.gamma>0.05?"text-amber-400":"text-cyan-400"}`}>{t.greeks.gamma.toFixed(3)}</div>
                      <div className="text-[9px] text-muted-foreground">$Γ {dollarGamma}/contract</div>
                    </div>
                    <div className="bg-secondary/30 rounded p-1.5 border border-border">
                      <div className="text-[9px] text-muted-foreground">Vega</div>
                      <div className="font-mono font-bold text-sm text-purple-400">{t.greeks.vega.toFixed(2)}</div>
                      <div className="text-[9px] text-muted-foreground">IV {t.greeks.iv}% vs HV {t.greeks.hv}%</div>
                    </div>
                  </div>
                  <div className={`rounded p-2 border text-[10px] space-y-1 ${ivOverHV>15?"bg-amber-500/10 border-amber-500/30":"bg-secondary/30 border-border"}`}>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">IV over HV</span>
                      <span className={`font-mono font-bold ${ivOverHV>15?"text-amber-400":"text-emerald-400"}`}>+{ivOverHV}pts</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Expected Move</span>
                      <span className="font-mono text-cyan-400">±${t.greeks.expectedMove.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Max Pain</span>
                      <span className="font-mono text-amber-400">${t.greeks.maxPain.toFixed(2)}</span>
                    </div>
                    <div className="text-[9px] text-muted-foreground/60">*Delta ITM prob breaks down on 0DTE Gamma spikes</div>
                  </div>

                  {/* ── Gamma convexity acceleration (audit-mandated) ──────── */}
                  {(sessionPhase === "power-hour" || sessionPhase === "afternoon") && t.signal !== "STAY OUT" && (
                    <div className="bg-rose-500/10 border border-rose-500/30 rounded p-2 text-[9px] text-rose-400 space-y-1">
                      <div className="font-bold uppercase tracking-wide">Gamma Convexity Spike</div>
                      <div className="text-rose-400/80">
                        {minsToClose > 0 ? `${minsToClose}min to close` : "At close"} — effective gamma is now{" "}
                        <span className="font-mono font-bold text-rose-400">{effectiveGamma}</span>{" "}
                        (×{gammaAccelMult} above static). Point-in-time gamma understates real exposure here.
                      </div>
                      <div className="text-rose-400/70">
                        A ${(t.greeks.expectedMove * 0.3).toFixed(2)} adverse move = $
                        {(effectiveGamma * 100 * t.greeks.expectedMove * 0.3).toFixed(0)} delta shift/contract.
                        This is the 0DTE gamma bomb.
                      </div>
                    </div>
                  )}
                </div>

                {/* Col 3: Options structure + DTE + skew */}
                <div className="space-y-2">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-widest">Structure & Costs</div>
                  {spreadRec ? (
                    <div className="bg-amber-500/10 border border-amber-500/30 rounded p-2 space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                        <span className="text-amber-400 font-bold text-xs">Use Spread — IVR {t.ivRank}</span>
                      </div>
                      <div className="text-[9px] text-muted-foreground">{spreadRec.reason}</div>
                      <div className="bg-secondary/40 rounded p-1.5 text-[10px] border border-border space-y-1">
                        <div className="font-bold text-amber-400">{spreadRec.structure}</div>
                        <div className="text-muted-foreground">{spreadRec.buy}</div>
                        <div className="text-muted-foreground">{spreadRec.sell}</div>
                        <div className="flex justify-between">
                          <span className="text-emerald-400">Max Profit: {spreadRec.maxProfit}</span>
                          <span className="text-rose-400">Max Loss: {spreadRec.maxLoss}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-emerald-500/10 border border-emerald-500/30 rounded p-2 space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        <span className="text-emerald-400 font-bold text-xs">Naked Debit OK — IVR {t.ivRank}</span>
                      </div>
                      <div className="bg-secondary/40 rounded p-1.5 text-[10px] border border-border space-y-1">
                        <div>Buy ATM {t.signal !== "STAY OUT" ? t.signal : "—"} @ ${t.greeks.premium.toFixed(2)}/shr</div>
                        <div className="flex justify-between">
                          <span className="text-emerald-400">Target: +35-50%</span>
                          <span className={`font-bold ${ivStop.color}`}>Stop: -{ivStop.pct}%</span>
                        </div>
                      </div>
                    </div>
                  )}
                  {/* DTE recommendation */}
                  <div className={`rounded p-2 border text-[10px] space-y-1 ${dteRec.riskLevel==="danger"?"bg-rose-500/10 border-rose-500/30":dteRec.riskLevel==="warn"?"bg-amber-500/10 border-amber-500/30":"bg-secondary/30 border-border"}`}>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground font-bold uppercase text-[9px]">Optimal DTE</span>
                      <span className={`font-mono font-bold ${dteRec.riskLevel==="danger"?"text-rose-400":dteRec.riskLevel==="warn"?"text-amber-400":"text-emerald-400"}`}>{dteRec.dte}</span>
                    </div>
                    <div className="text-[9px] text-muted-foreground">{dteRec.reason}</div>
                  </div>
                  {/* Bid-ask cost */}
                  <div className={`rounded p-2 border text-[10px] space-y-1 ${bidAskWarn.level==="danger"?"bg-rose-500/10 border-rose-500/30":bidAskWarn.level==="warn"?"bg-amber-500/10 border-amber-500/30":"bg-secondary/30 border-border"}`}>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Bid-Ask (round-trip)</span>
                      <span className={`font-mono font-bold ${bidAskWarn.level==="ok"?"text-emerald-400":bidAskWarn.level==="warn"?"text-amber-400":"text-rose-400"}`}>${(t.greeks.bidAsk*2).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Cost per contract</span>
                      <span className={`font-mono ${bidAskWarn.level==="ok"?"text-emerald-400":"text-amber-400"}`}>${(t.greeks.bidAsk*100).toFixed(0)} ({(bidAskWarn.pct*2).toFixed(1)}%)</span>
                    </div>
                    {bidAskWarn.level !== "ok" && <div className={`text-[9px] ${bidAskWarn.level==="danger"?"text-rose-400":"text-amber-400"}`}>Limit orders only — never market orders on options.</div>}
                  </div>
                  {/* Skew warning */}
                  {skewWarn && (
                    <div className="bg-purple-500/10 border border-purple-500/30 rounded p-2 text-[9px] text-purple-300">
                      <span className="font-bold text-purple-400">Skew Cost: </span>{skewWarn}
                    </div>
                  )}
                </div>

                {/* Col 4: Entry checklist + IV-adjusted stop */}
                <div className="space-y-2">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-widest">Entry Checklist</div>
                  <div className="space-y-1.5">
                    {[
                      "Wait for 1-min candle to CLOSE above/below trigger",
                      "LIMIT order at mid-price (bid + ask) ÷ 2",
                      "Never use market orders — you pay bid-ask instantly",
                      "Cancel if unfilled within 30 seconds",
                      "Invalid if price moves >0.5% past trigger before fill",
                    ].map((step, i) => (
                      <div key={i} className="flex gap-2 items-start text-[10px]">
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 text-[8px] font-bold mt-0.5 ${i===0?"bg-primary/20 text-primary border border-primary/30":"bg-secondary/50 text-muted-foreground border border-border"}`}>{i+1}</div>
                        <span className={i===0?"text-foreground font-medium":"text-muted-foreground"}>{step}</span>
                      </div>
                    ))}
                  </div>
                  {t.signal !== "STAY OUT" && (
                    <div className={`rounded p-2 border text-[10px] space-y-1 ${ivStop.pct<=15?"bg-rose-500/10 border-rose-500/30":ivStop.pct<=20?"bg-amber-500/10 border-amber-500/30":"bg-secondary/30 border-border"}`}>
                      <div className="text-[9px] text-muted-foreground uppercase font-bold">IV-Adjusted Stop (IVR {t.ivRank})</div>
                      <div>Hard stop: <span className={`font-mono font-bold ${ivStop.color}`}>-{ivStop.pct}%</span> of premium</div>
                      <div className="text-[9px] text-muted-foreground">{ivStop.note}</div>
                      <div>Scale 50%: <span className="text-emerald-400 font-mono">+30%</span> → trail rest to BE</div>
                      <div className="text-muted-foreground text-[9px]">ATR ${t.analysis1.atr.toFixed(2)} → ${(t.analysis1.atr*1.5).toFixed(2)} from entry candle</div>
                    </div>
                  )}
                  {sessionPhase === "power-hour" && (
                    <div className="bg-rose-500/10 border border-rose-500/30 rounded p-2 text-[10px] text-rose-400">
                      <AlertTriangle className="h-3 w-3 inline mr-1" />
                      Power Hour: Theta ~${Math.abs(hourlyTheta*100).toFixed(0)}/hr/contract. Close or convert to spread.
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ── Analysis Grid ────────────────────────────────────────── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Key Levels */}
            <Card className="bg-card">
              <CardHeader className="pb-1 pt-3 px-3">
                <CardTitle className="text-xs flex items-center gap-1.5"><Layers className="h-3.5 w-3.5 text-primary"/>Key Levels</CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-3 space-y-0.5">
                {mainLevels.map(([key, val]) => {
                  const dist = (t.price - val) / val * 100;
                  const isNear = Math.abs(dist) < 0.4;
                  return (
                    <div key={key} className={`flex items-center justify-between text-[10px] px-1 py-0.5 rounded ${isNear?"bg-primary/10 border border-primary/20":""}`}>
                      <span className={`font-bold w-10 shrink-0 ${levelColor(key)}`}>{levelLabel(key)}</span>
                      <span className="font-mono">${val.toFixed(2)}</span>
                      <span className={`w-12 text-right font-mono ${dist>0?"text-emerald-400":"text-rose-400"}`}>{dist>0?"+":""}{dist.toFixed(2)}%</span>
                    </div>
                  );
                })}
                <div className="border-t border-border pt-1 mt-1">
                  <div className="text-[9px] text-blue-400 font-bold uppercase mb-1">Fibonacci</div>
                  {fibLevels.map(([key, val]) => {
                    const dist = (t.price - val) / val * 100;
                    const isNear = Math.abs(dist) < 0.3;
                    return (
                      <div key={key} className={`flex items-center justify-between text-[10px] px-1 py-0.5 rounded ${isNear?"bg-blue-500/10 border border-blue-500/20":""}`}>
                        <span className="text-blue-400 font-bold w-10 shrink-0">{levelLabel(key)}</span>
                        <span className="font-mono">${val.toFixed(2)}</span>
                        <span className={`w-12 text-right font-mono ${dist>0?"text-emerald-400":"text-rose-400"}`}>{dist>0?"+":""}{dist.toFixed(2)}%</span>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* 15-MIN */}
            <Card className="bg-card">
              <CardHeader className="pb-1 pt-3 px-3">
                <CardTitle className="text-xs flex items-center gap-1.5"><Activity className="h-3.5 w-3.5 text-primary"/>15-MIN Bias</CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-3 space-y-2">
                <div>
                  <div className="flex justify-between text-[10px] mb-1"><span className="text-muted-foreground">Score</span><span className="font-mono">{t.analysis15.score}/100</span></div>
                  <Progress value={t.analysis15.score} className="h-1"/>
                </div>
                <ul className="space-y-1.5 text-[10px]">
                  <li className="flex gap-1.5 items-start">
                    {t.analysis15.vwapRelation==="above"?<TrendingUp className="h-3 w-3 text-emerald-500 shrink-0 mt-0.5"/>:<TrendingDown className="h-3 w-3 text-rose-500 shrink-0 mt-0.5"/>}
                    <span>{t.analysis15.vwapRelation==="above"?"Above":"Below"} VWAP ${t.levels.vwap.toFixed(2)}</span>
                  </li>
                  <li className="flex gap-1.5 items-start">
                    <div className="flex gap-0.5 mt-1 shrink-0">{[0,1,2].map(i=><div key={i} className={`w-1.5 h-1.5 rounded-full ${t.analysis15.emaAlignment==="bullish"?"bg-emerald-500":t.analysis15.emaAlignment==="bearish"?"bg-rose-500":i<2?"bg-emerald-500":"bg-rose-500"}`}/>)}</div>
                    <span>EMA 9/21/50 — {t.analysis15.emaAlignment} <span className="text-muted-foreground/60">[CONFIRMING]</span></span>
                  </li>
                  <li className="flex gap-1.5 items-start">
                    <BarChart2 className={`h-3 w-3 shrink-0 mt-0.5 ${t.analysis15.structure.includes("Higher")?"text-emerald-500":t.analysis15.structure.includes("Lower")?"text-rose-500":"text-amber-400"}`}/>
                    <span>{t.analysis15.structure} <span className="text-cyan-400/70">[LEADING]</span></span>
                  </li>
                  <li className="flex gap-1.5 items-start">
                    <Target className={`h-3 w-3 shrink-0 mt-0.5 ${t.analysis15.rsi15>65||t.analysis15.rsi15<35?"text-amber-400":"text-emerald-400"}`}/>
                    <span>RSI: <strong className="font-mono">{t.analysis15.rsi15}</strong> — {t.analysis15.rsi15>70?"OB caution":t.analysis15.rsi15<30?"OS bounce setup":"healthy"} <span className="text-muted-foreground/60">[LAG]</span></span>
                  </li>
                </ul>
                <div className="border-t border-border pt-2">
                  <div className="text-[9px] text-primary uppercase font-bold mb-1.5">Trend Alignment ({alignScore}/3)</div>
                  <div className="space-y-1">
                    {(["daily","h4","h1"] as const).map(tf=>(
                      <div key={tf} className="flex items-center justify-between">
                        <span className="text-[10px] text-muted-foreground">{tf==="daily"?"Daily":tf==="h4"?"4-Hour":"1-Hour"}</span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${trendColor(t.trendAlignment[tf])}`}>{t.trendAlignment[tf]}</span>
                      </div>
                    ))}
                  </div>
                  {alignScore===3&&<div className="text-[9px] text-emerald-400 mt-1 font-bold">Full alignment — max conviction</div>}
                  {alignScore===0&&t.signal!=="STAY OUT"&&<div className="text-[9px] text-rose-400 mt-1 font-bold">Zero alignment — counter-trend risk</div>}
                </div>
              </CardContent>
            </Card>

            {/* 5-MIN */}
            <Card className="bg-card">
              <CardHeader className="pb-1 pt-3 px-3">
                <CardTitle className="text-xs flex items-center gap-1.5"><Crosshair className="h-3.5 w-3.5 text-primary"/>5-MIN Setup</CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-3 space-y-2">
                <div>
                  <div className="flex justify-between text-[10px] mb-1"><span className="text-muted-foreground">Score</span><span className="font-mono">{t.analysis5.score}/100</span></div>
                  <Progress value={t.analysis5.score} className="h-1"/>
                </div>
                <ul className="space-y-1.5 text-[10px]">
                  <li className="flex gap-1.5 items-start">
                    <AlertTriangle className={`h-3 w-3 shrink-0 mt-0.5 ${t.analysis5.rsi>65||t.analysis5.rsi<35?"text-amber-400":"text-emerald-400"}`}/>
                    <span>RSI: <strong className="font-mono">{t.analysis5.rsi}</strong> {t.analysis5.rsi>70?"OB":t.analysis5.rsi<30?"OS":"OK"} <span className="text-muted-foreground/60">[LAG]</span></span>
                  </li>
                  <li className="flex gap-1.5 items-start"><Minus className="h-3 w-3 text-muted-foreground shrink-0 mt-0.5"/><span>{t.analysis5.bbState}</span></li>
                  <li className="flex gap-1.5 items-start">
                    {t.analysis5.macd.includes("Bullish")?<TrendingUp className="h-3 w-3 text-emerald-500 shrink-0 mt-0.5"/>:<TrendingDown className="h-3 w-3 text-rose-500 shrink-0 mt-0.5"/>}
                    <span>{t.analysis5.macd} <span className="text-muted-foreground/60">[LAG]</span></span>
                  </li>
                  <li className="flex gap-1.5 items-start"><Layers className="h-3 w-3 text-cyan-400 shrink-0 mt-0.5"/><span className="text-cyan-300/80">{t.analysis5.nearLevel} <span className="text-cyan-400/60">[LEADING]</span></span></li>
                </ul>
                <div className="border-t border-border pt-2">
                  <div className="text-[9px] text-primary uppercase font-bold mb-1">Divergence</div>
                  <div className={`text-[10px] font-bold ${divColor(t.analysis5.divergence)}`}>
                    {t.analysis5.divergence==="None"?"None detected":t.analysis5.divergence}
                  </div>
                  {t.analysis5.divergence!=="None"&&(
                    <div className="text-[9px] text-muted-foreground mt-0.5">
                      {t.analysis5.divergence.includes("Hidden")?"Hidden = trend continuation — high probability":"Regular = reversal — confirm with volume"}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* 1-MIN */}
            <Card className="bg-card">
              <CardHeader className="pb-1 pt-3 px-3">
                <CardTitle className="text-xs flex items-center gap-1.5"><Zap className="h-3.5 w-3.5 text-primary"/>1-MIN Trigger</CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-3 space-y-2">
                <div>
                  <div className="flex justify-between text-[10px] mb-1"><span className="text-muted-foreground">Score</span><span className="font-mono">{t.analysis1.score}/100</span></div>
                  <Progress value={t.analysis1.score} className="h-1"/>
                </div>
                <ul className="space-y-1.5 text-[10px]">
                  <li className="flex gap-1.5 items-start">
                    {t.signal!=="PUT"?<TrendingUp className="h-3 w-3 text-emerald-500 shrink-0 mt-0.5"/>:<TrendingDown className="h-3 w-3 text-rose-500 shrink-0 mt-0.5"/>}
                    <span>{t.analysis1.candlePattern} <span className="text-cyan-400/60">[LEADING]</span></span>
                  </li>
                  <li className="flex gap-1.5 items-start">
                    <Activity className={`h-3 w-3 shrink-0 mt-0.5 ${t.analysis1.volumeState.includes("Surge")?"text-emerald-400":"text-amber-400"}`}/>
                    <span>{t.analysis1.volumeState} <span className="text-cyan-400/60">[LEADING]</span></span>
                  </li>
                  <li className="flex gap-1.5 items-start">
                    {t.analysis1.bosConfirmed?<CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0 mt-0.5"/>:<XCircle className="h-3 w-3 text-amber-400 shrink-0 mt-0.5"/>}
                    <span>{t.analysis1.bosConfirmed?"BoS confirmed — real edge":"BoS not confirmed — wait"}</span>
                  </li>
                  <li className="flex gap-1.5 items-start"><Clock className="h-3 w-3 text-muted-foreground shrink-0 mt-0.5"/><span className="text-muted-foreground">Wait for candle CLOSE only</span></li>
                </ul>
                <div className="border-t border-border pt-2">
                  <div className="text-[9px] text-primary uppercase font-bold mb-1">ATR Stop Sizing</div>
                  <div className="text-[10px]">ATR: <span className="font-mono font-bold">${t.analysis1.atr.toFixed(2)}</span></div>
                  <div className="text-[9px] text-muted-foreground">1.5× = ${(t.analysis1.atr*1.5).toFixed(2)} from entry candle low</div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── Bottom Row ────────────────────────────────────────────── */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">

            {/* Position Sizing */}
            <Card className="bg-card">
              <CardHeader className="pb-1 pt-3 px-3">
                <CardTitle className="text-xs flex items-center gap-1.5"><Calculator className="h-3.5 w-3.5 text-primary"/>Position Sizing</CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="text-[9px] text-muted-foreground uppercase mb-1">Account</div>
                    <select data-testid="account-size" className="w-full text-xs bg-secondary border border-border rounded px-2 py-1 text-foreground font-mono" value={accountSize} onChange={e=>setAccountSize(Number(e.target.value))}>
                      {[10000,25000,50000,100000,250000].map(v=><option key={v} value={v}>${v.toLocaleString()}</option>)}
                    </select>
                  </div>
                  <div>
                    <div className="text-[9px] text-muted-foreground uppercase mb-1">Risk %</div>
                    <select data-testid="risk-pct" className="w-full text-xs bg-secondary border border-border rounded px-2 py-1 text-foreground font-mono" value={riskPct} onChange={e=>setRiskPct(Number(e.target.value))}>
                      {[0.5,1,1.5,2,3].map(v=><option key={v} value={v}>{v}%</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <div className="bg-secondary/40 rounded p-2 border border-border">
                    <div className="text-[9px] text-muted-foreground">Max Risk</div>
                    <div className="font-mono font-bold text-amber-400 text-sm">${maxRiskDollars.toLocaleString()}</div>
                  </div>
                  <div className="bg-emerald-500/10 rounded p-2 border border-emerald-500/20">
                    <div className="text-[9px] text-muted-foreground">Contracts</div>
                    <div className="font-mono font-bold text-emerald-400 text-xl">{maxContracts}</div>
                  </div>
                  <div className="bg-secondary/40 rounded p-2 border border-border">
                    <div className="text-[9px] text-muted-foreground">Position $</div>
                    <div className="font-mono font-bold text-cyan-400 text-sm">${totalPosition.toLocaleString()}</div>
                  </div>
                </div>
                <div className="text-[9px] text-muted-foreground leading-relaxed">
                  ${t.greeks.premium.toFixed(2)} × 100 = ${premPerContract}/contract. Stop -{ivStop.pct}% = ${riskPerContract.toFixed(0)} risk. R/T cost: ${(t.greeks.bidAsk*100).toFixed(0)}/contract.
                </div>
              </CardContent>
            </Card>

            {/* Market Context */}
            <Card className="bg-card">
              <CardHeader className="pb-1 pt-3 px-3">
                <CardTitle className="text-xs flex items-center gap-1.5"><Shield className="h-3.5 w-3.5 text-primary"/>Market Context</CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-3 space-y-2">
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="bg-secondary/30 rounded p-2 border border-border">
                    <div className="text-[9px] text-muted-foreground">Max Pain</div>
                    <div className="font-mono font-bold text-amber-400">${t.greeks.maxPain.toFixed(2)}</div>
                    <div className="text-[9px] text-muted-foreground">MMs pull toward close</div>
                  </div>
                  <div className="bg-secondary/30 rounded p-2 border border-border">
                    <div className="text-[9px] text-muted-foreground">Volume POC</div>
                    <div className="font-mono font-bold text-violet-400">${t.levels.poc.toFixed(2)}</div>
                    <div className="text-[9px] text-muted-foreground">Highest vol — magnet</div>
                  </div>
                  <div className="bg-secondary/30 rounded p-2 border border-border">
                    <div className="text-[9px] text-muted-foreground">Expected Move</div>
                    <div className="font-mono font-bold text-cyan-400">±${t.greeks.expectedMove.toFixed(2)}</div>
                    <div className="text-[9px] text-muted-foreground">Realistic target cap</div>
                  </div>
                  <div className={`rounded p-2 border ${t.ivRank>60?"bg-amber-500/10 border-amber-500/30":"bg-secondary/30 border-border"}`}>
                    <div className="text-[9px] text-muted-foreground">IV Rank</div>
                    <div className={`font-mono font-bold ${t.ivRank>60?"text-amber-400":t.ivRank<30?"text-emerald-400":"text-cyan-400"}`}>{t.ivRank}</div>
                    <div className="text-[9px] text-muted-foreground">{t.ivRank>60?"Use spreads":t.ivRank<30?"Buy outright":"Moderate"}</div>
                  </div>
                </div>
                <div className={`rounded p-2 border text-[10px] ${regimeMeta.color} bg-secondary/20 border-border`}>
                  <div className="font-bold uppercase mb-0.5">{regime}</div>
                  <div className="text-muted-foreground text-[9px]">{regimeMeta.advice}</div>
                </div>
              </CardContent>
            </Card>

            {/* Portfolio Risk Monitor — with Greeks aggregation + event calendar */}
            <Card className="bg-card">
              <CardHeader className="pb-1 pt-3 px-3">
                <CardTitle className="text-xs flex items-center gap-1.5"><AlertCircle className="h-3.5 w-3.5 text-primary"/>Portfolio Risk Monitor</CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-3 space-y-2">
                {/* Daily loss budget */}
                <div>
                  <div className="flex justify-between text-[10px] mb-1">
                    <span className="text-muted-foreground">Daily Loss Budget</span>
                    <span className={`font-mono font-bold ${dailyBudgetPct>75?"text-rose-400":dailyBudgetPct>50?"text-amber-400":"text-emerald-400"}`}>{dailyLosses.toFixed(1)}% / {dailyLossLimit}%</span>
                  </div>
                  <Progress value={dailyBudgetPct} className={`h-1.5 ${dailyBudgetPct>75?"[&>div]:bg-rose-500":dailyBudgetPct>50?"[&>div]:bg-amber-500":"[&>div]:bg-emerald-500"}`}/>
                  <div className="flex justify-between text-[9px] mt-0.5">
                    <span className="text-muted-foreground">Daily limit</span>
                    <select className="text-[9px] bg-secondary border border-border rounded px-1 font-mono text-foreground" value={dailyLossLimit} onChange={e=>setDailyLossLimit(Number(e.target.value))}>
                      {[1,2,3,5].map(v=><option key={v} value={v}>{v}%</option>)}
                    </select>
                  </div>
                  {dailyLimitReached&&<div className="text-[9px] text-rose-400 font-bold mt-1">STOP TRADING — limit hit.</div>}
                </div>

                {/* Portfolio Greeks Aggregation */}
                <div className="border-t border-border pt-2">
                  <div className="text-[9px] text-primary uppercase font-bold mb-1.5">Portfolio Greeks ({portGreeks.activeCount} signals × 1 contract)</div>
                  <div className="grid grid-cols-2 gap-1">
                    {[
                      { label:"Net Δ", val:portGreeks.netDelta.toFixed(2), warn:Math.abs(portGreeks.netDelta)>1.5, note:"Portfolio delta" },
                      { label:"Net Θ/day", val:`$${Math.abs(portGreeks.netTheta*100).toFixed(0)}`, warn:Math.abs(portGreeks.netTheta)*100>150, note:"Daily decay cost" },
                      { label:"Net ν", val:portGreeks.netVega.toFixed(2), warn:portGreeks.netVega>1.5, note:"IV sensitivity" },
                      { label:"Net Γ", val:portGreeks.netGamma.toFixed(3), warn:portGreeks.netGamma>0.15, note:"Gamma exposure" },
                    ].map(item=>(
                      <div key={item.label} className={`rounded p-1.5 border text-[9px] ${item.warn?"bg-amber-500/10 border-amber-500/30":"bg-secondary/30 border-border"}`}>
                        <div className={`font-bold text-[8px] uppercase ${item.warn?"text-amber-400":"text-muted-foreground"}`}>{item.label}</div>
                        <div className={`font-mono font-bold text-sm ${item.warn?"text-amber-400":"text-foreground"}`}>{item.val}</div>
                        <div className="text-[8px] text-muted-foreground">{item.note}</div>
                      </div>
                    ))}
                  </div>
                  {(correlatedCalls >= 3 || correlatedPuts >= 3) && (
                    <div className="text-[9px] text-amber-400 mt-1 leading-relaxed">
                      {correlatedCalls >= 3 ? correlatedCalls : correlatedPuts}+ same-direction signals = concentrated beta. One adverse macro move hits all simultaneously. Max 2 correlated positions.
                    </div>
                  )}
                </div>

                {/* Today's risk events */}
                {TODAY_EVENTS.length > 0 && (
                  <div className="border-t border-border pt-2">
                    <div className="text-[9px] text-rose-400 font-bold uppercase mb-1.5">Today's Risk Events</div>
                    {TODAY_EVENTS.map((ev, i) => (
                      <div key={i} className={`rounded p-1.5 mb-1 border text-[9px] ${ev.severity==="HIGH"?"bg-rose-500/10 border-rose-500/30":"bg-amber-500/10 border-amber-500/30"}`}>
                        <div className="flex justify-between">
                          <span className={`font-bold ${ev.severity==="HIGH"?"text-rose-400":"text-amber-400"}`}>{ev.type}{ev.ticker?` (${ev.ticker})`:""}</span>
                          <span className="font-mono text-muted-foreground">{ev.time}</span>
                        </div>
                        <div className={`text-[8px] mt-0.5 ${ev.severity==="HIGH"?"text-rose-400/70":"text-amber-400/70"}`}>{ev.ivImpact} post-event</div>
                      </div>
                    ))}
                  </div>
                )}

                {/* ── Tail risk: correlated blow-up (audit-mandated) ──────── */}
                <div className="border-t border-border pt-2">
                  <div className="text-[9px] text-rose-400 font-bold uppercase mb-1">Tail Risk: Correlated Blow-Up</div>
                  <div className="text-[9px] text-muted-foreground mb-1.5">
                    If all {portGreeks.activeCount} active signal{portGreeks.activeCount !== 1 ? "s" : ""} hit stop simultaneously (FOMC surprise / flash crash / gap open):
                  </div>
                  <div className="flex items-baseline gap-2 mb-1">
                    <span className="font-mono font-bold text-rose-400 text-base">
                      ${worstCaseStress.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </span>
                    <span className="text-[9px] text-muted-foreground">
                      = {(worstCaseStress / accountSize * 100).toFixed(1)}% of ${accountSize.toLocaleString()} account
                    </span>
                  </div>
                  {worstCaseStress / accountSize > 0.05 ? (
                    <div className="text-[9px] text-rose-400/80 bg-rose-500/5 rounded p-1.5 border border-rose-500/20">
                      Exceeds 5% single-event account risk. Correlation amplifies individual position stops into a portfolio event. Reduce to max 2 same-direction positions.
                    </div>
                  ) : (
                    <div className="text-[9px] text-emerald-400/80">Within 5% single-event risk tolerance.</div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* ── Live Feed ─────────────────────────────────────────────── */}
        <div className="w-full xl:w-52 border-l border-border bg-card flex flex-col shrink-0">
          <div className="p-3 border-b border-border flex justify-between items-center">
            <h2 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Live Feed</h2>
            <div className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"/><span className="text-[10px] text-muted-foreground">30m</span></div>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {logs.map(log=>(
              <div key={log.id} className="p-2 bg-background border border-border rounded space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-sm">{log.ticker}</span>
                  <span className="text-[10px] text-muted-foreground font-mono">{log.time}</span>
                </div>
                <Badge variant="outline" className={`text-[9px] w-fit px-1 ${patternColor(log.pattern)}`}>{log.pattern}</Badge>
                <div className="flex justify-between items-center">
                  <Badge variant="outline" className={`text-[9px] font-bold ${signalColor(log.type)}`}>{log.type}</Badge>
                  <div className="flex items-center gap-1">
                    <span className={`text-[10px] font-mono font-bold ${log.result==="WON"?"text-emerald-400":log.result==="LOST"?"text-rose-400":"text-muted-foreground"}`}>{log.pl}</span>
                    <Badge variant="secondary" className={`text-[9px] px-1 ${log.result==="WON"?"text-emerald-400 bg-emerald-500/10":log.result==="LOST"?"text-rose-400 bg-rose-500/10":"text-muted-foreground"}`}>{log.result}</Badge>
                  </div>
                </div>
                <div className="text-[9px] text-muted-foreground font-mono">Score: {log.score}/100</div>
              </div>
            ))}
          </div>
          <div className="p-3 border-t border-border text-[9px] text-muted-foreground space-y-0.5">
            <div className="font-bold text-foreground">Institutional Benchmarks</div>
            <div>Win rate: 68-75% sustained</div>
            <div>Avg win: +28-38% on premium</div>
            <div>Avg loss: -15-{ivStop.pct}% (IV-adjusted)</div>
            <div>Profit factor target: 2.0-2.5</div>
            <div>Net P&L = gross minus ~{(bidAskWarn.pct*2).toFixed(0)}% round-trip cost</div>
            <div className="text-amber-400/80 mt-1">Sustained 70%+ WR with 2:1 R/R is top-tier.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
