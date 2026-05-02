import { useState, useEffect } from "react";
import {
  ArrowUpRight, ArrowDownRight, TrendingUp, TrendingDown,
  AlertTriangle, Minus, Activity, Crosshair, BarChart2, Zap,
  Layers, Target, Clock, Shield, Calculator, Gauge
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

interface PriceLevels {
  pdh: number; pdl: number; pdc: number;
  pmh: number; pml: number;
  orh: number; orl: number;
  vwap: number;
  weeklyHigh: number; weeklyLow: number;
  poc: number;
  fib236: number; fib382: number; fib500: number; fib618: number; fib786: number;
}

interface Greeks {
  delta: number; theta: number; gamma: number; vega: number;
  iv: number; hv: number;
  expectedMove: number;
  maxPain: number;
  premium: number;
}

interface GapData { pct: number; type: "up" | "down" | "flat"; }
interface TrendAlignment { daily: TrendDir; h4: TrendDir; h1: TrendDir; }

interface Analysis15 {
  score: number;
  vwapRelation: "above" | "below";
  emaAlignment: "bullish" | "bearish" | "mixed";
  structure: string;
  rsi15: number;
}
interface Analysis5 {
  score: number; rsi: number; bbState: string; macd: string;
  nearLevel: string; divergence: DivType;
}
interface Analysis1 {
  score: number; candlePattern: string; volumeState: string;
  bosConfirmed: boolean; atr: number;
}

interface TickerData {
  symbol: string; price: number; changePct: number; ivRank: number;
  signal: SignalType; strength: number; pattern: PatternType;
  triggerLevel: string; grade: QualityGrade;
  levels: PriceLevels; greeks: Greeks; gap: GapData;
  trendAlignment: TrendAlignment;
  analysis15: Analysis15; analysis5: Analysis5; analysis1: Analysis1;
}

interface SignalLog {
  id: string; ticker: string; type: SignalType; pattern: PatternType;
  time: string; score: number; result: "WON" | "LOST" | "PENDING"; pl: string;
}

// ── Market-level constants ─────────────────────────────────────────────────
const MARKET = { vix: 18.4, pcr: 0.85, tick: 420, adLine: "2,140 / 820" };

// ── Ticker data ────────────────────────────────────────────────────────────
const INITIAL_TICKERS: TickerData[] = [
  {
    symbol: "SPY", price: 512.45, changePct: 0.45, ivRank: 24,
    signal: "CALL", strength: 87, pattern: "VWAP Reclaim",
    triggerLevel: "VWAP @ $511.20", grade: "A",
    levels: {
      pdh: 515.20, pdl: 508.30, pdc: 511.80, pmh: 513.10, pml: 510.40,
      orh: 513.50, orl: 509.80, vwap: 511.20, weeklyHigh: 516.80, weeklyLow: 505.40,
      poc: 511.50, fib236: 509.93, fib382: 510.94, fib500: 511.75, fib618: 512.57, fib786: 513.72,
    },
    greeks: { delta: 0.52, theta: -0.28, gamma: 0.045, vega: 0.18, iv: 18, hv: 14, expectedMove: 4.20, maxPain: 513.00, premium: 2.10 },
    gap: { pct: 0.13, type: "up" },
    trendAlignment: { daily: "Bullish", h4: "Bullish", h1: "Bullish" },
    analysis15: { score: 84, vwapRelation: "above", emaAlignment: "bullish", structure: "Higher highs & higher lows", rsi15: 58 },
    analysis5: { score: 78, rsi: 61, bbState: "Mid-band neutral", macd: "Zero-line hold bullish", nearLevel: "Testing PMH @ $513.10", divergence: "None" },
    analysis1: { score: 82, candlePattern: "Bullish engulfing on VWAP reclaim", volumeState: "Surge above 20-period avg", bosConfirmed: true, atr: 1.24 },
  },
  {
    symbol: "QQQ", price: 445.12, changePct: 0.82, ivRank: 32,
    signal: "CALL", strength: 91, pattern: "ORB Long",
    triggerLevel: "ORH @ $444.60", grade: "A+",
    levels: {
      pdh: 447.30, pdl: 441.50, pdc: 444.20, pmh: 446.10, pml: 442.80,
      orh: 444.60, orl: 442.20, vwap: 443.90, weeklyHigh: 449.20, weeklyLow: 438.10,
      poc: 443.80, fib236: 442.87, fib382: 443.72, fib500: 444.40, fib618: 445.09, fib786: 446.06,
    },
    greeks: { delta: 0.54, theta: -0.32, gamma: 0.042, vega: 0.22, iv: 22, hv: 18, expectedMove: 4.50, maxPain: 445.00, premium: 2.40 },
    gap: { pct: 0.21, type: "up" },
    trendAlignment: { daily: "Bullish", h4: "Bullish", h1: "Bullish" },
    analysis15: { score: 92, vwapRelation: "above", emaAlignment: "bullish", structure: "Higher highs & higher lows", rsi15: 65 },
    analysis5: { score: 88, rsi: 67, bbState: "At upper band — extended", macd: "Bullish crossover", nearLevel: "Pushing toward PDH @ $447.30", divergence: "None" },
    analysis1: { score: 90, candlePattern: "ORH breakout — clean close above on volume", volumeState: "Surge above 20-period avg", bosConfirmed: true, atr: 1.08 },
  },
  {
    symbol: "AAPL", price: 172.50, changePct: -0.15, ivRank: 45,
    signal: "STAY OUT", strength: 38, pattern: "Inside Day — No Edge",
    triggerLevel: "Between PDL $171.40 & PDC $173.80", grade: "D",
    levels: {
      pdh: 175.20, pdl: 171.40, pdc: 173.80, pmh: 174.10, pml: 172.20,
      orh: 174.30, orl: 172.10, vwap: 173.20, weeklyHigh: 176.50, weeklyLow: 169.80,
      poc: 173.50, fib236: 172.30, fib382: 172.85, fib500: 173.30, fib618: 173.75, fib786: 174.39,
    },
    greeks: { delta: 0.48, theta: -0.22, gamma: 0.038, vega: 0.16, iv: 32, hv: 24, expectedMove: 2.10, maxPain: 172.50, premium: 1.45 },
    gap: { pct: 0.75, type: "down" },
    trendAlignment: { daily: "Neutral", h4: "Bearish", h1: "Bearish" },
    analysis15: { score: 42, vwapRelation: "below", emaAlignment: "mixed", structure: "Ranging — no trend", rsi15: 46 },
    analysis5: { score: 38, rsi: 48, bbState: "Mid-band neutral", macd: "Zero-line hold bearish", nearLevel: "Stuck below PDC $173.80 & VWAP $173.20", divergence: "Bearish Regular" },
    analysis1: { score: 35, candlePattern: "Doji — indecision, no trade", volumeState: "Below avg — weak confirmation", bosConfirmed: false, atr: 0.88 },
  },
  {
    symbol: "TSLA", price: 175.22, changePct: -2.30, ivRank: 85,
    signal: "PUT", strength: 93, pattern: "PDL Breakdown",
    triggerLevel: "PDL $176.40 broke — retested as resistance", grade: "A+",
    levels: {
      pdh: 180.40, pdl: 176.40, pdc: 179.50, pmh: 178.30, pml: 175.80,
      orh: 177.20, orl: 175.40, vwap: 177.80, weeklyHigh: 182.10, weeklyLow: 172.30,
      poc: 177.20, fib236: 177.34, fib382: 177.93, fib500: 178.40, fib618: 178.87, fib786: 179.54,
    },
    greeks: { delta: -0.55, theta: -0.45, gamma: 0.065, vega: 0.38, iv: 72, hv: 58, expectedMove: 6.80, maxPain: 180.00, premium: 3.50 },
    gap: { pct: 2.38, type: "down" },
    trendAlignment: { daily: "Bearish", h4: "Bearish", h1: "Bearish" },
    analysis15: { score: 91, vwapRelation: "below", emaAlignment: "bearish", structure: "Lower highs & lower lows", rsi15: 32 },
    analysis5: { score: 89, rsi: 29, bbState: "At lower band — extended short", macd: "Bearish crossover", nearLevel: "PDL $176.40 = new resistance", divergence: "Bearish Hidden" },
    analysis1: { score: 94, candlePattern: "Bearish engulfing on PDL retest rejection", volumeState: "Surge above 20-period avg", bosConfirmed: true, atr: 2.15 },
  },
  {
    symbol: "NVDA", price: 895.10, changePct: 1.20, ivRank: 65,
    signal: "CALL", strength: 94, pattern: "PDH Reclaim",
    triggerLevel: "PDH $892.30 reclaimed with volume", grade: "A+",
    levels: {
      pdh: 892.30, pdl: 878.50, pdc: 888.70, pmh: 893.50, pml: 882.30,
      orh: 891.20, orl: 880.40, vwap: 887.60, weeklyHigh: 910.00, weeklyLow: 872.40,
      poc: 886.40, fib236: 881.76, fib382: 883.77, fib500: 885.40, fib618: 887.03, fib786: 889.35,
    },
    greeks: { delta: 0.56, theta: -0.92, gamma: 0.012, vega: 0.65, iv: 48, hv: 36, expectedMove: 18.50, maxPain: 900.00, premium: 8.20 },
    gap: { pct: 0.72, type: "up" },
    trendAlignment: { daily: "Bullish", h4: "Bullish", h1: "Bullish" },
    analysis15: { score: 95, vwapRelation: "above", emaAlignment: "bullish", structure: "Higher highs & higher lows", rsi15: 71 },
    analysis5: { score: 92, rsi: 69, bbState: "At upper band — momentum ride", macd: "Zero-line hold bullish", nearLevel: "Above PDH — new high territory", divergence: "None" },
    analysis1: { score: 95, candlePattern: "PDH breakout candle — high volume thrust", volumeState: "Surge above 20-period avg", bosConfirmed: true, atr: 4.80 },
  },
  {
    symbol: "AMZN", price: 178.44, changePct: 0.10, ivRank: 22,
    signal: "STAY OUT", strength: 44, pattern: "Inside Day — No Edge",
    triggerLevel: "Below VWAP $178.80 & PDC $179.10", grade: "D",
    levels: {
      pdh: 180.20, pdl: 176.30, pdc: 179.10, pmh: 179.50, pml: 177.80,
      orh: 179.80, orl: 177.20, vwap: 178.80, weeklyHigh: 181.50, weeklyLow: 174.20,
      poc: 178.60, fib236: 177.22, fib382: 177.79, fib500: 178.25, fib618: 178.71, fib786: 179.36,
    },
    greeks: { delta: 0.49, theta: -0.26, gamma: 0.041, vega: 0.20, iv: 18, hv: 14, expectedMove: 2.80, maxPain: 179.00, premium: 1.30 },
    gap: { pct: 0.37, type: "down" },
    trendAlignment: { daily: "Neutral", h4: "Neutral", h1: "Bearish" },
    analysis15: { score: 48, vwapRelation: "below", emaAlignment: "mixed", structure: "Ranging — no trend", rsi15: 50 },
    analysis5: { score: 44, rsi: 51, bbState: "Squeeze — breakout direction unknown", macd: "Zero-line hold bearish", nearLevel: "Compressed between ORL/ORH", divergence: "None" },
    analysis1: { score: 40, candlePattern: "Inside bar — awaiting breakout direction", volumeState: "Below avg — weak confirmation", bosConfirmed: false, atr: 0.72 },
  },
];

const INITIAL_LOGS: SignalLog[] = [
  { id: "1", ticker: "NVDA", type: "CALL", pattern: "PDH Reclaim", time: "10:14 AM", score: 94, result: "WON", pl: "+38%" },
  { id: "2", ticker: "TSLA", type: "PUT", pattern: "PDL Breakdown", time: "09:58 AM", score: 91, result: "WON", pl: "+42%" },
  { id: "3", ticker: "QQQ", type: "CALL", pattern: "ORB Long", time: "09:45 AM", score: 88, result: "WON", pl: "+31%" },
  { id: "4", ticker: "SPY", type: "CALL", pattern: "VWAP Reclaim", time: "09:32 AM", score: 82, result: "LOST", pl: "-19%" },
  { id: "5", ticker: "NVDA", type: "CALL", pattern: "PMH Resistance", time: "09:18 AM", score: 76, result: "WON", pl: "+27%" },
];

// ── Helper functions ───────────────────────────────────────────────────────
function getSessionPhase(date: Date): SessionPhase {
  const h = date.getHours(), m = date.getMinutes(), total = h * 60 + m;
  if (total < 9 * 60 + 30) return "pre-market";
  if (total < 9 * 60 + 45) return "opening-danger";
  if (total < 11 * 60 + 30) return "prime-time";
  if (total < 13 * 60) return "lunch-chop";
  if (total < 15 * 60) return "afternoon";
  if (total < 16 * 60) return "power-hour";
  return "after-hours";
}

const SESSION_META: Record<SessionPhase, { label: string; color: string; advice: string }> = {
  "pre-market": { label: "Pre-Market", color: "text-purple-400", advice: "Watch levels — no trades yet" },
  "opening-danger": { label: "DANGER ZONE 9:30-9:45", color: "text-rose-500", advice: "Do NOT trade — wait for clarity" },
  "prime-time": { label: "Prime Time 9:45-11:30", color: "text-emerald-400", advice: "Best window — high-probability setups" },
  "lunch-chop": { label: "Lunch Chop 11:30-1:00", color: "text-amber-400", advice: "Avoid — choppy, low-conviction moves" },
  "afternoon": { label: "Afternoon Trend 1:00-3:00", color: "text-cyan-400", advice: "Selective — trade confirmed breakouts only" },
  "power-hour": { label: "Power Hour 3:00-4:00", color: "text-orange-400", advice: "Gamma risk extreme — reduce size or exit" },
  "after-hours": { label: "After Hours", color: "text-muted-foreground", advice: "Market closed — review trades" },
};

function gradeColor(g: QualityGrade) {
  if (g === "A+" || g === "A") return "text-emerald-400 border-emerald-500/30 bg-emerald-500/10";
  if (g === "B") return "text-cyan-400 border-cyan-500/30 bg-cyan-500/10";
  if (g === "C") return "text-amber-400 border-amber-500/30 bg-amber-500/10";
  return "text-rose-400 border-rose-500/30 bg-rose-500/10";
}

function trendColor(t: TrendDir) {
  if (t === "Bullish") return "text-emerald-400 bg-emerald-500/10";
  if (t === "Bearish") return "text-rose-400 bg-rose-500/10";
  return "text-muted-foreground bg-secondary/40";
}

function divColor(d: DivType) {
  if (d === "None") return "text-muted-foreground";
  if (d.includes("Bullish")) return "text-emerald-400";
  return "text-rose-400";
}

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
  if (key === "pdh" || key === "pdl") return "text-yellow-400";
  if (key === "pdc") return "text-slate-300";
  if (key === "pmh" || key === "pml") return "text-purple-400";
  if (key === "orh" || key === "orl") return "text-orange-400";
  if (key === "vwap") return "text-cyan-400";
  if (key === "poc") return "text-violet-400";
  if (key.startsWith("fib")) return "text-blue-400";
  if (key === "weeklyHigh" || key === "weeklyLow") return "text-indigo-400";
  return "text-muted-foreground";
}

function levelLabel(key: string) {
  const map: Record<string, string> = {
    pdh:"PDH", pdl:"PDL", pdc:"PDC", pmh:"PMH", pml:"PML",
    orh:"ORH", orl:"ORL", vwap:"VWAP", weeklyHigh:"Wk Hi", weeklyLow:"Wk Lo",
    poc:"POC", fib236:"0.236", fib382:"0.382", fib500:"0.500", fib618:"0.618", fib786:"0.786",
  };
  return map[key] || key;
}

function patternReason(p: PatternType): string {
  const map: Record<PatternType, string> = {
    "PDH Reclaim": "PDH broke and held on pullback. Trapped shorts are covering + new longs entering. Continuation play to weekly highs.",
    "PDH Rejection": "Smart money sold into PDH resistance. Clean rejection candle confirms sellers in control.",
    "PDL Bounce": "Buyers stepped in at yesterday's low — a proven demand zone. High-probability bounce to VWAP.",
    "PDL Breakdown": "Major support broken. Trapped longs panicking out accelerates the move. Do not buy the dip.",
    "ORB Long": "Clean break above opening range high on volume. Institutions are buying. Trend day long in progress.",
    "ORB Short": "Opening range low failed. Bears in control from the open. Trend day short.",
    "VWAP Reclaim": "Buyers re-established control at institutional fair value. VWAP flip is a high-probability intraday continuation.",
    "VWAP Rejection": "Sellers defending fair value. VWAP rejection with bearish candle is a reliable short setup.",
    "PMH Resistance": "Pre-market sellers positioned here. No volume conviction to push through — put setup targeting ORL.",
    "PML Support": "Pre-market buyers defended this level overnight. Call setup targeting PMH.",
    "Gap Fill Long": "Gap up with buyers stepping in early. Gap fill from below = bullish continuation once filled.",
    "Gap Fill Short": "Gap down with sellers filling. Bearish continuation once gap is filled.",
    "Inside Day — No Edge": "Price inside prior day range with no catalyst. No directional edge — wait for a PDH or PDL break.",
  };
  return map[p] || "";
}

function alignmentScore(a: TrendAlignment, signal: SignalType): number {
  if (signal === "STAY OUT") return 0;
  const positive = signal === "CALL" ? "Bullish" : "Bearish";
  return [a.daily, a.h4, a.h1].filter(t => t === positive).length;
}

export default function Dashboard() {
  const [tickers, setTickers] = useState<TickerData[]>(INITIAL_TICKERS);
  const [selected, setSelected] = useState<string>("SPY");
  const [logs, setLogs] = useState<SignalLog[]>(INITIAL_LOGS);
  const [tick, setTick] = useState(0);
  const [now, setNow] = useState(new Date());
  const [accountSize, setAccountSize] = useState<number>(25000);
  const [riskPct, setRiskPct] = useState<number>(1);

  useEffect(() => {
    const iv = setInterval(() => {
      setTickers(prev => prev.map(t => ({
        ...t,
        price: +(t.price + (Math.random() - 0.48) * 0.35).toFixed(2),
        changePct: +(t.changePct + (Math.random() - 0.5) * 0.05).toFixed(2),
        strength: Math.min(100, Math.max(0, Math.floor(t.strength + (Math.random() - 0.5) * 2))),
        levels: { ...t.levels, vwap: +(t.levels.vwap + (Math.random() - 0.5) * 0.06).toFixed(2) },
      })));
      setTick(n => n + 1);
      setNow(new Date());
    }, 3000);
    return () => clearInterval(iv);
  }, []);

  const t = tickers.find(x => x.symbol === selected) || tickers[0];
  const sessionPhase = getSessionPhase(now);
  const session = SESSION_META[sessionPhase];
  const timeStr = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  // Position sizing
  const maxRiskDollars = accountSize * (riskPct / 100);
  const premiumPerContract = t.greeks.premium * 100;
  const stopLossPct = 0.20;
  const dollarRiskPerContract = premiumPerContract * stopLossPct;
  const maxContracts = Math.max(1, Math.floor(maxRiskDollars / dollarRiskPerContract));
  const totalPositionSize = maxContracts * premiumPerContract;

  // Alignment score
  const alignScore = alignmentScore(t.trendAlignment, t.signal);

  // Warning states
  const isDanger = sessionPhase === "opening-danger" || sessionPhase === "lunch-chop";
  const isHighIV = t.greeks.iv > 60;
  const ivOverHV = t.greeks.iv - t.greeks.hv;

  // Level entries (skip fib section header)
  const mainLevels = Object.entries(t.levels).filter(([k]) =>
    !k.startsWith("fib")
  ) as [string, number][];
  const fibLevels = Object.entries(t.levels).filter(([k]) =>
    k.startsWith("fib")
  ) as [string, number][];
  const sortedMain = [...mainLevels].sort((a, b) => b[1] - a[1]);
  const sortedFibs = [...fibLevels].sort((a, b) => b[1] - a[1]);

  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* ── Top Bar ──────────────────────────────────────────────────── */}
      <div className="h-10 border-b border-border bg-card flex items-center px-4 gap-5 shrink-0 overflow-x-auto text-xs">
        {/* VIX */}
        <div className="flex items-center gap-1.5 shrink-0">
          <Gauge className="h-3 w-3 text-muted-foreground" />
          <span className="text-muted-foreground uppercase tracking-wider">VIX</span>
          <span className={`font-bold font-mono ${MARKET.vix < 15 ? "text-emerald-400" : MARKET.vix < 20 ? "text-cyan-400" : MARKET.vix < 25 ? "text-amber-400" : "text-rose-500"}`}>
            {MARKET.vix}
          </span>
          <span className="text-muted-foreground/60 text-[9px]">{MARKET.vix < 15 ? "low" : MARKET.vix < 20 ? "normal" : MARKET.vix < 25 ? "elevated" : "HIGH FEAR"}</span>
        </div>
        <div className="w-px h-4 bg-border shrink-0" />
        {/* PCR */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-muted-foreground uppercase tracking-wider">P/C Ratio</span>
          <span className={`font-bold font-mono ${MARKET.pcr < 0.7 ? "text-rose-400" : MARKET.pcr > 1.1 ? "text-emerald-400" : "text-cyan-400"}`}>
            {MARKET.pcr}
          </span>
          <span className="text-muted-foreground/60 text-[9px]">{MARKET.pcr < 0.7 ? "greed — bearish lean" : MARKET.pcr > 1.1 ? "fear — contrarian bullish" : "neutral"}</span>
        </div>
        <div className="w-px h-4 bg-border shrink-0" />
        {/* TICK */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-muted-foreground uppercase tracking-wider">$TICK</span>
          <span className={`font-bold font-mono ${MARKET.tick > 600 ? "text-emerald-400" : MARKET.tick < -600 ? "text-rose-400" : "text-cyan-400"}`}>
            {MARKET.tick > 0 ? "+" : ""}{MARKET.tick}
          </span>
        </div>
        <div className="w-px h-4 bg-border shrink-0" />
        {/* A/D Line */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-muted-foreground uppercase tracking-wider">A/D</span>
          <span className="font-mono text-emerald-400">{MARKET.adLine}</span>
        </div>
        <div className="w-px h-4 bg-border shrink-0" />
        {/* Session Phase */}
        <div className="flex items-center gap-1.5 shrink-0">
          <Clock className="h-3 w-3 text-muted-foreground" />
          <span className={`font-bold ${session.color}`}>{session.label}</span>
        </div>
        <div className="w-px h-4 bg-border shrink-0" />
        {/* Stats */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-muted-foreground uppercase tracking-wider">Win</span>
          <span className="font-bold text-emerald-400">92.4%</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-muted-foreground uppercase tracking-wider">P&L</span>
          <span className="font-bold text-emerald-400">+${(4250 + tick * 12).toLocaleString()}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-mono text-muted-foreground">{timeStr}</span>
        </div>
      </div>

      {/* ── Session Danger Banner ────────────────────────────────────── */}
      {isDanger && (
        <div className="bg-rose-500/10 border-b border-rose-500/30 px-4 py-1.5 flex items-center gap-2 text-xs text-rose-400 shrink-0">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span className="font-bold uppercase tracking-wider">{session.label}:</span>
          <span>{session.advice}</span>
        </div>
      )}

      <div className="flex-1 flex flex-col xl:flex-row overflow-hidden">

        {/* ── Watchlist ─────────────────────────────────────────────── */}
        <div className="w-full xl:w-64 border-r border-border bg-background flex flex-col shrink-0">
          <div className="px-3 py-2 border-b border-border flex items-center justify-between">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Watchlist</span>
            <span className="text-[10px] text-muted-foreground">6 tickers</span>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {tickers.map(tk => (
              <button
                key={tk.symbol}
                onClick={() => setSelected(tk.symbol)}
                data-testid={`watchlist-${tk.symbol}`}
                className={`w-full text-left p-2.5 rounded border transition-all ${selected === tk.symbol ? "bg-secondary border-primary/50" : "bg-card border-border hover:border-primary/30"}`}
              >
                <div className="flex justify-between items-center mb-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{tk.symbol}</span>
                    <Badge variant="outline" className={`text-[9px] px-1 py-0 ${gradeColor(tk.grade)}`}>{tk.grade}</Badge>
                  </div>
                  <Badge variant="outline" className={`text-[9px] px-1 py-0 font-bold ${signalColor(tk.signal)}`}>{tk.signal}</Badge>
                </div>
                <div className="flex justify-between items-end">
                  <div>
                    <div className="font-mono text-sm">${tk.price.toFixed(2)}</div>
                    <div className={`text-[10px] flex items-center gap-0.5 ${tk.changePct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      {tk.changePct >= 0 ? <ArrowUpRight className="h-2.5 w-2.5" /> : <ArrowDownRight className="h-2.5 w-2.5" />}
                      {Math.abs(tk.changePct).toFixed(2)}%
                    </div>
                  </div>
                  <div className="text-right space-y-0.5">
                    <div className={`text-[9px] flex items-center justify-end gap-0.5 ${tk.gap.type === "up" ? "text-emerald-400" : tk.gap.type === "down" ? "text-rose-400" : "text-muted-foreground"}`}>
                      Gap {tk.gap.type === "up" ? "+" : tk.gap.type === "down" ? "-" : ""}{tk.gap.pct.toFixed(2)}%
                    </div>
                    <Badge variant="outline" className={`text-[9px] px-1 py-0 ${patternColor(tk.pattern)}`}>
                      {tk.pattern.replace(" — No Edge", "").replace(" Reclaim", " Rcl").replace(" Breakdown", " Brkdn").replace(" Rejection", " Rej")}
                    </Badge>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* ── Center Panel ──────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col overflow-y-auto bg-background p-3 space-y-3">

          {/* Ticker header */}
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tighter">{t.symbol}</h1>
                <Badge variant="outline" className={`text-xs font-bold ${gradeColor(t.grade)}`}>Grade {t.grade}</Badge>
                <Badge variant="outline" className={`text-[10px] ${t.gap.type === "up" ? "text-emerald-400 border-emerald-500/20 bg-emerald-500/10" : t.gap.type === "down" ? "text-rose-400 border-rose-500/20 bg-rose-500/10" : "text-muted-foreground border-border"}`}>
                  Gap {t.gap.type === "up" ? "+" : t.gap.type === "down" ? "-" : ""}{t.gap.pct.toFixed(2)}%
                  {t.gap.pct > 1 ? " — likely to fill" : ""}
                </Badge>
                <span className={`text-[10px] font-medium ${session.color}`}>{session.advice}</span>
              </div>
              <div className={`text-[11px] font-mono mt-0.5 ${patternColor(t.pattern)}`}>{t.triggerLevel}</div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-mono font-bold">${t.price.toFixed(2)}</div>
              <div className={`text-sm flex items-center justify-end gap-1 ${t.changePct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {t.changePct >= 0 ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
                {Math.abs(t.changePct).toFixed(2)}%
              </div>
            </div>
          </div>

          {/* ── Signal Card ─────────────────────────────────────────── */}
          <Card className={`border-2 relative overflow-hidden ${t.signal === "CALL" ? "border-emerald-500/40" : t.signal === "PUT" ? "border-rose-500/40" : "border-amber-500/30"}`}>
            <div className={`absolute top-0 right-0 w-40 h-40 blur-3xl opacity-10 rounded-full ${t.signal === "CALL" ? "bg-emerald-500" : t.signal === "PUT" ? "bg-rose-500" : "bg-amber-500"}`} />
            <CardContent className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

                {/* Signal + Pattern */}
                <div className="space-y-2">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-widest">Active Signal</div>
                  <div className={`text-4xl font-black tracking-tight ${t.signal === "CALL" ? "text-emerald-500" : t.signal === "PUT" ? "text-rose-500" : "text-amber-500"}`}>
                    {t.signal}
                  </div>
                  <Badge variant="outline" className={`text-xs font-bold ${patternColor(t.pattern)}`}>{t.pattern}</Badge>
                  <div className="text-[11px] text-muted-foreground leading-relaxed">{patternReason(t.pattern)}</div>
                  <div>
                    <div className="flex justify-between text-[10px] mb-1">
                      <span className="text-muted-foreground">Confluence</span>
                      <span className="font-mono">{t.strength}/100</span>
                    </div>
                    <Progress value={t.strength} className={`h-1 ${t.signal === "CALL" ? "[&>div]:bg-emerald-500" : t.signal === "PUT" ? "[&>div]:bg-rose-500" : "[&>div]:bg-amber-500"}`} />
                  </div>
                </div>

                {/* Action + Risk */}
                <div className="space-y-2">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-widest">Execution</div>
                  <div className="bg-secondary/40 rounded p-2.5 border border-border text-xs space-y-2">
                    <div>
                      <span className="text-[10px] text-primary uppercase font-bold">Action: </span>
                      <span>{t.signal === "CALL" ? "Buy CALL — 0DTE ATM or 1-strike OTM" : t.signal === "PUT" ? "Buy PUT — 0DTE ATM, stop above trigger level" : "Stand aside — wait for level break"}</span>
                    </div>
                    {t.signal !== "STAY OUT" && (
                      <>
                        <div className="border-t border-border pt-2">
                          <div className="text-[10px] text-muted-foreground uppercase mb-1">Expected Move Today</div>
                          <div className="font-mono font-bold text-cyan-400">±${t.greeks.expectedMove.toFixed(2)}</div>
                          <div className="text-[10px] text-muted-foreground">Target within EM — Max Pain ${t.greeks.maxPain.toFixed(2)}</div>
                        </div>
                        <div className="border-t border-border pt-2">
                          <div className="text-[10px] text-muted-foreground uppercase mb-1">Stop / Target</div>
                          <div className="font-mono text-xs">Stop -20% / Target +35-50%</div>
                          <div className="text-[10px] text-muted-foreground">ATR: ${t.analysis1.atr.toFixed(2)} — size accordingly</div>
                        </div>
                        <div className="border-t border-border pt-2">
                          <div className={`text-[10px] uppercase font-bold mb-1 ${isHighIV ? "text-amber-400" : "text-emerald-400"}`}>
                            {isHighIV ? "HIGH IV — Use Spreads" : "IV Favorable"}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            IV {t.greeks.iv}% vs HV {t.greeks.hv}% — IV premium: +{ivOverHV}pts. {ivOverHV > 15 ? "Overpriced — debit spread preferred." : "Reasonable for debit."}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Greeks Panel */}
                <div className="space-y-2">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-widest">Options Greeks — ATM 0DTE</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="bg-secondary/30 rounded p-2 border border-border">
                      <div className="text-[9px] text-muted-foreground uppercase mb-0.5">Delta</div>
                      <div className={`font-mono font-bold text-sm ${Math.abs(t.greeks.delta) > 0.5 ? "text-emerald-400" : "text-amber-400"}`}>{t.greeks.delta > 0 ? "+" : ""}{t.greeks.delta.toFixed(2)}</div>
                      <div className="text-[9px] text-muted-foreground">{Math.round(Math.abs(t.greeks.delta) * 100)}% prob ITM</div>
                    </div>
                    <div className="bg-secondary/30 rounded p-2 border border-border">
                      <div className="text-[9px] text-muted-foreground uppercase mb-0.5">Theta / day</div>
                      <div className="font-mono font-bold text-sm text-rose-400">{t.greeks.theta.toFixed(2)}</div>
                      <div className="text-[9px] text-muted-foreground">-${Math.abs(t.greeks.theta * 100).toFixed(0)}/contract</div>
                    </div>
                    <div className="bg-secondary/30 rounded p-2 border border-border">
                      <div className="text-[9px] text-muted-foreground uppercase mb-0.5">Gamma</div>
                      <div className={`font-mono font-bold text-sm ${t.greeks.gamma > 0.05 ? "text-amber-400" : "text-cyan-400"}`}>{t.greeks.gamma.toFixed(3)}</div>
                      <div className="text-[9px] text-muted-foreground">{t.greeks.gamma > 0.05 ? "High — volatile near strike" : "Manageable"}</div>
                    </div>
                    <div className="bg-secondary/30 rounded p-2 border border-border">
                      <div className="text-[9px] text-muted-foreground uppercase mb-0.5">Vega / 1% IV</div>
                      <div className="font-mono font-bold text-sm text-purple-400">{t.greeks.vega.toFixed(2)}</div>
                      <div className="text-[9px] text-muted-foreground">IV {t.greeks.iv}% vs HV {t.greeks.hv}%</div>
                    </div>
                  </div>
                  <div className="bg-secondary/30 rounded p-2 border border-border text-xs">
                    <div className="text-[9px] text-muted-foreground uppercase mb-1">Premium</div>
                    <span className="font-mono font-bold">${t.greeks.premium.toFixed(2)}/contract</span>
                    <span className="text-muted-foreground text-[10px] ml-2">(${(t.greeks.premium * 100).toFixed(0)} per contract)</span>
                  </div>
                  {sessionPhase === "power-hour" && (
                    <div className="bg-rose-500/10 border border-rose-500/30 rounded p-2 text-[10px] text-rose-400">
                      <AlertTriangle className="h-3 w-3 inline mr-1" />
                      Power Hour — 0DTE Theta crush is exponential after 3 PM. Reduce position size.
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ── 4-Column Analysis Grid ─────────────────────────────── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">

            {/* Key Levels */}
            <Card className="bg-card row-span-1">
              <CardHeader className="pb-1 pt-3 px-3">
                <CardTitle className="text-xs flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-primary" />Key Levels
                </CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-3 space-y-1">
                {sortedMain.map(([key, val]) => {
                  const dist = (t.price - val) / val * 100;
                  const isNear = Math.abs(dist) < 0.4;
                  const isAbove = t.price > val;
                  return (
                    <div key={key} className={`flex items-center justify-between text-[10px] px-1 py-0.5 rounded ${isNear ? "bg-primary/10 border border-primary/20" : ""}`}>
                      <span className={`font-bold w-10 shrink-0 ${levelColor(key)}`}>{levelLabel(key)}</span>
                      <span className="font-mono">${val.toFixed(2)}</span>
                      <span className={`w-12 text-right font-mono ${isAbove ? "text-emerald-400" : "text-rose-400"}`}>{isAbove ? "+" : ""}{dist.toFixed(2)}%</span>
                    </div>
                  );
                })}
                <div className="border-t border-border pt-1 mt-1">
                  <div className="text-[9px] text-primary font-bold uppercase mb-1">Fibonacci (PDH→PDL)</div>
                  {sortedFibs.map(([key, val]) => {
                    const dist = (t.price - val) / val * 100;
                    const isNear = Math.abs(dist) < 0.3;
                    return (
                      <div key={key} className={`flex items-center justify-between text-[10px] px-1 py-0.5 rounded ${isNear ? "bg-blue-500/10 border border-blue-500/20" : ""}`}>
                        <span className="text-blue-400 font-bold w-10 shrink-0">{levelLabel(key)}</span>
                        <span className="font-mono">${val.toFixed(2)}</span>
                        <span className={`w-12 text-right font-mono ${dist > 0 ? "text-emerald-400" : "text-rose-400"}`}>{dist > 0 ? "+" : ""}{dist.toFixed(2)}%</span>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* 15-MIN + Trend Alignment */}
            <Card className="bg-card">
              <CardHeader className="pb-1 pt-3 px-3">
                <CardTitle className="text-xs flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-primary" />15-MIN Bias
                </CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-3 space-y-2">
                <div>
                  <div className="flex justify-between text-[10px] mb-1">
                    <span className="text-muted-foreground">Score</span>
                    <span className="font-mono">{t.analysis15.score}/100</span>
                  </div>
                  <Progress value={t.analysis15.score} className="h-1" />
                </div>
                <ul className="space-y-1.5 text-[10px]">
                  <li className="flex gap-1.5 items-start">
                    {t.analysis15.vwapRelation === "above" ? <TrendingUp className="h-3 w-3 text-emerald-500 shrink-0 mt-0.5" /> : <TrendingDown className="h-3 w-3 text-rose-500 shrink-0 mt-0.5" />}
                    <span>{t.analysis15.vwapRelation === "above" ? "Above" : "Below"} VWAP ${t.levels.vwap.toFixed(2)}</span>
                  </li>
                  <li className="flex gap-1.5 items-start">
                    <div className="flex gap-0.5 mt-1 shrink-0">
                      {[0,1,2].map(i => (
                        <div key={i} className={`w-1.5 h-1.5 rounded-full ${t.analysis15.emaAlignment === "bullish" ? "bg-emerald-500" : t.analysis15.emaAlignment === "bearish" ? "bg-rose-500" : i < 2 ? "bg-emerald-500" : "bg-rose-500"}`} />
                      ))}
                    </div>
                    <span>EMA 9/21/50 — {t.analysis15.emaAlignment}</span>
                  </li>
                  <li className="flex gap-1.5 items-start">
                    <BarChart2 className={`h-3 w-3 shrink-0 mt-0.5 ${t.analysis15.structure.includes("Higher") ? "text-emerald-500" : t.analysis15.structure.includes("Lower") ? "text-rose-500" : "text-amber-400"}`} />
                    <span>{t.analysis15.structure}</span>
                  </li>
                  <li className="flex gap-1.5 items-start">
                    <Target className={`h-3 w-3 shrink-0 mt-0.5 ${t.analysis15.rsi15 > 65 || t.analysis15.rsi15 < 35 ? "text-amber-400" : "text-emerald-400"}`} />
                    <span>RSI(14): <strong className="font-mono">{t.analysis15.rsi15}</strong> — {t.analysis15.rsi15 > 70 ? "OB caution" : t.analysis15.rsi15 < 30 ? "OS bounce" : "healthy"}</span>
                  </li>
                </ul>
                {/* Trend Alignment Matrix */}
                <div className="border-t border-border pt-2">
                  <div className="text-[9px] text-primary uppercase font-bold mb-1.5">Trend Alignment ({alignScore}/3)</div>
                  <div className="space-y-1">
                    {(["daily", "h4", "h1"] as const).map(tf => (
                      <div key={tf} className="flex items-center justify-between">
                        <span className="text-[10px] text-muted-foreground">{tf === "daily" ? "Daily" : tf === "h4" ? "4-Hour" : "1-Hour"}</span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${trendColor(t.trendAlignment[tf])}`}>{t.trendAlignment[tf]}</span>
                      </div>
                    ))}
                  </div>
                  {alignScore === 3 && <div className="text-[9px] text-emerald-400 mt-1 font-bold">Full alignment — highest conviction</div>}
                  {alignScore === 0 && t.signal !== "STAY OUT" && <div className="text-[9px] text-rose-400 mt-1 font-bold">Zero alignment — counter-trend risk</div>}
                </div>
              </CardContent>
            </Card>

            {/* 5-MIN + Divergence */}
            <Card className="bg-card">
              <CardHeader className="pb-1 pt-3 px-3">
                <CardTitle className="text-xs flex items-center gap-1.5">
                  <Crosshair className="h-3.5 w-3.5 text-primary" />5-MIN Setup
                </CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-3 space-y-2">
                <div>
                  <div className="flex justify-between text-[10px] mb-1">
                    <span className="text-muted-foreground">Score</span>
                    <span className="font-mono">{t.analysis5.score}/100</span>
                  </div>
                  <Progress value={t.analysis5.score} className="h-1" />
                </div>
                <ul className="space-y-1.5 text-[10px]">
                  <li className="flex gap-1.5 items-start">
                    <AlertTriangle className={`h-3 w-3 shrink-0 mt-0.5 ${t.analysis5.rsi > 65 || t.analysis5.rsi < 35 ? "text-amber-400" : "text-emerald-400"}`} />
                    <span>RSI: <strong className="font-mono">{t.analysis5.rsi}</strong> — {t.analysis5.rsi > 70 ? "overbought" : t.analysis5.rsi < 30 ? "oversold" : t.analysis5.rsi > 60 ? "approaching OB" : "neutral"}</span>
                  </li>
                  <li className="flex gap-1.5 items-start">
                    <Minus className="h-3 w-3 text-muted-foreground shrink-0 mt-0.5" />
                    <span>{t.analysis5.bbState}</span>
                  </li>
                  <li className="flex gap-1.5 items-start">
                    {t.analysis5.macd.includes("Bullish") ? <TrendingUp className="h-3 w-3 text-emerald-500 shrink-0 mt-0.5" /> : <TrendingDown className="h-3 w-3 text-rose-500 shrink-0 mt-0.5" />}
                    <span>{t.analysis5.macd}</span>
                  </li>
                  <li className="flex gap-1.5 items-start">
                    <Layers className="h-3 w-3 text-cyan-400 shrink-0 mt-0.5" />
                    <span className="text-cyan-300/80">{t.analysis5.nearLevel}</span>
                  </li>
                </ul>
                {/* Divergence */}
                <div className="border-t border-border pt-2">
                  <div className="text-[9px] text-primary uppercase font-bold mb-1">RSI/MACD Divergence</div>
                  <div className={`text-[10px] font-bold ${divColor(t.analysis5.divergence)}`}>
                    {t.analysis5.divergence === "None" ? "No divergence detected" : t.analysis5.divergence + " divergence"}
                  </div>
                  {t.analysis5.divergence !== "None" && (
                    <div className="text-[9px] text-muted-foreground mt-0.5">
                      {t.analysis5.divergence.includes("Hidden") ? "Hidden div = trend continuation — HIGH PROBABILITY" : "Regular div = potential reversal — use as confirmation"}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* 1-MIN Trigger */}
            <Card className="bg-card">
              <CardHeader className="pb-1 pt-3 px-3">
                <CardTitle className="text-xs flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 text-primary" />1-MIN Trigger
                </CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-3 space-y-2">
                <div>
                  <div className="flex justify-between text-[10px] mb-1">
                    <span className="text-muted-foreground">Score</span>
                    <span className="font-mono">{t.analysis1.score}/100</span>
                  </div>
                  <Progress value={t.analysis1.score} className="h-1" />
                </div>
                <ul className="space-y-1.5 text-[10px]">
                  <li className="flex gap-1.5 items-start">
                    {t.signal !== "PUT" ? <TrendingUp className="h-3 w-3 text-emerald-500 shrink-0 mt-0.5" /> : <TrendingDown className="h-3 w-3 text-rose-500 shrink-0 mt-0.5" />}
                    <span>{t.analysis1.candlePattern}</span>
                  </li>
                  <li className="flex gap-1.5 items-start">
                    <Activity className={`h-3 w-3 shrink-0 mt-0.5 ${t.analysis1.volumeState.includes("Surge") ? "text-emerald-400" : "text-amber-400"}`} />
                    <span>{t.analysis1.volumeState}</span>
                  </li>
                  <li className="flex gap-1.5 items-start">
                    <Crosshair className={`h-3 w-3 shrink-0 mt-0.5 ${t.analysis1.bosConfirmed ? "text-emerald-400" : "text-amber-400"}`} />
                    <span>{t.analysis1.bosConfirmed ? "Break of Structure confirmed" : "Watching for BoS — not yet"}</span>
                  </li>
                  <li className="flex gap-1.5 items-start">
                    <Clock className="h-3 w-3 text-muted-foreground shrink-0 mt-0.5" />
                    <span className="text-muted-foreground">Wait for candle CLOSE before entry</span>
                  </li>
                </ul>
                {/* ATR-based stop */}
                <div className="border-t border-border pt-2">
                  <div className="text-[9px] text-primary uppercase font-bold mb-1">ATR Stop Sizing</div>
                  <div className="text-[10px]">
                    ATR: <span className="font-mono font-bold">${t.analysis1.atr.toFixed(2)}</span>
                  </div>
                  <div className="text-[9px] text-muted-foreground mt-0.5">
                    1.5x ATR stop = ${(t.analysis1.atr * 1.5).toFixed(2)} below/above entry candle
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── Bottom Row: Position Sizing + Max Pain Context ─────── */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">

            {/* Position Sizing Calculator */}
            <Card className="bg-card">
              <CardHeader className="pb-1 pt-3 px-3">
                <CardTitle className="text-xs flex items-center gap-1.5">
                  <Calculator className="h-3.5 w-3.5 text-primary" />Position Sizing Calculator
                </CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-3">
                <div className="grid grid-cols-2 gap-2 mb-3">
                  <div>
                    <div className="text-[9px] text-muted-foreground uppercase mb-1">Account Size</div>
                    <select
                      data-testid="account-size"
                      className="w-full text-xs bg-secondary border border-border rounded px-2 py-1 text-foreground font-mono"
                      value={accountSize}
                      onChange={e => setAccountSize(Number(e.target.value))}
                    >
                      {[10000, 25000, 50000, 100000, 250000].map(v => (
                        <option key={v} value={v}>${v.toLocaleString()}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="text-[9px] text-muted-foreground uppercase mb-1">Risk per Trade</div>
                    <select
                      data-testid="risk-pct"
                      className="w-full text-xs bg-secondary border border-border rounded px-2 py-1 text-foreground font-mono"
                      value={riskPct}
                      onChange={e => setRiskPct(Number(e.target.value))}
                    >
                      {[0.5, 1, 1.5, 2, 3].map(v => (
                        <option key={v} value={v}>{v}%</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-secondary/40 rounded p-2 border border-border">
                    <div className="text-[9px] text-muted-foreground uppercase mb-0.5">Max $ Risk</div>
                    <div className="font-mono font-bold text-amber-400 text-sm">${maxRiskDollars.toLocaleString()}</div>
                  </div>
                  <div className="bg-emerald-500/10 rounded p-2 border border-emerald-500/20">
                    <div className="text-[9px] text-muted-foreground uppercase mb-0.5">Contracts</div>
                    <div className="font-mono font-bold text-emerald-400 text-xl">{maxContracts}</div>
                  </div>
                  <div className="bg-secondary/40 rounded p-2 border border-border">
                    <div className="text-[9px] text-muted-foreground uppercase mb-0.5">Position $</div>
                    <div className="font-mono font-bold text-cyan-400 text-sm">${totalPositionSize.toLocaleString()}</div>
                  </div>
                </div>
                <div className="text-[9px] text-muted-foreground mt-2 leading-relaxed">
                  Premium ${t.greeks.premium.toFixed(2)}/shr × 100 = ${premiumPerContract} per contract. Stop at -20% = ${dollarRiskPerContract.toFixed(0)} risk per contract.
                </div>
              </CardContent>
            </Card>

            {/* Market Context + Max Pain */}
            <Card className="bg-card">
              <CardHeader className="pb-1 pt-3 px-3">
                <CardTitle className="text-xs flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-primary" />Market Context
                </CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-secondary/30 rounded p-2 border border-border">
                    <div className="text-[9px] text-muted-foreground uppercase mb-0.5">Max Pain Strike</div>
                    <div className="font-mono font-bold text-amber-400">${t.greeks.maxPain.toFixed(2)}</div>
                    <div className="text-[9px] text-muted-foreground">MMs push price here by close</div>
                  </div>
                  <div className="bg-secondary/30 rounded p-2 border border-border">
                    <div className="text-[9px] text-muted-foreground uppercase mb-0.5">Volume POC</div>
                    <div className="font-mono font-bold text-violet-400">${t.levels.poc.toFixed(2)}</div>
                    <div className="text-[9px] text-muted-foreground">Highest volume level — magnet</div>
                  </div>
                  <div className="bg-secondary/30 rounded p-2 border border-border">
                    <div className="text-[9px] text-muted-foreground uppercase mb-0.5">IV vs HV</div>
                    <div className={`font-mono font-bold text-sm ${ivOverHV > 15 ? "text-amber-400" : "text-emerald-400"}`}>{t.greeks.iv}% vs {t.greeks.hv}%</div>
                    <div className="text-[9px] text-muted-foreground">{ivOverHV > 15 ? "IV rich — spreads preferred" : "IV fair — debit ok"}</div>
                  </div>
                  <div className="bg-secondary/30 rounded p-2 border border-border">
                    <div className="text-[9px] text-muted-foreground uppercase mb-0.5">Daily Expected Move</div>
                    <div className="font-mono font-bold text-cyan-400">±${t.greeks.expectedMove.toFixed(2)}</div>
                    <div className="text-[9px] text-muted-foreground">Your max realistic target</div>
                  </div>
                </div>
                <div className={`rounded p-2 border text-[10px] leading-relaxed ${t.ivRank > 70 ? "bg-rose-500/10 border-rose-500/30 text-rose-400" : t.ivRank < 30 ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-secondary/30 border-border text-muted-foreground"}`}>
                  <Shield className="h-3 w-3 inline mr-1" />
                  IV Rank {t.ivRank}: {t.ivRank > 70 ? "Use debit spreads, not naked long options — premium too expensive." : t.ivRank < 30 ? "Low IV — excellent for buying outright calls or puts." : "Moderate IV — ATM debit spreads are the best structure."}
                </div>
              </CardContent>
            </Card>

          </div>
        </div>

        {/* ── Live Feed ─────────────────────────────────────────────── */}
        <div className="w-full xl:w-60 border-l border-border bg-card flex flex-col shrink-0">
          <div className="p-3 border-b border-border flex justify-between items-center">
            <h2 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Live Feed</h2>
            <div className="flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] text-muted-foreground">30m</span>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {logs.map((log) => (
              <div key={log.id} className="p-2 bg-background border border-border rounded space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-sm">{log.ticker}</span>
                  <span className="text-[10px] text-muted-foreground font-mono">{log.time}</span>
                </div>
                <Badge variant="outline" className={`text-[9px] w-fit px-1 ${patternColor(log.pattern)}`}>{log.pattern}</Badge>
                <div className="flex justify-between items-center">
                  <Badge variant="outline" className={`text-[9px] font-bold ${signalColor(log.type)}`}>{log.type}</Badge>
                  <div className="flex items-center gap-1">
                    <span className={`text-[10px] font-mono font-bold ${log.result === "WON" ? "text-emerald-400" : log.result === "LOST" ? "text-rose-400" : "text-muted-foreground"}`}>{log.pl}</span>
                    <Badge variant="secondary" className={`text-[9px] px-1 ${log.result === "WON" ? "text-emerald-400 bg-emerald-500/10" : log.result === "LOST" ? "text-rose-400 bg-rose-500/10" : "text-muted-foreground"}`}>{log.result}</Badge>
                  </div>
                </div>
                <div className="text-[9px] text-muted-foreground font-mono">Score: {log.score}/100</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
