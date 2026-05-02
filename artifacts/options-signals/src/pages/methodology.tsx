import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowRight, BarChart3, CheckCircle2, AlertOctagon } from "lucide-react";

export default function Methodology() {
  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto space-y-10">
      <div>
        <h1 className="text-4xl font-bold tracking-tighter mb-2 text-primary">Methodology</h1>
        <p className="text-muted-foreground text-lg">The 3-Timeframe Confluence Approach for High-Probability Entries</p>
      </div>

      {/* Visual Flow */}
      <div className="bg-card border border-border rounded-lg p-8 relative overflow-hidden">
        <div className="absolute inset-0 bg-primary/5 pattern-grid-lg" />
        <h2 className="text-sm uppercase tracking-widest text-muted-foreground font-bold mb-6 relative z-10">Execution Flow</h2>
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 relative z-10">
          <div className="bg-background border-2 border-primary/50 p-4 rounded-lg text-center flex-1 w-full shadow-[0_0_15px_rgba(0,200,255,0.15)]">
            <div className="text-xs text-muted-foreground mb-1 uppercase font-bold">Step 1: Bias</div>
            <div className="font-bold text-lg">15-Minute</div>
            <div className="text-sm text-primary">Trend & Structure</div>
          </div>
          <ArrowRight className="text-muted-foreground rotate-90 md:rotate-0 h-6 w-6 shrink-0" />
          <div className="bg-background border-2 border-emerald-500/50 p-4 rounded-lg text-center flex-1 w-full shadow-[0_0_15px_rgba(16,185,129,0.15)]">
            <div className="text-xs text-muted-foreground mb-1 uppercase font-bold">Step 2: Setup</div>
            <div className="font-bold text-lg">5-Minute</div>
            <div className="text-sm text-emerald-500">Momentum & Levels</div>
          </div>
          <ArrowRight className="text-muted-foreground rotate-90 md:rotate-0 h-6 w-6 shrink-0" />
          <div className="bg-background border-2 border-amber-500/50 p-4 rounded-lg text-center flex-1 w-full shadow-[0_0_15px_rgba(245,158,11,0.15)]">
            <div className="text-xs text-muted-foreground mb-1 uppercase font-bold">Step 3: Trigger</div>
            <div className="font-bold text-lg">1-Minute</div>
            <div className="text-sm text-amber-500">Entry & Execution</div>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        <Card className="bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              Indicator Parameters
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between border-b border-border pb-2">
                <span className="font-bold text-muted-foreground">RSI</span>
                <span className="font-mono">14 Length</span>
              </div>
              <div className="flex justify-between border-b border-border pb-2">
                <span className="font-bold text-muted-foreground">EMA</span>
                <span className="font-mono">9 / 21 / 50</span>
              </div>
              <div className="flex justify-between border-b border-border pb-2">
                <span className="font-bold text-muted-foreground">MACD</span>
                <span className="font-mono">12 / 26 / 9</span>
              </div>
              <div className="flex justify-between border-b border-border pb-2">
                <span className="font-bold text-muted-foreground">Bollinger Bands</span>
                <span className="font-mono">20 / 2 StdDev</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-muted-foreground">VWAP</span>
                <span className="font-mono">Daily Session</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-rose-500">
              <AlertOctagon className="h-5 w-5" />
              Disqualifiers (No Trade)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                <span className="text-sm">Never trade the first 15 minutes of the cash session.</span>
              </li>
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                <span className="text-sm">Avoid entries if IV Rank {'>'} 80 (Premium crush risk).</span>
              </li>
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                <span className="text-sm">No trades within 30 minutes of major macroeconomic news (FOMC, CPI).</span>
              </li>
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                <span className="text-sm">Stay out if price is trapped between EMA 9 and VWAP on the 5-min.</span>
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        <h3 className="text-2xl font-bold">The 7 Rules of High-Probability Entries</h3>
        <div className="grid gap-3">
          {[
            "Trade the trend: 15m bias MUST match 5m momentum.",
            "Always wait for candle close. Do not front-run the trigger.",
            "A bullish engulfing or pin bar rejection is required on the 1m for entry.",
            "Volume must validate the move. Low volume breakouts are traps.",
            "Cut losses ruthlessly at -20% or candle structure break.",
            "Scale out 50% at +30% profit, trail stop for the rest.",
            "If in doubt, STAY OUT. Cash is a position."
          ].map((rule, i) => (
            <div key={i} className="bg-secondary/30 p-4 rounded border border-border flex gap-4 items-center hover:bg-secondary/50 transition-colors">
              <div className="font-mono text-primary font-bold text-xl w-6">0{i+1}</div>
              <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
              <div className="text-foreground">{rule}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
