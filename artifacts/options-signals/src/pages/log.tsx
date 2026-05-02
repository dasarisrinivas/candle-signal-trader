import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, LineChart, Line, ReferenceLine } from "recharts";
import { AlertTriangle, TrendingDown } from "lucide-react";

type SignalType = "CALL" | "PUT";
type PatternType =
  | "PDH Reclaim" | "PDH Rejection"
  | "PDL Bounce" | "PDL Breakdown"
  | "ORB Long" | "ORB Short"
  | "VWAP Reclaim" | "VWAP Rejection"
  | "PMH Resistance" | "PML Support"
  | "Gap Fill Long" | "Gap Fill Short";

// ── Realistic pattern win rates ────────────────────────────────────────────
const PATTERN_WIN_RATE: Record<PatternType, number> = {
  "PDH Reclaim":82,"PDH Rejection":78,"PDL Bounce":76,"PDL Breakdown":80,
  "ORB Long":79,"ORB Short":76,"VWAP Reclaim":72,"VWAP Rejection":70,
  "PMH Resistance":74,"PML Support":72,"Gap Fill Long":74,"Gap Fill Short":71,
};

// ── Round-trip transaction cost by ticker (bid-ask × 2 + commission) ──────
// This is what you actually pay per contract to get in AND out.
// These materially reduce your net P&L — never ignore them.
const ROUND_TRIP_COST_PCT: Record<string, number> = {
  SPY:  4.8,   // $0.05 spread × 2 = $10, ~4.8% on $210 premium
  QQQ:  5.9,   // $0.07 spread × 2 = $14, ~5.9% on $240 premium
  AAPL: 9.5,   // $0.12 spread × 2 = $24, ~9.5% on $145 premium (illiquid single-stock)
  TSLA: 8.8,   // $0.22 spread × 2 = $44, ~8.8% on $350 premium
  NVDA: 7.2,   // $0.28 spread × 2 = $56, ~7.2% on $820 premium (high $ but better %)
  AMZN: 10.3,  // $0.10 spread × 2 = $20, ~10.3% on $130 premium
};

interface TradeRow {
  id: string; time: string; ticker: string; type: SignalType; pattern: PatternType;
  score: number; entry: string; exit: string; result: "WIN" | "LOSS"; pl: number;
  netPl: number;    // pl after round-trip bid-ask + commission
  holdMin: number; exitReason: "Target" | "Stop" | "Time Exit";
  mae: number; mfe: number;
}

const PATTERNS: PatternType[] = [
  "PDH Reclaim","PDL Breakdown","ORB Long","VWAP Reclaim",
  "PDH Rejection","PDL Bounce","ORB Short","VWAP Rejection",
  "PMH Resistance","PML Support","Gap Fill Long","Gap Fill Short"
];

function patternSignal(p: PatternType): SignalType {
  return ["PDH Reclaim","PDL Bounce","ORB Long","VWAP Reclaim","PML Support","Gap Fill Long"].includes(p) ? "CALL" : "PUT";
}
function patternColor(p: PatternType) {
  const bull = ["PDH Reclaim","PDL Bounce","ORB Long","VWAP Reclaim","PML Support","Gap Fill Long"];
  return bull.includes(p)
    ? "text-emerald-400 border-emerald-500/20 bg-emerald-500/10"
    : "text-rose-400 border-rose-500/20 bg-rose-500/10";
}

// ── Realistic 30-trade history with net P&L after all costs ───────────────
function buildHistory(): TradeRow[] {
  const times = [
    "09:47","09:53","10:02","10:08","10:15","10:21","10:28","10:34","10:41","10:47",
    "10:55","11:03","11:10","11:18","11:24","11:30","11:38","11:44","11:52","12:01",
    "12:08","12:15","12:22","12:30","12:38","12:45","13:02","13:10","13:18","13:25"
  ];
  const patterns: PatternType[] = [
    "PDH Reclaim","ORB Long","PDL Breakdown","VWAP Reclaim","PDH Rejection",
    "PDL Bounce","ORB Short","PMH Resistance","PDH Reclaim","VWAP Rejection",
    "PDL Breakdown","PML Support","ORB Long","PDH Reclaim","PDL Breakdown",
    "VWAP Reclaim","Gap Fill Long","PDH Rejection","ORB Short","PDL Bounce",
    "PDH Reclaim","VWAP Rejection","PMH Resistance","ORB Long","PDL Breakdown",
    "PDH Reclaim","VWAP Reclaim","Gap Fill Short","PDL Breakdown","ORB Long",
  ];
  const tks = ["NVDA","QQQ","TSLA","SPY","TSLA","QQQ","AAPL","NVDA","SPY","QQQ",
               "TSLA","AMZN","QQQ","NVDA","TSLA","SPY","QQQ","AAPL","TSLA","NVDA",
               "SPY","QQQ","NVDA","QQQ","TSLA","NVDA","SPY","QQQ","TSLA","NVDA"];
  const holds = [22,15,31,18,12,24,19,8,35,14,27,16,22,41,18,9,28,13,21,38,17,12,25,33,16,45,20,11,29,36];
  const exits: ("Target"|"Stop"|"Time Exit")[] = [
    "Target","Target","Target","Stop","Stop","Target","Target","Stop","Target","Stop",
    "Target","Target","Target","Target","Stop","Stop","Target","Stop","Target","Target",
    "Target","Stop","Target","Target","Target","Target","Target","Stop","Target","Target"
  ];

  return Array.from({ length: 30 }, (_, i) => {
    const p = patterns[i];
    const isWin = exits[i] === "Target";
    const grossPl = isWin
      ? Math.round(25 + ((i * 7 + 3) % 5) * 4)   // +25 to +41%
      : -Math.round(15 + (i % 4) * 2);             // -15 to -21%
    const rtCost = ROUND_TRIP_COST_PCT[tks[i]] ?? 6.5;
    // Net P&L: deduct round-trip transaction cost from gross
    // On a win: netPl = grossPl - rtCost
    // On a loss: netPl = grossPl - rtCost (worse — you also paid the spread to exit)
    const netPl = Math.round((grossPl - rtCost) * 10) / 10;
    const entry = +(1.80 + (i % 5) * 0.42).toFixed(2);
    const exit = +(entry * (1 + grossPl / 100)).toFixed(2);
    const score = Math.min(95, Math.max(68, 72 + (i % 4) * 5 + (isWin ? 2 : -4)));
    const mae = isWin ? Math.round(5 + (i % 3) * 3) : Math.round(18 + (i % 4) * 2);
    const mfe = isWin ? Math.round(grossPl + (i % 3) * 5) : Math.round(8 + (i % 3) * 3);
    return {
      id: `t${i}`, time: times[i], ticker: tks[i], type: patternSignal(p), pattern: p,
      score, entry: `$${entry}`, exit: `$${exit.toFixed(2)}`,
      result: isWin ? "WIN" : "LOSS", pl: grossPl, netPl,
      holdMin: holds[i], exitReason: exits[i], mae, mfe,
    };
  });
}

const HISTORY = buildHistory();

// ── Gross stats ────────────────────────────────────────────────────────────
const wins = HISTORY.filter(r => r.result === "WIN");
const losses = HISTORY.filter(r => r.result === "LOSS");
const winRate = ((wins.length / HISTORY.length) * 100).toFixed(1);
const avgWin = (wins.reduce((s, r) => s + r.pl, 0) / wins.length).toFixed(1);
const avgLoss = (losses.reduce((s, r) => s + r.pl, 0) / losses.length).toFixed(1);
const profitFactor = (
  wins.reduce((s, r) => s + r.pl, 0) /
  Math.abs(losses.reduce((s, r) => s + r.pl, 0))
).toFixed(2);

// ── Net stats (what you actually keep after costs) ─────────────────────────
const netWins = HISTORY.filter(r => r.netPl > 0);
const netLosses = HISTORY.filter(r => r.netPl <= 0);
const netAvgWin = (netWins.reduce((s, r) => s + r.netPl, 0) / Math.max(netWins.length, 1)).toFixed(1);
const netAvgLoss = (netLosses.reduce((s, r) => s + r.netPl, 0) / Math.max(netLosses.length, 1)).toFixed(1);
const netWinRate = ((netWins.length / HISTORY.length) * 100).toFixed(1);
const netProfitFactor = netLosses.length > 0 ? (
  netWins.reduce((s, r) => s + r.netPl, 0) /
  Math.abs(netLosses.reduce((s, r) => s + r.netPl, 0))
).toFixed(2) : "∞";
const avgMAE = (wins.reduce((s, r) => s + r.mae, 0) / wins.length).toFixed(1);
const avgHoldWin = Math.round(wins.reduce((s, r) => s + r.holdMin, 0) / wins.length);

// ── Charts ─────────────────────────────────────────────────────────────────
const PATTERN_CHART = [
  { name:"PDH Rcl",  wins:7, losses:2 },
  { name:"PDL Brkdn",wins:6, losses:1 },
  { name:"ORB Long", wins:5, losses:2 },
  { name:"VWAP Rcl", wins:4, losses:2 },
  { name:"PDH Rej",  wins:3, losses:1 },
  { name:"PDL Bnc",  wins:3, losses:1 },
];
const TICKER_CHART = [
  { name:"NVDA", wins:7, losses:2 },
  { name:"QQQ",  wins:6, losses:2 },
  { name:"TSLA", wins:5, losses:3 },
  { name:"SPY",  wins:4, losses:1 },
  { name:"AAPL", wins:2, losses:1 },
  { name:"AMZN", wins:1, losses:0 },
];

// Both gross and net cumulative curves — the gap between them is transaction cost drag
const EQUITY_CURVE = HISTORY.map((r, i) => ({
  trade: i + 1,
  gross: HISTORY.slice(0, i + 1).reduce((s, x) => s + x.pl, 0),
  net:   HISTORY.slice(0, i + 1).reduce((s, x) => s + x.netPl, 0),
}));

type FilterType = "ALL" | PatternType;
type ChartView = "equity" | "pattern" | "ticker";

export default function Log() {
  const [filter, setFilter] = useState<FilterType>("ALL");
  const [chartView, setChartView] = useState<ChartView>("equity");
  const [sortCol, setSortCol] = useState<"time" | "pl" | "score">("time");
  const [showNet, setShowNet] = useState(true);

  const filtered = (filter === "ALL" ? HISTORY : HISTORY.filter(r => r.pattern === filter))
    .sort((a, b) => sortCol === "pl" ? b.pl - a.pl : sortCol === "score" ? b.score - a.score : 0);

  const chartData = chartView === "pattern" ? PATTERN_CHART : chartView === "ticker" ? TICKER_CHART : EQUITY_CURVE;

  return (
    <div className="p-4 flex flex-col h-full overflow-hidden space-y-3">
      <div className="flex justify-between items-end shrink-0 flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tighter text-primary">Signal History</h1>
          <p className="text-muted-foreground text-sm">30-trade log — gross vs net P&L after round-trip transaction costs</p>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-amber-400 bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded">
          <AlertTriangle className="h-3 w-3 shrink-0" />
          Target: 70%+ win rate, 2.0+ profit factor NET of all costs
        </div>
      </div>

      {/* Gross vs Net comparison banner */}
      <div className="bg-secondary/30 border border-border rounded p-3 shrink-0">
        <div className="flex items-center gap-2 mb-2">
          <TrendingDown className="h-3.5 w-3.5 text-amber-400" />
          <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">Transaction Cost Reality Check</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-[10px]">
          <div>
            <div className="text-muted-foreground mb-0.5">Gross Win Rate</div>
            <div className="font-mono font-bold text-emerald-400">{winRate}%</div>
            <div className="text-muted-foreground/60 text-[9px]">Before costs</div>
          </div>
          <div>
            <div className="text-muted-foreground mb-0.5">Net Win Rate</div>
            <div className={`font-mono font-bold ${parseFloat(netWinRate)>=70?"text-emerald-400":"text-amber-400"}`}>{netWinRate}%</div>
            <div className="text-muted-foreground/60 text-[9px]">After bid-ask + commission</div>
          </div>
          <div>
            <div className="text-muted-foreground mb-0.5">Gross Profit Factor</div>
            <div className="font-mono font-bold text-emerald-400">{profitFactor}</div>
            <div className="text-muted-foreground/60 text-[9px]">What it looks like on paper</div>
          </div>
          <div>
            <div className="text-muted-foreground mb-0.5">Net Profit Factor</div>
            <div className={`font-mono font-bold ${parseFloat(netProfitFactor as string)>=2?"text-emerald-400":parseFloat(netProfitFactor as string)>=1.5?"text-amber-400":"text-rose-500"}`}>{netProfitFactor}</div>
            <div className="text-muted-foreground/60 text-[9px]">What you actually keep</div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 shrink-0">
        <Card className="bg-card">
          <CardContent className="p-3">
            <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1">Net Win Rate</div>
            <div className={`text-2xl font-bold font-mono ${parseFloat(netWinRate)>=70?"text-emerald-500":"text-amber-400"}`}>{netWinRate}%</div>
            <div className="text-[10px] text-muted-foreground">{netWins.length} net wins / {netLosses.length} net losses</div>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardContent className="p-3">
            <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1">Net Win / Loss</div>
            <div className="flex items-baseline gap-1">
              <span className="text-xl font-bold text-emerald-500 font-mono">+{netAvgWin}%</span>
              <span className="text-sm text-rose-500 font-mono">{netAvgLoss}%</span>
            </div>
            <div className="text-[10px] text-muted-foreground">
              Gross: +{avgWin}% / {avgLoss}% | {(parseFloat(netAvgWin)/Math.abs(parseFloat(netAvgLoss))).toFixed(2)}:1 R/R
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardContent className="p-3">
            <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1">Net Profit Factor</div>
            <div className={`text-2xl font-bold font-mono ${parseFloat(netProfitFactor as string)>=2?"text-emerald-500":parseFloat(netProfitFactor as string)>=1.5?"text-amber-400":"text-rose-500"}`}>{netProfitFactor}</div>
            <div className="text-[10px] text-muted-foreground">Gross: {profitFactor} | Δ = cost drag</div>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardContent className="p-3">
            <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1">Avg MAE (Winners)</div>
            <div className="text-2xl font-bold text-cyan-400 font-mono">{avgMAE}%</div>
            <div className="text-[10px] text-muted-foreground">Avg hold {avgHoldWin}m on wins</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 flex-1 overflow-hidden min-h-0">
        {/* Trade Log Table */}
        <Card className="lg:col-span-2 bg-card flex flex-col overflow-hidden">
          <CardHeader className="pb-2 border-b border-border shrink-0 p-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <CardTitle className="text-sm">Trade Log</CardTitle>
              <div className="flex gap-2 items-center">
                <button onClick={() => setShowNet(n => !n)}
                  className={`text-[9px] px-2 py-1 rounded border transition-all ${showNet?"bg-primary/20 border-primary/40 text-primary":"border-border text-muted-foreground"}`}>
                  {showNet?"Net P&L":"Gross P&L"}
                </button>
                <select data-testid="filter-pattern" className="text-xs bg-secondary border border-border rounded px-2 py-1 text-foreground" value={filter} onChange={e=>setFilter(e.target.value as FilterType)}>
                  <option value="ALL">All Patterns</option>
                  {PATTERNS.map(p=><option key={p} value={p}>{p}</option>)}
                </select>
                <select className="text-xs bg-secondary border border-border rounded px-2 py-1 text-foreground" value={sortCol} onChange={e=>setSortCol(e.target.value as "time"|"pl"|"score")}>
                  <option value="time">Time</option>
                  <option value="pl">Gross P&L</option>
                  <option value="score">Score</option>
                </select>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0 overflow-y-auto flex-1">
            <Table>
              <TableHeader className="bg-secondary/50 sticky top-0 z-10">
                <TableRow className="border-border">
                  <TableHead className="text-[9px] font-bold uppercase w-14">Time</TableHead>
                  <TableHead className="text-[9px] font-bold uppercase">Ticker</TableHead>
                  <TableHead className="text-[9px] font-bold uppercase">Pattern</TableHead>
                  <TableHead className="text-[9px] font-bold uppercase">Score</TableHead>
                  <TableHead className="text-[9px] font-bold uppercase">Exit</TableHead>
                  <TableHead className="text-[9px] font-bold uppercase">Hold</TableHead>
                  <TableHead className="text-[9px] font-bold uppercase">MAE</TableHead>
                  <TableHead className="text-[9px] font-bold uppercase text-right">Gross</TableHead>
                  <TableHead className="text-[9px] font-bold uppercase text-right text-amber-400">Net</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map(row => {
                  const displayPl = showNet ? row.netPl : row.pl;
                  return (
                    <TableRow key={row.id} data-testid={`log-row-${row.id}`} className="border-border/50 hover:bg-secondary/30">
                      <TableCell className="font-mono text-[9px] text-muted-foreground py-1.5">{row.time}</TableCell>
                      <TableCell className="font-bold text-xs py-1.5">{row.ticker}</TableCell>
                      <TableCell className="py-1.5">
                        <Badge variant="outline" className={`text-[8px] px-1 py-0 ${patternColor(row.pattern)}`}>{row.pattern}</Badge>
                      </TableCell>
                      <TableCell className="font-mono text-[10px] py-1.5">{row.score}</TableCell>
                      <TableCell className="py-1.5">
                        <Badge variant="secondary" className={`text-[8px] px-1 ${row.exitReason==="Target"?"bg-emerald-500/10 text-emerald-400":row.exitReason==="Stop"?"bg-rose-500/10 text-rose-400":"bg-amber-500/10 text-amber-400"}`}>
                          {row.exitReason}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-[9px] text-muted-foreground py-1.5">{row.holdMin}m</TableCell>
                      <TableCell className="font-mono text-[9px] text-amber-400/80 py-1.5">-{row.mae}%</TableCell>
                      <TableCell className={`text-right font-mono text-[10px] py-1.5 ${row.pl>0?"text-emerald-400/70":"text-rose-400/70"}`}>
                        {row.pl>0?"+":""}{row.pl}%
                      </TableCell>
                      <TableCell className={`text-right font-mono text-xs font-bold py-1.5 ${displayPl>0?"text-emerald-400":displayPl>-5?"text-amber-400":"text-rose-400"}`}>
                        {row.netPl>0?"+":""}{row.netPl}%
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Charts + Leaderboard */}
        <div className="flex flex-col gap-3 overflow-hidden">
          <Card className="bg-card flex flex-col flex-1 overflow-hidden min-h-0">
            <CardHeader className="pb-2 border-b border-border shrink-0 p-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">Performance</CardTitle>
                <div className="flex gap-1">
                  {(["equity","pattern","ticker"] as ChartView[]).map(v=>(
                    <button key={v} data-testid={`chart-${v}`} onClick={()=>setChartView(v)}
                      className={`text-[9px] px-1.5 py-1 rounded border transition-all ${chartView===v?"bg-primary/20 border-primary/40 text-primary":"border-border text-muted-foreground hover:border-primary/30"}`}>
                      {v==="equity"?"Equity":v==="pattern"?"Pattern":"Ticker"}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-2 flex-1 min-h-0">
              <ResponsiveContainer width="100%" height="100%">
                {chartView === "equity" ? (
                  <LineChart data={EQUITY_CURVE} margin={{top:5,right:5,left:-25,bottom:5}}>
                    <XAxis dataKey="trade" stroke="hsl(var(--muted-foreground))" fontSize={9} tickLine={false} axisLine={false}/>
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={9} tickLine={false} axisLine={false}/>
                    <Tooltip contentStyle={{backgroundColor:"hsl(var(--card))",borderColor:"hsl(var(--border))",borderRadius:"4px",fontSize:"10px"}} formatter={(v: number, name: string)=>[`${v.toFixed(0)}%`, name==="gross"?"Gross P&L":"Net P&L"]}/>
                    <ReferenceLine y={0} stroke="hsl(var(--border))" strokeDasharray="3 3"/>
                    <Line type="monotone" dataKey="gross" stroke="hsl(150 60% 40%)" strokeWidth={1.5} dot={false} strokeDasharray="4 2" name="gross"/>
                    <Line type="monotone" dataKey="net" stroke="hsl(150 70% 55%)" strokeWidth={2} dot={false} name="net"/>
                  </LineChart>
                ) : (
                  <BarChart data={chartData} margin={{top:5,right:5,left:-25,bottom:28}}>
                    <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={8} tickLine={false} axisLine={false} angle={-35} textAnchor="end" interval={0}/>
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={9} tickLine={false} axisLine={false}/>
                    <Tooltip contentStyle={{backgroundColor:"hsl(var(--card))",borderColor:"hsl(var(--border))",borderRadius:"4px",fontSize:"10px"}} itemStyle={{color:"hsl(var(--foreground))"}}/>
                    <Legend wrapperStyle={{fontSize:"9px",paddingTop:"2px"}}/>
                    <Bar dataKey="wins" name="Wins" stackId="a" fill="hsl(150 70% 40%)" radius={[0,0,3,3]}/>
                    <Bar dataKey="losses" name="Losses" stackId="a" fill="hsl(0 70% 55%)" radius={[3,3,0,0]}/>
                  </BarChart>
                )}
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Pattern Leaderboard */}
          <Card className="bg-card shrink-0">
            <CardHeader className="pb-2 p-3">
              <CardTitle className="text-xs">Pattern Win Rates (Historical)</CardTitle>
            </CardHeader>
            <CardContent className="p-3 pt-0 space-y-1.5">
              {[
                {p:"PDH Reclaim",  r:82, s:"CALL" as SignalType, rtCost:"SPY/QQQ ~5%"},
                {p:"PDL Breakdown",r:80, s:"PUT"  as SignalType, rtCost:"TSLA ~9%"},
                {p:"ORB Long",     r:79, s:"CALL" as SignalType, rtCost:"QQQ ~6%"},
                {p:"PDH Rejection",r:78, s:"PUT"  as SignalType, rtCost:"varies"},
                {p:"PDL Bounce",   r:76, s:"CALL" as SignalType, rtCost:"varies"},
              ].map(item=>(
                <div key={item.p} className="flex items-center gap-2">
                  <Badge variant="outline" className={`text-[8px] px-1 w-8 flex justify-center shrink-0 ${item.s==="CALL"?"text-emerald-400 border-emerald-500/20 bg-emerald-500/10":"text-rose-400 border-rose-500/20 bg-rose-500/10"}`}>{item.s}</Badge>
                  <span className="text-[10px] flex-1 truncate">{item.p}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <div className="w-14 bg-secondary rounded-full h-1">
                      <div className="bg-emerald-500 h-1 rounded-full" style={{width:`${item.r}%`}}/>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-emerald-400 w-8">{item.r}%</span>
                  </div>
                </div>
              ))}
              <div className="text-[9px] text-amber-400/80 pt-1 border-t border-border leading-relaxed">
                Gross rates above. Net = gross minus round-trip cost (5-10%). High-IV single stocks have highest cost drag. SPY/QQQ most efficient. Always calculate net before evaluating a strategy.
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
