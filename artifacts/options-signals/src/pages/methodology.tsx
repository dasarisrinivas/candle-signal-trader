import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowRight, BarChart3, CheckCircle2, AlertOctagon, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const KEY_LEVEL_PATTERNS = [
  {
    pattern: "PDH Reclaim",
    signal: "CALL",
    description: "Price breaks above the Previous Day High and holds on a pullback retest. The PDH is defended by algorithms overnight — a clean reclaim with volume is one of the most reliable long setups.",
    entry: "Enter on the first 5min candle close above PDH, or on the 1min pullback retest of PDH as support.",
    target: "Next resistance: Pre-market High, Weekly High, or round number above.",
    stop: "Any 5min close back below PDH invalidates — exit immediately.",
    winRate: "~88%",
  },
  {
    pattern: "PDH Rejection",
    signal: "PUT",
    description: "Price rallies into the Previous Day High but fails to close above it. Smart money was positioned short overnight at this level. The rejection candle is the trigger.",
    entry: "Enter PUT on a bearish 1min engulfing or pin bar rejection at PDH. Confirm with volume.",
    target: "VWAP, PDC, then PDL.",
    stop: "Any push above PDH + 0.3% exit the trade.",
    winRate: "~82%",
  },
  {
    pattern: "PDL Bounce",
    signal: "CALL",
    description: "Price tests the Previous Day Low and shows a clear rejection candle. The PDL is a proven area where buyers stepped in yesterday — high odds of a repeat bounce.",
    entry: "Enter CALL on 1min bullish engulfing or hammer candle with volume surge at PDL.",
    target: "VWAP, PDC, ORH.",
    stop: "Any 1min close below PDL — the level is broken.",
    winRate: "~80%",
  },
  {
    pattern: "PDL Breakdown",
    signal: "PUT",
    description: "Price breaks below the Previous Day Low decisively. The trapped buyers from yesterday are now panicking out. This is a trend-continuation pattern — do not try to catch the bounce.",
    entry: "Enter PUT after a 5min candle closes below PDL. Wait for a 1-5min retest of the broken PDL as new resistance before entering.",
    target: "Weekly Low or next major support zone.",
    stop: "Any reclaim of PDL — trapped short now.",
    winRate: "~85%",
  },
  {
    pattern: "ORB Long",
    signal: "CALL",
    description: "Price breaks above the Opening Range High (first 30 minutes of the session). The opening range sets the battlefield — a breakout above ORH with above-average volume signals institutional buying.",
    entry: "Enter CALL on the 5min candle close above ORH. Do not front-run. Volume must be present.",
    target: "PDH, PMH, or 1.5x the opening range height projected up.",
    stop: "Any 5min close back inside the opening range.",
    winRate: "~84%",
  },
  {
    pattern: "ORB Short",
    signal: "PUT",
    description: "Price breaks below the Opening Range Low. Bears in control from the open. The ORL breakdown is the mirror of the ORB Long — high probability when aligned with pre-market trend.",
    entry: "Enter PUT on the 5min candle close below ORL with volume confirmation.",
    target: "PDL, PML, or 1.5x the opening range projected down.",
    stop: "Any 5min close back inside the opening range.",
    winRate: "~81%",
  },
  {
    pattern: "VWAP Reclaim",
    signal: "CALL",
    description: "Price drops below VWAP intraday then reclaims it with a strong candle. VWAP is the institutional fair value line. Reclaiming it signals buyers regaining control. Best when combined with PDC or EMA support nearby.",
    entry: "Enter on the 1min candle that closes back above VWAP. Look for a 5min candle confirmation.",
    target: "ORH, PMH, or PDH — whichever is nearest above.",
    stop: "Any 5min close back below VWAP.",
    winRate: "~78%",
  },
  {
    pattern: "VWAP Rejection",
    signal: "PUT",
    description: "Price rallies from below into VWAP and is rejected. Sellers defending fair value. Best signal when price also fails at a key level like PDC or ORH simultaneously.",
    entry: "Enter PUT on a bearish 1min candle rejection at VWAP, with RSI under 50.",
    target: "ORL, PML, PDL.",
    stop: "Any push above VWAP + 0.2%.",
    winRate: "~76%",
  },
  {
    pattern: "PMH Resistance",
    signal: "PUT",
    description: "Price tests the Pre-Market High (where sellers were active overnight before the open). If price cannot push through PMH with conviction, it's a reliable short entry.",
    entry: "Enter PUT on a rejected 5min candle at PMH. Look for bearish engulfing or shooting star.",
    target: "VWAP, ORL, PDL.",
    stop: "5min close above PMH — the level is broken, respect it.",
    winRate: "~79%",
  },
  {
    pattern: "PML Support",
    signal: "CALL",
    description: "Price tests the Pre-Market Low (where buyers stepped in overnight). If the pre-market buyers are still active, the PML becomes a reliable intraday support level.",
    entry: "Enter CALL on a 1min hammer or bullish engulfing at PML with volume.",
    target: "VWAP, ORH, PMH.",
    stop: "5min close below PML.",
    winRate: "~77%",
  },
];

const RULES = [
  "Confirm 15min trend direction FIRST. Never trade against the higher timeframe trend.",
  "PDH/PDL reclaims and breakdowns are the highest-probability setups. Prioritize them.",
  "Wait for candle CLOSE — never front-run. The setup does not exist until the candle confirms.",
  "Volume must confirm the move. A breakout on below-average volume is a trap.",
  "Never trade the first 15 minutes of the cash session — let the market reveal its hand.",
  "Avoid all entries within 30 minutes of FOMC, CPI, or major macro news.",
  "If IV Rank is above 80, switch to debit spreads — naked long options are too expensive.",
  "Never chase a move more than 1% past the key level — the edge is gone.",
  "Scale out 50% of position at +35% profit. Trail stop to breakeven for remainder.",
  "If price is trapped inside yesterday's range with no catalyst — STAY OUT. Cash is a position.",
];

export default function Methodology() {
  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto space-y-10 overflow-y-auto h-full">
      <div>
        <h1 className="text-4xl font-bold tracking-tighter mb-1 text-primary">Signal Methodology</h1>
        <p className="text-muted-foreground">Institutional-grade price level analysis with multi-timeframe confluence</p>
      </div>

      {/* Execution Flow */}
      <div className="bg-card border border-border rounded-lg p-6 relative overflow-hidden">
        <h2 className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-5">Execution Flow</h2>
        <div className="flex flex-col md:flex-row items-center gap-3">
          <div className="bg-background border-2 border-yellow-500/50 p-4 rounded-lg text-center flex-1 w-full shadow-[0_0_15px_rgba(234,179,8,0.1)]">
            <div className="text-[10px] text-muted-foreground mb-1 uppercase font-bold">Foundation</div>
            <div className="font-bold">Key Price Levels</div>
            <div className="text-xs text-yellow-400 mt-1">PDH / PDL / PDC / PMH / PML</div>
          </div>
          <ArrowRight className="text-muted-foreground rotate-90 md:rotate-0 h-5 w-5 shrink-0" />
          <div className="bg-background border-2 border-primary/50 p-4 rounded-lg text-center flex-1 w-full shadow-[0_0_15px_rgba(0,200,255,0.1)]">
            <div className="text-[10px] text-muted-foreground mb-1 uppercase font-bold">Step 1 — Bias</div>
            <div className="font-bold">15-Minute</div>
            <div className="text-xs text-primary mt-1">VWAP / EMA Alignment / Structure</div>
          </div>
          <ArrowRight className="text-muted-foreground rotate-90 md:rotate-0 h-5 w-5 shrink-0" />
          <div className="bg-background border-2 border-orange-500/50 p-4 rounded-lg text-center flex-1 w-full shadow-[0_0_15px_rgba(249,115,22,0.1)]">
            <div className="text-[10px] text-muted-foreground mb-1 uppercase font-bold">Step 2 — Setup</div>
            <div className="font-bold">5-Minute</div>
            <div className="text-xs text-orange-400 mt-1">RSI / MACD / BB / ORH-ORL</div>
          </div>
          <ArrowRight className="text-muted-foreground rotate-90 md:rotate-0 h-5 w-5 shrink-0" />
          <div className="bg-background border-2 border-emerald-500/50 p-4 rounded-lg text-center flex-1 w-full shadow-[0_0_15px_rgba(16,185,129,0.1)]">
            <div className="text-[10px] text-muted-foreground mb-1 uppercase font-bold">Step 3 — Trigger</div>
            <div className="font-bold">1-Minute</div>
            <div className="text-xs text-emerald-400 mt-1">Candle Pattern / Volume / BoS</div>
          </div>
          <ArrowRight className="text-muted-foreground rotate-90 md:rotate-0 h-5 w-5 shrink-0" />
          <div className="bg-emerald-500/10 border-2 border-emerald-500/50 p-4 rounded-lg text-center flex-1 w-full">
            <div className="text-[10px] text-muted-foreground mb-1 uppercase font-bold">Execute</div>
            <div className="font-bold text-emerald-400">Enter Trade</div>
            <div className="text-xs text-muted-foreground mt-1">ATM 0DTE / Next-day expiry</div>
          </div>
        </div>
      </div>

      {/* Key Level Patterns */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Layers className="h-5 w-5 text-primary" />
          <h2 className="text-2xl font-bold tracking-tight">Key Level Signal Patterns</h2>
        </div>
        <div className="grid gap-4">
          {KEY_LEVEL_PATTERNS.map((p) => (
            <Card key={p.pattern} className="bg-card">
              <CardContent className="p-5">
                <div className="flex flex-col md:flex-row md:items-start gap-4">
                  <div className="md:w-52 shrink-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="outline" className={`text-xs font-bold ${p.signal === "CALL" ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10" : "text-rose-400 border-rose-500/30 bg-rose-500/10"}`}>
                        {p.signal}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground font-mono">{p.winRate} win</span>
                    </div>
                    <div className="font-bold text-base">{p.pattern}</div>
                  </div>
                  <div className="flex-1 space-y-2 text-sm">
                    <p className="text-muted-foreground leading-relaxed">{p.description}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      <div className="bg-secondary/40 rounded p-2 border border-border">
                        <div className="text-[10px] text-emerald-400 uppercase font-bold mb-1">Entry</div>
                        <div className="text-muted-foreground">{p.entry}</div>
                      </div>
                      <div className="bg-secondary/40 rounded p-2 border border-border">
                        <div className="text-[10px] text-primary uppercase font-bold mb-1">Target</div>
                        <div className="text-muted-foreground">{p.target}</div>
                      </div>
                      <div className="bg-secondary/40 rounded p-2 border border-border">
                        <div className="text-[10px] text-rose-400 uppercase font-bold mb-1">Stop</div>
                        <div className="text-muted-foreground">{p.stop}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Indicator Parameters */}
      <div className="grid md:grid-cols-2 gap-6">
        <Card className="bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-5 w-5 text-primary" />
              Indicator Parameters
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 text-sm">
              {[
                { label: "RSI", value: "14 period", note: "Divergence on 5m is actionable" },
                { label: "EMA", value: "9 / 21 / 50", note: "All 3 aligned = strong bias" },
                { label: "MACD", value: "12 / 26 / 9", note: "Histogram flip is early signal" },
                { label: "Bollinger Bands", value: "20 period / 2 StdDev", note: "Squeeze = volatility expansion pending" },
                { label: "VWAP", value: "Daily Session Reset", note: "Most important intraday level" },
                { label: "Opening Range", value: "First 30 minutes", note: "ORH/ORL define the battlefield" },
              ].map((row) => (
                <div key={row.label} className="flex justify-between items-start border-b border-border pb-2 last:border-0 last:pb-0">
                  <div>
                    <span className="font-bold text-muted-foreground">{row.label}</span>
                    <div className="text-[10px] text-muted-foreground/60 mt-0.5">{row.note}</div>
                  </div>
                  <span className="font-mono text-sm text-right">{row.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-rose-500">
              <AlertOctagon className="h-5 w-5" />
              Disqualifiers — No Trade
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {[
                "First 15 minutes of the cash session (9:30-9:45 AM ET) — always skip.",
                "IV Rank above 80 — options premium is too expensive to buy outright.",
                "Within 30 minutes of FOMC, CPI, NFP, or major macro events.",
                "Price inside yesterday's range with no level interaction — no edge.",
                "Volume is below the 20-period average on the trigger candle.",
                "Signal goes against the 15-minute trend — counter-trend trades require 95+ confluence.",
                "After 3:30 PM ET — gamma risk on 0DTE options is too unpredictable.",
              ].map((rule, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <div className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                  <span className="text-muted-foreground">{rule}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* 10 Rules */}
      <div>
        <h3 className="text-2xl font-bold tracking-tight mb-4">The 10 Rules of High-Probability Entries</h3>
        <div className="grid gap-2">
          {RULES.map((rule, i) => (
            <div key={i} className="bg-secondary/20 p-4 rounded border border-border flex gap-4 items-start hover:bg-secondary/40 transition-colors">
              <div className="font-mono text-primary font-bold text-lg w-7 shrink-0">{String(i + 1).padStart(2, "0")}</div>
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
              <div className="text-sm text-foreground">{rule}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
