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
  Zap
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

// Mock Data Types
type SignalType = "CALL" | "PUT" | "STAY OUT";

interface TickerData {
  symbol: string;
  price: number;
  changePct: number;
  ivRank: number;
  signal: SignalType;
  strength: number;
}

interface SignalLog {
  id: string;
  ticker: string;
  type: SignalType;
  time: string;
  result: "WON" | "LOST" | "PENDING";
}

const INITIAL_TICKERS: TickerData[] = [
  { symbol: "SPY", price: 512.45, changePct: 0.45, ivRank: 24, signal: "CALL", strength: 85 },
  { symbol: "QQQ", price: 445.12, changePct: 0.82, ivRank: 32, signal: "CALL", strength: 72 },
  { symbol: "AAPL", price: 172.50, changePct: -0.15, ivRank: 45, signal: "STAY OUT", strength: 40 },
  { symbol: "TSLA", price: 175.22, changePct: -2.3, ivRank: 85, signal: "PUT", strength: 92 },
  { symbol: "NVDA", price: 895.10, changePct: 1.2, ivRank: 65, signal: "CALL", strength: 88 },
  { symbol: "AMZN", price: 178.44, changePct: 0.1, ivRank: 22, signal: "STAY OUT", strength: 55 },
];

const INITIAL_LOGS: SignalLog[] = [
  { id: "1", ticker: "NVDA", type: "CALL", time: "10:14 AM", result: "WON" },
  { id: "2", ticker: "TSLA", type: "PUT", time: "09:45 AM", result: "WON" },
  { id: "3", ticker: "SPY", type: "CALL", time: "09:32 AM", result: "LOST" },
  { id: "4", ticker: "QQQ", type: "CALL", time: "09:30 AM", result: "WON" },
];

export default function Dashboard() {
  const [tickers, setTickers] = useState<TickerData[]>(INITIAL_TICKERS);
  const [selectedTicker, setSelectedTicker] = useState<string>("SPY");
  const [logs, setLogs] = useState<SignalLog[]>(INITIAL_LOGS);
  
  // Simulate live data
  useEffect(() => {
    const interval = setInterval(() => {
      setTickers(prev => prev.map(t => ({
        ...t,
        price: +(t.price + (Math.random() - 0.5)).toFixed(2),
        changePct: +(t.changePct + (Math.random() - 0.5) * 0.1).toFixed(2),
        // Occasionally flip signals randomly for simulation
        strength: Math.min(100, Math.max(0, Math.floor(t.strength + (Math.random() - 0.5) * 5)))
      })));
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const activeTicker = tickers.find(t => t.symbol === selectedTicker) || tickers[0];

  const getSignalColor = (signal: SignalType) => {
    switch (signal) {
      case "CALL": return "text-emerald-500 bg-emerald-500/10 border-emerald-500/20";
      case "PUT": return "text-rose-500 bg-rose-500/10 border-rose-500/20";
      default: return "text-amber-500 bg-amber-500/10 border-amber-500/20";
    }
  };

  const getSignalBadge = (signal: SignalType) => {
    return (
      <Badge variant="outline" className={`font-bold ${getSignalColor(signal)}`}>
        {signal}
      </Badge>
    );
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Top Stats Bar */}
      <div className="h-14 border-b border-border bg-card flex items-center px-6 gap-8 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-xs uppercase tracking-wider">Today's Win Rate</span>
          <span className="text-emerald-500 font-bold text-lg">92.4%</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-xs uppercase tracking-wider">Total Signals</span>
          <span className="text-foreground font-bold text-lg">14</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-xs uppercase tracking-wider">P&L Sim</span>
          <span className="text-emerald-500 font-bold text-lg">+$4,250.00</span>
        </div>
        <div className="ml-auto flex items-center gap-2 text-xs">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-muted-foreground uppercase tracking-widest">Live Feed</span>
        </div>
      </div>

      <div className="flex-1 flex flex-col xl:flex-row overflow-hidden">
        {/* Watchlist Panel (Left) */}
        <div className="w-full xl:w-80 border-r border-border bg-background flex flex-col shrink-0">
          <div className="p-4 border-b border-border">
            <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-widest">Watchlist</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {tickers.map(ticker => (
              <button
                key={ticker.symbol}
                onClick={() => setSelectedTicker(ticker.symbol)}
                className={`w-full text-left p-3 rounded-md border transition-all ${
                  selectedTicker === ticker.symbol 
                    ? "bg-secondary border-primary/50 shadow-[0_0_10px_rgba(0,200,255,0.1)]" 
                    : "bg-card border-border hover:border-primary/30"
                }`}
                data-testid={`watchlist-item-${ticker.symbol}`}
              >
                <div className="flex justify-between items-center mb-2">
                  <span className="font-bold text-lg">{ticker.symbol}</span>
                  {getSignalBadge(ticker.signal)}
                </div>
                <div className="flex justify-between items-end">
                  <div>
                    <div className="text-xl font-mono">${ticker.price.toFixed(2)}</div>
                    <div className={`text-xs flex items-center gap-1 ${ticker.changePct >= 0 ? "text-emerald-500" : "text-rose-500"}`}>
                      {ticker.changePct >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                      {Math.abs(ticker.changePct).toFixed(2)}%
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">IVR {ticker.ivRank}</div>
                    <div className="text-xs text-muted-foreground">STR {ticker.strength}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Center Panel - Signal Detail */}
        <div className="flex-1 flex flex-col overflow-y-auto bg-background p-4 md:p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="text-3xl md:text-4xl font-bold tracking-tighter flex items-center gap-4">
              {activeTicker.symbol}
              <span className="text-muted-foreground font-light text-2xl">| Analysis</span>
            </h1>
            <div className="text-right">
              <div className="text-3xl font-mono font-bold">${activeTicker.price.toFixed(2)}</div>
              <div className="text-sm text-muted-foreground">Current Price</div>
            </div>
          </div>

          {/* Prominent Signal Output */}
          <Card className={`border-2 ${activeTicker.signal === 'CALL' ? 'border-emerald-500/50' : activeTicker.signal === 'PUT' ? 'border-rose-500/50' : 'border-amber-500/50'} shadow-lg relative overflow-hidden`}>
            <div className={`absolute top-0 right-0 w-32 h-32 blur-3xl opacity-20 rounded-full ${activeTicker.signal === 'CALL' ? 'bg-emerald-500' : activeTicker.signal === 'PUT' ? 'bg-rose-500' : 'bg-amber-500'}`} />
            <CardContent className="p-6 md:p-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-center">
                <div className="text-center md:text-left">
                  <div className="text-sm text-muted-foreground uppercase tracking-widest mb-2">Current Signal</div>
                  <div className={`text-5xl font-black tracking-tighter ${activeTicker.signal === 'CALL' ? 'text-emerald-500' : activeTicker.signal === 'PUT' ? 'text-rose-500' : 'text-amber-500'}`}>
                    {activeTicker.signal}
                  </div>
                  <div className="text-xl mt-2 font-mono">Conf: {activeTicker.strength}/100</div>
                </div>
                
                <div className="col-span-1 md:col-span-2 space-y-4">
                  <div className="bg-secondary/50 p-4 rounded-lg border border-border">
                    <div className="text-xs text-primary uppercase tracking-widest mb-1 font-bold">Action</div>
                    <div className="text-lg">
                      {activeTicker.signal === 'CALL' ? "Buy CALL — 0DTE ATM strike" : 
                       activeTicker.signal === 'PUT' ? "Buy PUT — nearest support as stop" : 
                       "Wait for setup confirmation — Choppy action"}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-secondary/30 p-3 rounded border border-border">
                      <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Risk/Reward</div>
                      <div className="text-sm font-mono">Target: +40% / Stop: -20%</div>
                    </div>
                    <div className="bg-secondary/30 p-3 rounded border border-border">
                      <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Implied Vol</div>
                      <div className="text-sm font-mono">IV Rank {activeTicker.ivRank} — {activeTicker.ivRank < 30 ? "Ideal for buying" : "Premium is expensive"}</div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Timeframes Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 15-MIN */}
            <Card className="bg-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" />
                  15-MIN TREND
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted-foreground">Trend Score</span>
                    <span className="font-mono">82/100</span>
                  </div>
                  <Progress value={82} className="h-1 bg-secondary" />
                </div>
                <ul className="space-y-3 text-sm">
                  <li className="flex gap-2">
                    <TrendingUp className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Price above VWAP — bullish bias</span>
                  </li>
                  <li className="flex gap-2">
                    <div className="flex gap-1 mt-1 shrink-0">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    </div>
                    <span>EMA 9/21/50 stacked bullishly</span>
                  </li>
                  <li className="flex gap-2">
                    <BarChart2 className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Higher highs & higher lows</span>
                  </li>
                </ul>
              </CardContent>
            </Card>

            {/* 5-MIN */}
            <Card className="bg-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Crosshair className="h-4 w-4 text-primary" />
                  5-MIN SETUP
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted-foreground">Setup Score</span>
                    <span className="font-mono">75/100</span>
                  </div>
                  <Progress value={75} className="h-1 bg-secondary" />
                </div>
                <ul className="space-y-3 text-sm">
                  <li className="flex gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                    <span>RSI: 68.4 (Approaching Overbought)</span>
                  </li>
                  <li className="flex gap-2">
                    <Minus className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span>BB: Squeeze detected — breakout pending</span>
                  </li>
                  <li className="flex gap-2">
                    <TrendingUp className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>MACD: Bullish crossover confirmed</span>
                  </li>
                </ul>
              </CardContent>
            </Card>

            {/* 1-MIN */}
            <Card className="bg-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Zap className="h-4 w-4 text-primary" />
                  1-MIN TRIGGER
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted-foreground">Trigger Score</span>
                    <span className="font-mono">{activeTicker.strength}/100</span>
                  </div>
                  <Progress value={activeTicker.strength} className="h-1 bg-secondary" />
                </div>
                <ul className="space-y-3 text-sm">
                  <li className="flex gap-2">
                    <TrendingUp className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Pattern: Bullish engulfing</span>
                  </li>
                  <li className="flex gap-2">
                    <Activity className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Volume: Surge above 20-period avg</span>
                  </li>
                  <li className="flex gap-2">
                    <Crosshair className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>1min BoS (Break of Structure) confirmed</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Right Panel - Signal Feed */}
        <div className="w-full xl:w-72 border-l border-border bg-card flex flex-col shrink-0">
          <div className="p-4 border-b border-border flex justify-between items-center">
            <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-widest">Live Feed</h2>
            <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/20">30m Window</Badge>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {logs.map((log) => (
              <div key={log.id} className="p-3 bg-background border border-border rounded-md flex flex-col gap-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold">{log.ticker}</span>
                  <span className="text-xs text-muted-foreground font-mono">{log.time}</span>
                </div>
                <div className="flex justify-between items-center">
                  {getSignalBadge(log.type)}
                  <Badge variant="secondary" className={
                    log.result === 'WON' ? 'text-emerald-500 bg-emerald-500/10' : 
                    log.result === 'LOST' ? 'text-rose-500 bg-rose-500/10' : 
                    'text-muted-foreground'
                  }>
                    {log.result}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
