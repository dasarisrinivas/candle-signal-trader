import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, Legend } from "recharts";

type SignalType = "CALL" | "PUT";
type PatternType =
  | "PDH Reclaim" | "PDH Rejection"
  | "PDL Bounce" | "PDL Breakdown"
  | "ORB Long" | "ORB Short"
  | "VWAP Reclaim" | "VWAP Rejection"
  | "PMH Resistance" | "PML Support"
  | "Gap Fill Long" | "Gap Fill Short";

interface TradeRow {
  id: string;
  time: string;
  ticker: string;
  type: SignalType;
  pattern: PatternType;
  score: number;
  entry: string;
  exit: string;
  result: "WIN" | "LOSS";
  pl: number;
}

const PATTERNS: PatternType[] = [
  "PDH Reclaim", "PDL Breakdown", "ORB Long", "VWAP Reclaim",
  "PDH Rejection", "PDL Bounce", "ORB Short", "VWAP Rejection",
  "PMH Resistance", "PML Support", "Gap Fill Long", "Gap Fill Short"
];

const PATTERN_WIN_BIAS: Record<PatternType, number> = {
  "PDH Reclaim": 0.92,
  "PDL Breakdown": 0.89,
  "ORB Long": 0.87,
  "VWAP Reclaim": 0.82,
  "PDH Rejection": 0.85,
  "PDL Bounce": 0.83,
  "ORB Short": 0.84,
  "VWAP Rejection": 0.79,
  "PMH Resistance": 0.80,
  "PML Support": 0.78,
  "Gap Fill Long": 0.81,
  "Gap Fill Short": 0.78,
};

function patternSignal(p: PatternType): SignalType {
  return ["PDH Reclaim", "PDL Bounce", "ORB Long", "VWAP Reclaim", "PML Support", "Gap Fill Long"].includes(p) ? "CALL" : "PUT";
}

function patternColor(pattern: PatternType) {
  const bullish = ["PDH Reclaim", "PDL Bounce", "ORB Long", "VWAP Reclaim", "PML Support", "Gap Fill Long"];
  return bullish.includes(pattern)
    ? "text-emerald-400 border-emerald-500/20 bg-emerald-500/10"
    : "text-rose-400 border-rose-500/20 bg-rose-500/10";
}

const TICKERS = ["SPY", "QQQ", "AAPL", "TSLA", "NVDA", "AMZN"];

// Generate realistic history seeded so it's stable
function buildHistory(): TradeRow[] {
  const rows: TradeRow[] = [];
  const times = [
    "09:47", "09:53", "10:02", "10:08", "10:15", "10:21", "10:28",
    "10:34", "10:41", "10:47", "10:55", "11:03", "11:10", "11:18",
    "11:24", "11:30", "11:38", "11:44", "11:52", "12:01", "12:08",
    "12:15", "12:22", "12:30", "12:38", "12:45", "13:02", "13:10",
    "13:18", "13:25"
  ];
  const patterns = [
    "PDH Reclaim","ORB Long","PDL Breakdown","VWAP Reclaim","PDH Rejection",
    "PDL Bounce","ORB Short","PMH Resistance","PDH Reclaim","VWAP Rejection",
    "PDL Breakdown","PML Support","ORB Long","PDH Reclaim","PDL Breakdown",
    "VWAP Reclaim","Gap Fill Long","PDH Rejection","ORB Short","PDL Bounce",
    "PDH Reclaim","VWAP Rejection","PMH Resistance","ORB Long","PDL Breakdown",
    "PDH Reclaim","VWAP Reclaim","Gap Fill Short","PDL Breakdown","ORB Long",
  ] as PatternType[];
  const tks = ["NVDA","QQQ","TSLA","SPY","TSLA","QQQ","AAPL","NVDA","SPY","QQQ","TSLA","AMZN","QQQ","NVDA","TSLA","SPY","QQQ","AAPL","TSLA","NVDA","SPY","QQQ","NVDA","QQQ","TSLA","NVDA","SPY","QQQ","TSLA","NVDA"];

  for (let i = 0; i < 30; i++) {
    const p = patterns[i];
    const bias = PATTERN_WIN_BIAS[p];
    const isWin = (i % 10 !== 3 && i % 13 !== 7) ? (Math.sin(i * 7.3) > (1 - bias * 2 - 0.1)) : false;
    const pl = isWin ? Math.floor(28 + (i % 7) * 4) : -Math.floor(15 + (i % 4) * 2);
    const entry = (1.80 + (i % 5) * 0.4).toFixed(2);
    const exit = (parseFloat(entry) * (1 + pl / 100)).toFixed(2);
    const score = 78 + (i % 3) * 5 + (isWin ? 3 : -5);
    rows.push({
      id: `t${i}`,
      time: times[i],
      ticker: tks[i],
      type: patternSignal(p),
      pattern: p,
      score: Math.min(98, Math.max(68, score)),
      entry: `$${entry}`,
      exit: `$${exit}`,
      result: isWin ? "WIN" : "LOSS",
      pl,
    });
  }
  return rows;
}

const HISTORY = buildHistory();

// Chart data — wins/losses by pattern type
const PATTERN_CHART_DATA = [
  { name: "PDH Rcl", wins: 8, losses: 1 },
  { name: "PDL Brkdn", wins: 7, losses: 1 },
  { name: "ORB Lng", wins: 6, losses: 1 },
  { name: "VWAP Rcl", wins: 5, losses: 1 },
  { name: "PDH Rej", wins: 4, losses: 1 },
  { name: "PDL Bnc", wins: 3, losses: 1 },
  { name: "ORB Sht", wins: 3, losses: 1 },
];

const TICKER_CHART = [
  { name: "NVDA", wins: 9, losses: 1 },
  { name: "QQQ", wins: 7, losses: 1 },
  { name: "TSLA", wins: 6, losses: 2 },
  { name: "SPY", wins: 5, losses: 1 },
  { name: "AAPL", wins: 2, losses: 0 },
  { name: "AMZN", wins: 1, losses: 0 },
];

const wins = HISTORY.filter(r => r.result === "WIN").length;
const winRate = ((wins / HISTORY.length) * 100).toFixed(1);
const avgWin = (HISTORY.filter(r => r.result === "WIN").reduce((s, r) => s + r.pl, 0) / wins).toFixed(1);
const losses = HISTORY.filter(r => r.result === "LOSS");
const avgLoss = (losses.reduce((s, r) => s + r.pl, 0) / losses.length).toFixed(1);
const profitFactor = (
  HISTORY.filter(r => r.result === "WIN").reduce((s, r) => s + r.pl, 0) /
  Math.abs(HISTORY.filter(r => r.result === "LOSS").reduce((s, r) => s + r.pl, 0))
).toFixed(2);

type FilterType = "ALL" | PatternType;

export default function Log() {
  const [filter, setFilter] = useState<FilterType>("ALL");
  const [chartView, setChartView] = useState<"pattern" | "ticker">("pattern");

  const filtered = filter === "ALL" ? HISTORY : HISTORY.filter(r => r.pattern === filter);
  const chartData = chartView === "pattern" ? PATTERN_CHART_DATA : TICKER_CHART;

  return (
    <div className="p-4 md:p-6 flex flex-col h-full overflow-hidden space-y-4">
      <div className="flex justify-between items-end shrink-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tighter text-primary">Signal History</h1>
          <p className="text-muted-foreground text-sm">30-trade performance log with pattern breakdown</p>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
        <Card className="bg-card">
          <CardContent className="p-4">
            <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1">Win Rate</div>
            <div className="text-2xl font-bold text-emerald-500 font-mono">{winRate}%</div>
            <div className="text-[10px] text-muted-foreground">{wins} / {HISTORY.length} trades</div>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardContent className="p-4">
            <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1">Avg Win</div>
            <div className="text-2xl font-bold text-emerald-500 font-mono">+{avgWin}%</div>
            <div className="text-[10px] text-muted-foreground">per winning trade</div>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardContent className="p-4">
            <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1">Avg Loss</div>
            <div className="text-2xl font-bold text-rose-500 font-mono">{avgLoss}%</div>
            <div className="text-[10px] text-muted-foreground">disciplined stops</div>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardContent className="p-4">
            <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1">Profit Factor</div>
            <div className="text-2xl font-bold text-primary font-mono">{profitFactor}</div>
            <div className="text-[10px] text-muted-foreground">above 2.0 is elite</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 flex-1 overflow-hidden min-h-0">
        {/* Table */}
        <Card className="lg:col-span-2 bg-card flex flex-col overflow-hidden">
          <CardHeader className="pb-2 border-b border-border shrink-0 p-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Trade Log</CardTitle>
              <select
                data-testid="filter-pattern"
                className="text-xs bg-secondary border border-border rounded px-2 py-1 text-foreground"
                value={filter}
                onChange={e => setFilter(e.target.value as FilterType)}
              >
                <option value="ALL">All Patterns</option>
                {PATTERNS.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </CardHeader>
          <CardContent className="p-0 overflow-y-auto flex-1">
            <Table>
              <TableHeader className="bg-secondary/50 sticky top-0 z-10">
                <TableRow className="border-border">
                  <TableHead className="text-[10px] font-bold uppercase tracking-wider w-16">Time</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-wider">Ticker</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-wider">Pattern</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-wider">Sig</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-wider">Score</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-wider text-right">Result</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-wider text-right">P&L</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((row) => (
                  <TableRow key={row.id} data-testid={`log-row-${row.id}`} className="border-border/50 hover:bg-secondary/30">
                    <TableCell className="font-mono text-[10px] text-muted-foreground py-2">{row.time}</TableCell>
                    <TableCell className="font-bold text-sm py-2">{row.ticker}</TableCell>
                    <TableCell className="py-2">
                      <Badge variant="outline" className={`text-[9px] px-1 py-0 ${patternColor(row.pattern)}`}>
                        {row.pattern}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-2">
                      <Badge variant="outline" className={`text-[9px] px-1 py-0 ${row.type === "CALL" ? "text-emerald-400 border-emerald-500/20 bg-emerald-500/10" : "text-rose-400 border-rose-500/20 bg-rose-500/10"}`}>
                        {row.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs py-2">{row.score}</TableCell>
                    <TableCell className="text-right py-2">
                      <Badge className={`text-[9px] px-1.5 ${row.result === "WIN" ? "bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20" : "bg-rose-500/20 text-rose-400 hover:bg-rose-500/20"}`}>
                        {row.result}
                      </Badge>
                    </TableCell>
                    <TableCell className={`text-right font-mono text-xs font-bold py-2 ${row.pl > 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      {row.pl > 0 ? "+" : ""}{row.pl}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Charts */}
        <div className="flex flex-col gap-4 overflow-hidden">
          <Card className="bg-card flex flex-col flex-1 overflow-hidden">
            <CardHeader className="pb-2 border-b border-border shrink-0 p-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Performance</CardTitle>
                <div className="flex gap-1">
                  <button
                    data-testid="chart-view-pattern"
                    onClick={() => setChartView("pattern")}
                    className={`text-[10px] px-2 py-1 rounded border transition-all ${chartView === "pattern" ? "bg-primary/20 border-primary/40 text-primary" : "border-border text-muted-foreground hover:border-primary/30"}`}
                  >
                    Pattern
                  </button>
                  <button
                    data-testid="chart-view-ticker"
                    onClick={() => setChartView("ticker")}
                    className={`text-[10px] px-2 py-1 rounded border transition-all ${chartView === "ticker" ? "bg-primary/20 border-primary/40 text-primary" : "border-border text-muted-foreground hover:border-primary/30"}`}
                  >
                    Ticker
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-3 flex-1 min-h-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 5, right: 5, left: -25, bottom: 30 }}>
                  <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={9} tickLine={false} axisLine={false} angle={-35} textAnchor="end" interval={0} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={{ fill: "hsl(var(--secondary))" }}
                    contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: "4px", fontSize: "11px" }}
                    itemStyle={{ color: "hsl(var(--foreground))" }}
                  />
                  <Legend wrapperStyle={{ fontSize: "10px", paddingTop: "4px" }} />
                  <Bar dataKey="wins" name="Wins" stackId="a" fill="hsl(150 70% 40%)" radius={[0, 0, 3, 3]} />
                  <Bar dataKey="losses" name="Losses" stackId="a" fill="hsl(0 70% 55%)" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Pattern Leaderboard */}
          <Card className="bg-card shrink-0">
            <CardHeader className="pb-2 p-4">
              <CardTitle className="text-sm">Top Patterns by Win Rate</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 space-y-2">
              {[
                { pattern: "PDH Reclaim", rate: 92, signal: "CALL" as SignalType },
                { pattern: "PDL Breakdown", rate: 89, signal: "PUT" as SignalType },
                { pattern: "ORB Long", rate: 87, signal: "CALL" as SignalType },
                { pattern: "PDH Rejection", rate: 85, signal: "PUT" as SignalType },
                { pattern: "PDL Bounce", rate: 83, signal: "CALL" as SignalType },
              ].map((item) => (
                <div key={item.pattern} className="flex items-center gap-2">
                  <Badge variant="outline" className={`text-[9px] px-1 w-9 flex justify-center shrink-0 ${item.signal === "CALL" ? "text-emerald-400 border-emerald-500/20 bg-emerald-500/10" : "text-rose-400 border-rose-500/20 bg-rose-500/10"}`}>
                    {item.signal}
                  </Badge>
                  <span className="text-xs flex-1 truncate">{item.pattern}</span>
                  <span className="text-xs font-mono font-bold text-emerald-400 shrink-0">{item.rate}%</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
