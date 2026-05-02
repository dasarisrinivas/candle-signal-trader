import { useState, useEffect } from "react";
import {
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Minus,
  Activity,
  Crosshair,
  BarChart2,
  Zap,
  Layers,
  Target,
  Clock
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

type SignalType = "CALL" | "PUT" | "STAY OUT";

type PatternType =
  | "PDH Reclaim"
  | "PDH Rejection"
  | "PDL Bounce"
  | "PDL Breakdown"
  | "ORB Long"
  | "ORB Short"
  | "VWAP Reclaim"
  | "VWAP Rejection"
  | "PMH Resistance"
  | "PML Support"
  | "Gap Fill Long"
  | "Gap Fill Short"
  | "Inside Day — No Edge";

interface PriceLevels {
  pdh: number;
  pdl: number;
  pdc: number;
  pmh: number;
  pml: number;
  orh: number;
  orl: number;
  vwap: number;
  weeklyHigh: number;
  weeklyLow: number;
}

interface Analysis15 {
  score: number;
  vwapRelation: "above" | "below";
  emaAlignment: "bullish" | "bearish" | "mixed";
  structure: "Higher highs & higher lows" | "Lower highs & lower lows" | "Ranging — no trend";
  rsi15: number;
}

interface Analysis5 {
  score: number;
  rsi: number;
  bbState: "Squeeze — breakout pending" | "At upper band — extended" | "At lower band — support" | "Mid-band neutral";
  macd: "Bullish crossover" | "Bearish crossover" | "Zero-line hold bullish" | "Zero-line hold bearish";
  nearLevel: string;
}

interface Analysis1 {
  score: number;
  candlePattern: string;
  volumeState: "Surge above 20-period avg" | "Below avg — weak confirmation" | "Average volume";
  bosConfirmed: boolean;
}

interface TickerData {
  symbol: string;
  price: number;
  changePct: number;
  ivRank: number;
  signal: SignalType;
  strength: number;
  pattern: PatternType;
  triggerLevel: string;
  levels: PriceLevels;
  analysis15: Analysis15;
  analysis5: Analysis5;
  analysis1: Analysis1;
}

interface SignalLog {
  id: string;
  ticker: string;
  type: SignalType;
  pattern: PatternType;
  time: string;
  score: number;
  result: "WON" | "LOST" | "PENDING";
  pl: string;
}

const INITIAL_TICKERS: TickerData[] = [
  {
    symbol: "SPY",
    price: 512.45,
    changePct: 0.45,
    ivRank: 24,
    signal: "CALL",
    strength: 87,
    pattern: "VWAP Reclaim",
    triggerLevel: "VWAP @ $511.20",
    levels: { pdh: 515.20, pdl: 508.30, pdc: 511.80, pmh: 513.10, pml: 510.40, orh: 513.50, orl: 509.80, vwap: 511.20, weeklyHigh: 516.80, weeklyLow: 505.40 },
    analysis15: { score: 84, vwapRelation: "above", emaAlignment: "bullish", structure: "Higher highs & higher lows", rsi15: 58 },
    analysis5: { score: 78, rsi: 61, bbState: "Mid-band neutral", macd: "Zero-line hold bullish", nearLevel: "Testing PMH @ $513.10" },
    analysis1: { score: 82, candlePattern: "Bullish engulfing on VWAP reclaim", volumeState: "Surge above 20-period avg", bosConfirmed: true },
  },
  {
    symbol: "QQQ",
    price: 445.12,
    changePct: 0.82,
    ivRank: 32,
    signal: "CALL",
    strength: 91,
    pattern: "ORB Long",
    triggerLevel: "ORH @ $444.60",
    levels: { pdh: 447.30, pdl: 441.50, pdc: 444.20, pmh: 446.10, pml: 442.80, orh: 444.60, orl: 442.20, vwap: 443.90, weeklyHigh: 449.20, weeklyLow: 438.10 },
    analysis15: { score: 92, vwapRelation: "above", emaAlignment: "bullish", structure: "Higher highs & higher lows", rsi15: 65 },
    analysis5: { score: 88, rsi: 67, bbState: "At upper band — extended", macd: "Bullish crossover", nearLevel: "Push toward PDH @ $447.30" },
    analysis1: { score: 90, candlePattern: "ORH breakout candle — clean close above", volumeState: "Surge above 20-period avg", bosConfirmed: true },
  },
  {
    symbol: "AAPL",
    price: 172.50,
    changePct: -0.15,
    ivRank: 45,
    signal: "STAY OUT",
    strength: 38,
    pattern: "Inside Day — No Edge",
    triggerLevel: "Between PDL $171.40 & PDC $173.80",
    levels: { pdh: 175.20, pdl: 171.40, pdc: 173.80, pmh: 174.10, pml: 172.20, orh: 174.30, orl: 172.10, vwap: 173.20, weeklyHigh: 176.50, weeklyLow: 169.80 },
    analysis15: { score: 42, vwapRelation: "below", emaAlignment: "mixed", structure: "Ranging — no trend", rsi15: 46 },
    analysis5: { score: 38, rsi: 48, bbState: "Mid-band neutral", macd: "Zero-line hold bearish", nearLevel: "Stuck below PDC $173.80 & VWAP $173.20" },
    analysis1: { score: 35, candlePattern: "Doji — indecision, no trade", volumeState: "Below avg — weak confirmation", bosConfirmed: false },
  },
  {
    symbol: "TSLA",
    price: 175.22,
    changePct: -2.30,
    ivRank: 85,
    signal: "PUT",
    strength: 93,
    pattern: "PDL Breakdown",
    triggerLevel: "PDL @ $176.40 broke & retested",
    levels: { pdh: 180.40, pdl: 176.40, pdc: 179.50, pmh: 178.30, pml: 175.80, orh: 177.20, orl: 175.40, vwap: 177.80, weeklyHigh: 182.10, weeklyLow: 172.30 },
    analysis15: { score: 91, vwapRelation: "below", emaAlignment: "bearish", structure: "Lower highs & lower lows", rsi15: 32 },
    analysis5: { score: 89, rsi: 29, bbState: "At lower band — support", macd: "Bearish crossover", nearLevel: "Broke PDL $176.40 — now resistance" },
    analysis1: { score: 94, candlePattern: "Bearish engulfing on PDL retest (retest confirmed)", volumeState: "Surge above 20-period avg", bosConfirmed: true },
  },
  {
    symbol: "NVDA",
    price: 895.10,
    changePct: 1.20,
    ivRank: 65,
    signal: "CALL",
    strength: 94,
    pattern: "PDH Reclaim",
    triggerLevel: "PDH @ $892.30 reclaimed",
    levels: { pdh: 892.30, pdl: 878.50, pdc: 888.70, pmh: 893.50, pml: 882.30, orh: 891.20, orl: 880.40, vwap: 887.60, weeklyHigh: 910.00, weeklyLow: 872.40 },
    analysis15: { score: 95, vwapRelation: "above", emaAlignment: "bullish", structure: "Higher highs & higher lows", rsi15: 71 },
    analysis5: { score: 92, rsi: 69, bbState: "At upper band — extended", macd: "Zero-line hold bullish", nearLevel: "Above PDH $892.30 — new highs attempt" },
    analysis1: { score: 95, candlePattern: "PDH breakout candle — high volume confirmation", volumeState: "Surge above 20-period avg", bosConfirmed: true },
  },
  {
    symbol: "AMZN",
    price: 178.44,
    changePct: 0.10,
    ivRank: 22,
    signal: "STAY OUT",
    strength: 44,
    pattern: "Inside Day — No Edge",
    triggerLevel: "Below VWAP $178.80 & PDC $179.10",
    levels: { pdh: 180.20, pdl: 176.30, pdc: 179.10, pmh: 179.50, pml: 177.80, orh: 179.80, orl: 177.20, vwap: 178.80, weeklyHigh: 181.50, weeklyLow: 174.20 },
    analysis15: { score: 48, vwapRelation: "below", emaAlignment: "mixed", structure: "Ranging — no trend", rsi15: 50 },
    analysis5: { score: 44, rsi: 51, bbState: "Squeeze — breakout pending", macd: "Zero-line hold bearish", nearLevel: "Compression between ORL $177.20 & ORH $179.80" },
    analysis1: { score: 40, candlePattern: "Inside bar — awaiting breakout direction", volumeState: "Below avg — weak confirmation", bosConfirmed: false },
  },
];

const INITIAL_LOGS: SignalLog[] = [
  { id: "1", ticker: "NVDA", type: "CALL", pattern: "PDH Reclaim", time: "10:14 AM", score: 94, result: "WON", pl: "+38%" },
  { id: "2", ticker: "TSLA", type: "PUT", pattern: "PDL Breakdown", time: "09:58 AM", score: 91, result: "WON", pl: "+42%" },
  { id: "3", ticker: "QQQ", type: "CALL", pattern: "ORB Long", time: "09:45 AM", score: 88, result: "WON", pl: "+31%" },
  { id: "4", ticker: "SPY", type: "CALL", pattern: "VWAP Reclaim", time: "09:32 AM", score: 82, result: "LOST", pl: "-19%" },
  { id: "5", ticker: "NVDA", type: "CALL", pattern: "PMH Resistance", time: "09:18 AM", score: 76, result: "WON", pl: "+27%" },
];

function levelColor(type: string) {
  if (type === "pdh" || type === "pdl") return "text-yellow-400";
  if (type === "pdc") return "text-slate-300";
  if (type === "pmh" || type === "pml") return "text-purple-400";
  if (type === "orh" || type === "orl") return "text-orange-400";
  if (type === "vwap") return "text-cyan-400";
  if (type === "weeklyHigh" || type === "weeklyLow") return "text-blue-400";
  return "text-muted-foreground";
}

function levelLabel(type: string) {
  const map: Record<string, string> = {
    pdh: "PDH", pdl: "PDL", pdc: "PDC",
    pmh: "PMH", pml: "PML",
    orh: "ORH", orl: "ORL",
    vwap: "VWAP",
    weeklyHigh: "Wkly Hi", weeklyLow: "Wkly Lo"
  };
  return map[type] || type.toUpperCase();
}

function levelDesc(type: string) {
  const map: Record<string, string> = {
    pdh: "Prev Day High", pdl: "Prev Day Low", pdc: "Prev Day Close",
    pmh: "Pre-Mkt High", pml: "Pre-Mkt Low",
    orh: "Opening Range High", orl: "Opening Range Low",
    vwap: "VWAP",
    weeklyHigh: "Weekly High", weeklyLow: "Weekly Low"
  };
  return map[type] || type;
}

function patternColor(pattern: PatternType) {
  if (pattern.includes("Reclaim") || pattern.includes("Bounce") || pattern.includes("Long") || pattern.includes("Support") || pattern.includes("Fill Long")) return "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
  if (pattern.includes("Rejection") || pattern.includes("Breakdown") || pattern.includes("Short") || pattern.includes("Resistance") || pattern.includes("Fill Short")) return "text-rose-400 bg-rose-500/10 border-rose-500/20";
  return "text-amber-400 bg-amber-500/10 border-amber-500/20";
}

function patternReason(pattern: PatternType): string {
  const map: Record<PatternType, string> = {
    "PDH Reclaim": "Price broke above prior day's high — institutions were defending this level. Reclaim = trapped shorts covering + new longs. High-probability continuation.",
    "PDH Rejection": "Price failed to hold previous day's high. Smart money selling into resistance. Clean short setup targeting PDC and below.",
    "PDL Bounce": "Price tested prior day's low and held. Buyers stepping in at a proven level. Target: VWAP and PDC reclaim.",
    "PDL Breakdown": "Price broke below previous day's low — major support failed. Trapped longs exiting fuel the move. Target: Weekly Low.",
    "ORB Long": "Price broke above the opening range high. First 30 minutes set the battlefield — ORH breakout with volume is one of the cleanest day-trade setups.",
    "ORB Short": "Price broke below the opening range low. ORL breakdown signals bears in control from the open. High-probability put setup.",
    "VWAP Reclaim": "Price dipped below VWAP then reclaimed it. VWAP is the institutional fair value line. Reclaim = buyers re-establishing control intraday.",
    "VWAP Rejection": "Price rallied into VWAP from below and was rejected. Sellers defending fair value. Bearish continuation setup.",
    "PMH Resistance": "Price testing pre-market high. Smart money positioned overnight. If it can't break PMH with volume, puts are the play.",
    "PML Support": "Price holding above pre-market low. Overnight buyers defending. Calls targeting pre-market highs.",
    "Gap Fill Long": "Price gapping up and filling previous day's upper resistance gap. Filling gaps is statistically reliable — bullish continuation.",
    "Gap Fill Short": "Price gapping down into prior support. Gap fills to the downside often accelerate. Puts with PDL as target.",
    "Inside Day — No Edge": "Price is compressed inside prior day's range. No directional edge. Wait for a breakout of PDH or PDL before entering.",
  };
  return map[pattern] || "";
}

export default function Dashboard() {
  const [tickers, setTickers] = useState<TickerData[]>(INITIAL_TICKERS);
  const [selectedTicker, setSelectedTicker] = useState<string>("SPY");
  const [logs, setLogs] = useState<SignalLog[]>(INITIAL_LOGS);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setTickers(prev => prev.map(t => ({
        ...t,
        price: +(t.price + (Math.random() - 0.48) * 0.4).toFixed(2),
        changePct: +(t.changePct + (Math.random() - 0.5) * 0.06).toFixed(2),
        strength: Math.min(100, Math.max(0, Math.floor(t.strength + (Math.random() - 0.5) * 3))),
        levels: {
          ...t.levels,
          vwap: +(t.levels.vwap + (Math.random() - 0.5) * 0.08).toFixed(2),
        }
      })));
      setTick(n => n + 1);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const activeTicker = tickers.find(t => t.symbol === selectedTicker) || tickers[0];

  const getSignalColor = (signal: SignalType) => {
    if (signal === "CALL") return "text-emerald-500 bg-emerald-500/10 border-emerald-500/30";
    if (signal === "PUT") return "text-rose-500 bg-rose-500/10 border-rose-500/30";
    return "text-amber-500 bg-amber-500/10 border-amber-500/30";
  };

  const getSignalBadge = (signal: SignalType) => (
    <Badge variant="outline" className={`font-bold text-xs ${getSignalColor(signal)}`}>{signal}</Badge>
  );

  const levelEntries = Object.entries(activeTicker.levels) as [string, number][];
  const sortedLevels = [...levelEntries].sort((a, b) => b[1] - a[1]);

  const now = new Date();
  const timeStr = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Top Stats Bar */}
      <div className="h-12 border-b border-border bg-card flex items-center px-4 gap-6 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-[10px] uppercase tracking-wider">Win Rate</span>
          <span className="text-emerald-500 font-bold">92.4%</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-[10px] uppercase tracking-wider">Signals</span>
          <span className="font-bold">{14 + Math.floor(tick / 8)}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-[10px] uppercase tracking-wider">P&L Sim</span>
          <span className="text-emerald-500 font-bold">+${(4250 + tick * 12).toLocaleString()}</span>
        </div>
        <div className="flex items-center gap-2 ml-2">
          <span className="text-muted-foreground text-[10px] uppercase tracking-wider">Session</span>
          <span className="font-mono text-xs text-primary">{timeStr}</span>
        </div>
        <div className="ml-auto flex items-center gap-1.5 text-xs">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-muted-foreground uppercase tracking-widest text-[10px]">Market Open</span>
        </div>
      </div>

      <div className="flex-1 flex flex-col xl:flex-row overflow-hidden">
        {/* Watchlist */}
        <div className="w-full xl:w-72 border-r border-border bg-background flex flex-col shrink-0">
          <div className="p-3 border-b border-border">
            <h2 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Watchlist</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {tickers.map(ticker => (
              <button
                key={ticker.symbol}
                onClick={() => setSelectedTicker(ticker.symbol)}
                data-testid={`watchlist-item-${ticker.symbol}`}
                className={`w-full text-left p-3 rounded border transition-all ${
                  selectedTicker === ticker.symbol
                    ? "bg-secondary border-primary/50 shadow-[0_0_12px_rgba(0,200,255,0.08)]"
                    : "bg-card border-border hover:border-primary/30"
                }`}
              >
                <div className="flex justify-between items-center mb-1.5">
                  <span className="font-bold text-base">{ticker.symbol}</span>
                  {getSignalBadge(ticker.signal)}
                </div>
                <div className="flex justify-between items-end">
                  <div>
                    <div className="text-base font-mono">${ticker.price.toFixed(2)}</div>
                    <div className={`text-[11px] flex items-center gap-0.5 ${ticker.changePct >= 0 ? "text-emerald-500" : "text-rose-500"}`}>
                      {ticker.changePct >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                      {Math.abs(ticker.changePct).toFixed(2)}%
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-muted-foreground">IVR {ticker.ivRank}</div>
                    <div className="text-[10px] text-muted-foreground">STR {ticker.strength}</div>
                    <Badge variant="outline" className={`text-[9px] px-1 py-0 mt-0.5 ${patternColor(ticker.pattern)}`}>
                      {ticker.pattern.replace(" — No Edge", "")}
                    </Badge>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Center — Signal Detail */}
        <div className="flex-1 flex flex-col overflow-y-auto bg-background p-4 space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tighter flex items-center gap-3">
                {activeTicker.symbol}
                <span className="text-muted-foreground font-light text-xl">Signal Analysis</span>
              </h1>
              <div className={`text-xs font-mono mt-0.5 ${patternColor(activeTicker.pattern)}`}>
                {activeTicker.triggerLevel}
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-mono font-bold">${activeTicker.price.toFixed(2)}</div>
              <div className={`text-sm flex items-center justify-end gap-1 ${activeTicker.changePct >= 0 ? "text-emerald-500" : "text-rose-500"}`}>
                {activeTicker.changePct >= 0 ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
                {Math.abs(activeTicker.changePct).toFixed(2)}%
              </div>
            </div>
          </div>

          {/* Signal Output Card */}
          <Card className={`border-2 relative overflow-hidden ${
            activeTicker.signal === "CALL" ? "border-emerald-500/50" :
            activeTicker.signal === "PUT" ? "border-rose-500/50" : "border-amber-500/40"
          }`}>
            <div className={`absolute top-0 right-0 w-48 h-48 blur-3xl opacity-10 rounded-full ${
              activeTicker.signal === "CALL" ? "bg-emerald-500" :
              activeTicker.signal === "PUT" ? "bg-rose-500" : "bg-amber-500"
            }`} />
            <CardContent className="p-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                {/* Signal + Pattern */}
                <div>
                  <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1">Active Signal</div>
                  <div className={`text-4xl font-black tracking-tight ${
                    activeTicker.signal === "CALL" ? "text-emerald-500" :
                    activeTicker.signal === "PUT" ? "text-rose-500" : "text-amber-500"
                  }`}>
                    {activeTicker.signal}
                  </div>
                  <Badge variant="outline" className={`mt-2 text-xs font-bold ${patternColor(activeTicker.pattern)}`}>
                    {activeTicker.pattern}
                  </Badge>
                  <div className="mt-2 font-mono text-sm text-muted-foreground">Conf: {activeTicker.strength}/100</div>
                  <Progress
                    value={activeTicker.strength}
                    className={`h-1 mt-1 ${activeTicker.signal === "CALL" ? "[&>div]:bg-emerald-500" : activeTicker.signal === "PUT" ? "[&>div]:bg-rose-500" : "[&>div]:bg-amber-500"}`}
                  />
                </div>

                {/* Pattern Reason */}
                <div className="md:col-span-2 space-y-3">
                  <div className="bg-secondary/40 p-3 rounded border border-border text-xs leading-relaxed text-muted-foreground">
                    <span className="text-foreground font-semibold">Why this signal: </span>
                    {patternReason(activeTicker.pattern)}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-secondary/30 p-3 rounded border border-border">
                      <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Action</div>
                      <div className="text-sm font-semibold">
                        {activeTicker.signal === "CALL" ? "Buy CALL — 0DTE ATM or 1-strike OTM" :
                         activeTicker.signal === "PUT" ? "Buy PUT — 0DTE ATM, stop above trigger level" :
                         "Stand aside — wait for level break"}
                      </div>
                    </div>
                    <div className="bg-secondary/30 p-3 rounded border border-border">
                      <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Risk / Reward</div>
                      <div className="text-sm font-mono">
                        {activeTicker.signal !== "STAY OUT" ? "Target +35-50% / Stop -20%" : "No trade — no risk"}
                      </div>
                    </div>
                    <div className="bg-secondary/30 p-3 rounded border border-border">
                      <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">IV Rank {activeTicker.ivRank}</div>
                      <div className={`text-sm ${activeTicker.ivRank > 70 ? "text-amber-400" : "text-emerald-400"}`}>
                        {activeTicker.ivRank < 30 ? "Low IV — ideal for debit spreads" :
                         activeTicker.ivRank < 60 ? "Moderate IV — buy ATM options" :
                         "High IV — consider spreads over naked options"}
                      </div>
                    </div>
                    <div className="bg-secondary/30 p-3 rounded border border-border">
                      <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Trigger Level</div>
                      <div className={`text-sm font-mono font-bold ${patternColor(activeTicker.pattern)}`}>
                        {activeTicker.triggerLevel}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Key Price Levels + 3-Timeframe Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
            {/* Key Levels Panel */}
            <Card className="bg-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Layers className="h-4 w-4 text-primary" />
                  Key Levels
                </CardTitle>
              </CardHeader>
              <CardContent className="p-3 pt-0 space-y-1">
                {sortedLevels.map(([key, val]) => {
                  const dist = ((activeTicker.price - val) / val * 100);
                  const isNear = Math.abs(dist) < 0.5;
                  const isAbove = activeTicker.price > val;
                  return (
                    <div
                      key={key}
                      className={`flex items-center justify-between px-2 py-1 rounded text-xs ${isNear ? "bg-primary/10 border border-primary/20" : ""}`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={`font-bold w-14 ${levelColor(key)}`}>{levelLabel(key)}</span>
                        <span className="text-muted-foreground text-[10px] hidden sm:block">{levelDesc(key)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-right">
                        <span className="font-mono">${val.toFixed(2)}</span>
                        <span className={`text-[10px] font-mono w-12 text-right ${isAbove ? "text-emerald-500" : "text-rose-500"}`}>
                          {isAbove ? "+" : ""}{dist.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                  );
                })}
                <div className="pt-1 border-t border-border mt-1">
                  <div className="flex gap-2 flex-wrap text-[9px] text-muted-foreground">
                    <span className="text-yellow-400">PDH/PDL</span>
                    <span className="text-purple-400">PMH/PML</span>
                    <span className="text-orange-400">ORH/ORL</span>
                    <span className="text-cyan-400">VWAP</span>
                    <span className="text-blue-400">Wkly</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 15-MIN */}
            <Card className="bg-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" />
                  15-MIN Trend Bias
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted-foreground">Trend Score</span>
                    <span className="font-mono">{activeTicker.analysis15.score}/100</span>
                  </div>
                  <Progress value={activeTicker.analysis15.score} className="h-1" />
                </div>
                <ul className="space-y-2 text-xs">
                  <li className="flex gap-2 items-start">
                    {activeTicker.analysis15.vwapRelation === "above"
                      ? <TrendingUp className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      : <TrendingDown className="h-3.5 w-3.5 text-rose-500 shrink-0 mt-0.5" />}
                    <span>Price <strong>{activeTicker.analysis15.vwapRelation}</strong> VWAP ${activeTicker.levels.vwap.toFixed(2)} — {activeTicker.analysis15.vwapRelation === "above" ? "bullish" : "bearish"} bias</span>
                  </li>
                  <li className="flex gap-2 items-start">
                    <div className={`flex gap-0.5 mt-1 shrink-0`}>
                      {["bg-emerald-500","bg-emerald-500","bg-emerald-500"].map((c, i) => (
                        <div key={i} className={`w-1.5 h-1.5 rounded-full ${activeTicker.analysis15.emaAlignment === "bullish" ? "bg-emerald-500" : activeTicker.analysis15.emaAlignment === "bearish" ? "bg-rose-500" : i === 0 ? "bg-emerald-500" : "bg-rose-500"}`} />
                      ))}
                    </div>
                    <span>EMA 9/21/50 <strong>{activeTicker.analysis15.emaAlignment}</strong> alignment</span>
                  </li>
                  <li className="flex gap-2 items-start">
                    <BarChart2 className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${activeTicker.analysis15.structure.includes("Higher") ? "text-emerald-500" : activeTicker.analysis15.structure.includes("Lower") ? "text-rose-500" : "text-amber-500"}`} />
                    <span>{activeTicker.analysis15.structure}</span>
                  </li>
                  <li className="flex gap-2 items-start">
                    <Target className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${activeTicker.analysis15.rsi15 > 60 ? "text-amber-400" : activeTicker.analysis15.rsi15 < 40 ? "text-amber-400" : "text-emerald-500"}`} />
                    <span>RSI(14): <strong className="font-mono">{activeTicker.analysis15.rsi15}</strong> — {activeTicker.analysis15.rsi15 > 70 ? "overbought caution" : activeTicker.analysis15.rsi15 < 30 ? "oversold" : "healthy"}</span>
                  </li>
                </ul>
              </CardContent>
            </Card>

            {/* 5-MIN */}
            <Card className="bg-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Crosshair className="h-4 w-4 text-primary" />
                  5-MIN Setup
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted-foreground">Setup Score</span>
                    <span className="font-mono">{activeTicker.analysis5.score}/100</span>
                  </div>
                  <Progress value={activeTicker.analysis5.score} className="h-1" />
                </div>
                <ul className="space-y-2 text-xs">
                  <li className="flex gap-2 items-start">
                    <AlertTriangle className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${activeTicker.analysis5.rsi > 65 || activeTicker.analysis5.rsi < 35 ? "text-amber-400" : "text-emerald-500"}`} />
                    <span>RSI(14): <strong className="font-mono">{activeTicker.analysis5.rsi}</strong> — {activeTicker.analysis5.rsi > 70 ? "overbought" : activeTicker.analysis5.rsi < 30 ? "oversold" : activeTicker.analysis5.rsi > 60 ? "approaching OB" : "neutral"}</span>
                  </li>
                  <li className="flex gap-2 items-start">
                    <Minus className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                    <span>BB: {activeTicker.analysis5.bbState}</span>
                  </li>
                  <li className="flex gap-2 items-start">
                    {activeTicker.analysis5.macd.includes("Bullish")
                      ? <TrendingUp className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      : <TrendingDown className="h-3.5 w-3.5 text-rose-500 shrink-0 mt-0.5" />}
                    <span>MACD: {activeTicker.analysis5.macd}</span>
                  </li>
                  <li className="flex gap-2 items-start">
                    <Layers className="h-3.5 w-3.5 text-cyan-400 shrink-0 mt-0.5" />
                    <span className="text-cyan-300/80">{activeTicker.analysis5.nearLevel}</span>
                  </li>
                </ul>
              </CardContent>
            </Card>

            {/* 1-MIN */}
            <Card className="bg-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Zap className="h-4 w-4 text-primary" />
                  1-MIN Trigger
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted-foreground">Trigger Score</span>
                    <span className="font-mono">{activeTicker.analysis1.score}/100</span>
                  </div>
                  <Progress value={activeTicker.analysis1.score} className="h-1" />
                </div>
                <ul className="space-y-2 text-xs">
                  <li className="flex gap-2 items-start">
                    {activeTicker.signal !== "PUT"
                      ? <TrendingUp className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      : <TrendingDown className="h-3.5 w-3.5 text-rose-500 shrink-0 mt-0.5" />}
                    <span>{activeTicker.analysis1.candlePattern}</span>
                  </li>
                  <li className="flex gap-2 items-start">
                    <Activity className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${activeTicker.analysis1.volumeState.includes("Surge") ? "text-emerald-500" : "text-amber-400"}`} />
                    <span>{activeTicker.analysis1.volumeState}</span>
                  </li>
                  <li className="flex gap-2 items-start">
                    <Crosshair className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${activeTicker.analysis1.bosConfirmed ? "text-emerald-500" : "text-amber-400"}`} />
                    <span>{activeTicker.analysis1.bosConfirmed ? "Break of Structure confirmed" : "Watching for BoS — not yet triggered"}</span>
                  </li>
                  <li className="flex gap-2 items-start">
                    <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                    <span className="text-muted-foreground">Wait for candle close before entry</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Right — Live Feed */}
        <div className="w-full xl:w-64 border-l border-border bg-card flex flex-col shrink-0">
          <div className="p-3 border-b border-border flex justify-between items-center">
            <h2 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Live Feed</h2>
            <div className="flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] text-muted-foreground">30m</span>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {logs.map((log) => (
              <div key={log.id} className="p-2.5 bg-background border border-border rounded flex flex-col gap-1.5">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-sm">{log.ticker}</span>
                  <span className="text-[10px] text-muted-foreground font-mono">{log.time}</span>
                </div>
                <Badge variant="outline" className={`text-[9px] w-fit px-1 ${patternColor(log.pattern)}`}>
                  {log.pattern}
                </Badge>
                <div className="flex justify-between items-center">
                  {getSignalBadge(log.type)}
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[10px] font-mono font-bold ${log.result === "WON" ? "text-emerald-500" : log.result === "LOST" ? "text-rose-500" : "text-muted-foreground"}`}>
                      {log.pl}
                    </span>
                    <Badge variant="secondary" className={`text-[9px] px-1 ${
                      log.result === "WON" ? "text-emerald-500 bg-emerald-500/10" :
                      log.result === "LOST" ? "text-rose-500 bg-rose-500/10" : "text-muted-foreground"
                    }`}>
                      {log.result}
                    </Badge>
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
