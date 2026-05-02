import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

// Mock Data
const MOCK_HISTORY = Array.from({ length: 30 }).map((_, i) => {
  const isWin = Math.random() > 0.15; // ~85% win rate simulation
  const type = Math.random() > 0.5 ? "CALL" : "PUT";
  const tickers = ["SPY", "QQQ", "AAPL", "TSLA", "NVDA", "AMZN"];
  const ticker = tickers[Math.floor(Math.random() * tickers.length)];
  const plPct = isWin ? Math.floor(Math.random() * 40 + 20) : -Math.floor(Math.random() * 10 + 15);
  const entry = (Math.random() * 5 + 1).toFixed(2);
  const exit = (parseFloat(entry) * (1 + plPct / 100)).toFixed(2);
  
  return {
    id: `trd-${i}`,
    time: `10:${(i * 2 + 10).toString().padStart(2, '0')} AM`,
    ticker,
    type,
    score: Math.floor(Math.random() * 15 + 80), // 80-95
    entryPrice: `$${entry}`,
    exitPrice: `$${exit}`,
    result: isWin ? "WIN" : "LOSS",
    pl: plPct
  };
});

const chartData = [
  { name: "SPY", wins: 12, losses: 1 },
  { name: "QQQ", wins: 8, losses: 2 },
  { name: "NVDA", wins: 5, losses: 1 },
  { name: "TSLA", wins: 4, losses: 2 },
  { name: "AAPL", wins: 3, losses: 0 },
];

export default function Log() {
  const [data] = useState(MOCK_HISTORY);

  return (
    <div className="p-6 md:p-10 flex flex-col h-full overflow-hidden space-y-6">
      <div className="flex justify-between items-end shrink-0">
        <div>
          <h1 className="text-3xl font-bold tracking-tighter text-primary">Signal History</h1>
          <p className="text-muted-foreground">Historical performance and execution log.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 shrink-0">
        <Card className="bg-card">
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground uppercase tracking-widest mb-1">Win Rate</div>
            <div className="text-3xl font-bold text-emerald-500 font-mono">86.7%</div>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground uppercase tracking-widest mb-1">Avg Win</div>
            <div className="text-3xl font-bold text-emerald-500 font-mono">+34.2%</div>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground uppercase tracking-widest mb-1">Avg Loss</div>
            <div className="text-3xl font-bold text-rose-500 font-mono">-18.5%</div>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground uppercase tracking-widest mb-1">Profit Factor</div>
            <div className="text-3xl font-bold text-primary font-mono">2.84</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 overflow-hidden">
        {/* Table */}
        <Card className="lg:col-span-2 bg-card flex flex-col h-full overflow-hidden">
          <CardHeader className="pb-2 border-b border-border shrink-0">
            <CardTitle className="text-lg">Last 30 Signals</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-y-auto flex-1">
            <Table>
              <TableHeader className="bg-secondary/50 sticky top-0">
                <TableRow className="border-border">
                  <TableHead className="w-[100px] text-xs font-bold uppercase tracking-wider">Time</TableHead>
                  <TableHead className="text-xs font-bold uppercase tracking-wider">Ticker</TableHead>
                  <TableHead className="text-xs font-bold uppercase tracking-wider">Signal</TableHead>
                  <TableHead className="text-xs font-bold uppercase tracking-wider">Score</TableHead>
                  <TableHead className="text-xs font-bold uppercase tracking-wider text-right">Result</TableHead>
                  <TableHead className="text-xs font-bold uppercase tracking-wider text-right">P&L</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((row) => (
                  <TableRow key={row.id} className="border-border/50 hover:bg-secondary/30">
                    <TableCell className="font-mono text-xs text-muted-foreground">{row.time}</TableCell>
                    <TableCell className="font-bold">{row.ticker}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`text-[10px] ${row.type === 'CALL' ? 'text-emerald-500 border-emerald-500/20 bg-emerald-500/10' : 'text-rose-500 border-rose-500/20 bg-rose-500/10'}`}>
                        {row.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono">{row.score}</TableCell>
                    <TableCell className="text-right">
                      <Badge className={row.result === 'WIN' ? 'bg-emerald-500/20 text-emerald-500 hover:bg-emerald-500/20' : 'bg-rose-500/20 text-rose-500 hover:bg-rose-500/20'}>
                        {row.result}
                      </Badge>
                    </TableCell>
                    <TableCell className={`text-right font-mono font-bold ${row.pl > 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {row.pl > 0 ? '+' : ''}{row.pl}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Chart */}
        <Card className="bg-card flex flex-col shrink-0 lg:h-auto h-80">
          <CardHeader className="pb-2 border-b border-border">
            <CardTitle className="text-lg">Performance by Ticker</CardTitle>
          </CardHeader>
          <CardContent className="p-4 flex-1 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip 
                  cursor={{ fill: 'hsl(var(--secondary))' }}
                  contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '4px' }} 
                  itemStyle={{ color: 'hsl(var(--foreground))' }}
                />
                <Bar dataKey="wins" name="Wins" stackId="a" fill="hsl(150 80% 40%)" radius={[0, 0, 4, 4]} />
                <Bar dataKey="losses" name="Losses" stackId="a" fill="hsl(0 80% 60%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
