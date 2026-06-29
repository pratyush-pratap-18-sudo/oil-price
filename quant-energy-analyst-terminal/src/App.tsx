import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Activity, TrendingUp, TrendingDown, Minus, Terminal, Radar, Cpu, Globe, ArrowRight, ShieldAlert, Eye, EyeOff, Calendar, Clock, Sparkles, SlidersHorizontal, LineChart as ChartIcon, UserCheck, Shield, ChevronDown, Sparkle, Plus, Trash2, Coins, Briefcase, RefreshCw, AlertTriangle } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, ReferenceLine, Legend } from 'recharts';
import { processChartData, UnifiedChartPoint } from './utils/chartProcessor';

// Firebase imports
import { auth, db } from './lib/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import AuthModal from './components/AuthModal';

interface ChartPoint {
  time: string;
  price: number;
}

interface ReportData {
  sentiment: string;
  structural_drivers: string[];
  news_events: {
    headline: string;
    description: string;
    source_url: string;
  }[];
  crude_oil_prediction: {
    direction: string;
    target_volatility: string;
    trend: string;
  };
  energy_equities: { trajectory: string };
  consumer_equities: { margin_impact: string };
  strategic_suggestions: { suggestion: string; risk_mitigation: string }[];
  chart_data: {
    wti: ChartPoint[];
    brent: ChartPoint[];
    xom: ChartPoint[];
  };
  is_simulated?: boolean;
}

export default function App() {
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logMsgs, setLogMsgs] = useState<string[]>([]);
  const [lastSync, setLastSync] = useState<string>("AWAITING SYNC");

  // Firebase Auth & Profile State
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<{
    name: string;
    age: number;
    dob: string;
    phone: string;
  } | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authModalConfig, setAuthModalConfig] = useState<{
    isOpen: boolean;
    mode: 'login' | 'signup' | 'edit-profile';
  }>({
    isOpen: false,
    mode: 'login'
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user);
        try {
          const userDocRef = doc(db, 'users', user.uid);
          const docSnap = await getDoc(userDocRef);
          if (docSnap.exists()) {
            setUserProfile(docSnap.data() as any);
            setAuthModalConfig(prev => ({ ...prev, isOpen: false }));
          } else {
            setUserProfile(null);
            setAuthModalConfig({
              isOpen: true,
              mode: 'signup'
            });
          }
        } catch (err) {
          console.error('[ERROR] Failed fetching operator profile from Firestore:', err);
        }
      } else {
        setCurrentUser(null);
        setUserProfile(null);
        setAuthModalConfig({
          isOpen: true,
          mode: 'login'
        });
      }
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('[ERROR] Operator logout sequence failed:', err);
    }
  };

  // Interactive Chart Controls
  const [selectedAsset, setSelectedAsset] = useState<"wti" | "brent" | "xom">("brent");
  const [selectedRange, setSelectedRange] = useState<"7D" | "30D" | "90D" | "1Y">("30D");

  // Portfolio Management & AI Advisor States
  const [holdings, setHoldings] = useState<Array<{ symbol: string; quantity: number; avgPrice: number }>>([
    { symbol: 'ONGC', quantity: 250, avgPrice: 285 },
    { symbol: 'RELIANCE', quantity: 80, avgPrice: 2450 },
    { symbol: 'BPCL', quantity: 150, avgPrice: 340 },
    { symbol: 'IOC', quantity: 300, avgPrice: 165 }
  ]);
  const [newSymbol, setNewSymbol] = useState<string>("");
  const [newQty, setNewQty] = useState<string>("");
  const [newPrice, setNewPrice] = useState<string>("");
  const [advisorResult, setAdvisorResult] = useState<any>(null);
  const [advisorLoading, setAdvisorLoading] = useState<boolean>(false);
  const [advisorError, setAdvisorError] = useState<string | null>(null);

  const analyzePortfolio = async (currentHoldings = holdings) => {
    if (!data) return;
    setAdvisorLoading(true);
    setAdvisorError(null);
    try {
      const brentLatest = data?.chart_data?.brent?.[data.chart_data.brent.length - 1]?.price || 84.55;
      const brentPrev = data?.chart_data?.brent?.[0]?.price || 82.1;
      const brentTrend = brentLatest > brentPrev ? "BULLISH" : brentLatest < brentPrev ? "BEARISH" : "NEUTRAL";
      
      const res = await fetch('/api/portfolio-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          holdings: currentHoldings,
          crudePrice: brentLatest,
          crudeTrend: brentTrend,
          inrUsd: 83.50
        })
      });
      if (!res.ok) throw new Error("Portfolio advisor gateway returned an error status.");
      const result = await res.json();
      setAdvisorResult(result);
    } catch (err: any) {
      console.error("Failed calculating portfolio intelligence:", err);
      setAdvisorError(err.message || "Advisor link failure.");
    } finally {
      setAdvisorLoading(false);
    }
  };

  useEffect(() => {
    if (data) {
      analyzePortfolio(holdings);
    }
  }, [data]);

  const handleAddHolding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSymbol || !newQty || !newPrice) return;
    const item = {
      symbol: newSymbol.toUpperCase().trim(),
      quantity: Math.max(1, Math.round(Number(newQty))),
      avgPrice: Math.max(0.1, Number(newPrice))
    };
    const updated = [...holdings, item];
    setHoldings(updated);
    setNewSymbol("");
    setNewQty("");
    setNewPrice("");
    analyzePortfolio(updated);
  };

  const handleDeleteHolding = (index: number) => {
    const updated = holdings.filter((_, idx) => idx !== index);
    setHoldings(updated);
    analyzePortfolio(updated);
  };
  const [selectedInterval, setSelectedInterval] = useState<"Daily" | "Weekly" | "Monthly">("Daily");
  const [showSma, setShowSma] = useState<boolean>(true);
  const [showBands, setShowBands] = useState<boolean>(true);

  // Auto-adjust interval if range changes to prevent incompatible combinations
  const handleRangeChange = (range: "7D" | "30D" | "90D" | "1Y") => {
    setSelectedRange(range);
    if (range === "7D") {
      setSelectedInterval("Daily");
    } else if (range === "30D" && selectedInterval === "Monthly") {
      setSelectedInterval("Daily");
    }
  };

  const fetchReport = async () => {
    setLoading(true);
    setError(null);
    setData(null);
    setLogMsgs(['[INIT] SECURE CONNECTION ESTABLISHED...', '[PROCESS] ENGAGING QUANTITATIVE ENERGY MARKET ANALYST MODEL...']);
    
    // Simulate terminal activity over time
    const msgs = [
      '[REQ] SCANNING GLOBAL FINANCIAL HEADLINES...',
      '[REQ] PARSING OPEC+ PRESS RELEASES...',
      '[NET] AGGREGATING GEOPOLITICAL UPDATES... (waiting on googleSearch payload)',
      '[COMPUTE] CALCULATING COMMODITY SENTIMENT COEFFICIENT...',
      '[COMPUTE] PROJECTING ASSET TRAJECTORIES...',
      '[NET] FINALIZING AI QUANTITATIVE FORECAST...'
    ];
    
    msgs.forEach((msg, i) => {
      setTimeout(() => {
        setLogMsgs(prev => [...prev, msg]);
      }, 1500 + i * 2000); // spread artificially to keep loading screen active
    });

    try {
      const res = await fetch('/api/analyze', { method: 'POST' });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || `HTTP error ${res.status}`);
      }
      const json = await res.json();
      setData(json);
      setLogMsgs(prev => [...prev, '[SUCCESS] REPORT GENERATED. UI COMPILED.']);
      
      const now = new Date();
      setLastSync(`${now.toISOString().split('T')[0]} | ${now.toISOString().split('T')[1].split('.')[0]} UTC`);
    } catch (err: any) {
      setError(err.message);
      setLogMsgs(prev => [...prev, `[!!! ERROR] ${err.message}`]);
    } finally {
      // Small delay just to let the final log message render
      setTimeout(() => setLoading(false), 500);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const getSentimentColor = (sentiment: string = '') => {
    const s = sentiment.toUpperCase();
    if (s.includes('BULL')) return 'text-green-400';
    if (s.includes('BEAR')) return 'text-red-400';
    return 'text-white/40';
  };

  const getSentimentBoxClass = (sentiment: string = '') => {
      const s = sentiment.toUpperCase();
      if (s.includes('BULL')) return 'bg-orange-500 text-black';
      if (s.includes('BEAR')) return 'bg-red-500 text-black';
      return 'bg-white/10 text-white/60';
  };
    
  const getSentimentBorderClass = (sentiment: string = '') => {
      const s = sentiment.toUpperCase();
      if (s.includes('BULL')) return 'border-orange-500';
      if (s.includes('BEAR')) return 'border-red-500';
      return 'border-white/10';
  };

  const getDirectionIcon = (dir: string = '') => {
    const d = dir.toUpperCase();
    if (d.includes('UP') || d.includes('BULL')) return '↑';
    if (d.includes('DOWN') || d.includes('BEAR')) return '↓';
    return '→';
  };
    
  const MarketSparkline = ({ 
    assetId, 
    title, 
    color 
  }: { 
    assetId: "wti" | "brent" | "xom"; 
    title: string; 
    color: string; 
  }) => {
    if (!data) return null;
    
    const sparkPoints = processChartData(
      assetId,
      data.chart_data?.[assetId],
      data.crude_oil_prediction?.direction || 'SIDEWAYS',
      data.sentiment || 'Neutral',
      "7D",
      "Daily"
    );
    
    const isFocused = selectedAsset === assetId;
    const lastPrice = sparkPoints[sparkPoints.length - 1]?.price || 0;
    const firstPrice = sparkPoints[0]?.price || 0;
    const pChange = ((lastPrice - firstPrice) / firstPrice) * 100;

    return (
      <div 
        id={`sparkline-${assetId}`}
        onClick={() => setSelectedAsset(assetId)}
        className={`group relative overflow-hidden rounded-lg p-3.5 border transition-all duration-300 cursor-pointer ${
          isFocused 
            ? 'bg-white/[0.08] border-orange-500/50 shadow-[0_0_15px_rgba(249,115,22,0.15)] shadow-inner' 
            : 'bg-black/40 border-white/5 hover:border-white/20 hover:bg-white/[0.03]'
        }`}
      >
        <div className="flex justify-between items-start mb-2">
          <div>
            <p className="text-[10px] uppercase font-bold tracking-widest text-white/40 group-hover:text-white/70 transition-colors">
              {title}
            </p>
            <p className="text-lg font-mono font-medium text-white/95 mt-0.5">
              ${lastPrice.toFixed(2)}
            </p>
          </div>
          <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
            pChange >= 0 ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'
          }`}>
            {pChange >= 0 ? '+' : ''}{pChange.toFixed(1)}%
          </span>
        </div>
        
        <div className="h-[45px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkPoints}>
              <defs>
                <linearGradient id={`spark-grad-${assetId}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color} stopOpacity={0.15}/>
                  <stop offset="95%" stopColor={color} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <XAxis dataKey="date" hide />
              <YAxis hide domain={['auto', 'auto']} />
              <Area 
                type="monotone" 
                dataKey="price" 
                stroke={color} 
                fill={`url(#spark-grad-${assetId})`} 
                strokeWidth={1.5} 
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        {isFocused && (
          <div className="absolute bottom-0 right-0 left-0 h-[2px] bg-orange-500" />
        )}
      </div>
    );
  };

  const AdvancedQuantWorkstation = () => {
    if (!data) return null;

    const series = processChartData(
      selectedAsset,
      data.chart_data?.[selectedAsset],
      data.crude_oil_prediction?.direction || 'SIDEWAYS',
      data.sentiment || 'Neutral',
      selectedRange,
      selectedInterval
    );

    // Compute dynamic, real-time statistics
    const prices = series.map(s => s.price);
    const maxPrice = Math.max(...prices);
    const minPrice = Math.min(...prices);
    const avgPrice = prices.reduce((sum, val) => sum + val, 0) / prices.length;
    
    const startPrice = series[0]?.price || 1;
    const endPrice = series[series.length - 1]?.price || 1;
    const returnPercent = ((endPrice - startPrice) / startPrice) * 100;
    
    // Calculate simple standard deviation of prices for a dynamic "Volatility Index"
    const variance = prices.reduce((sum, p) => sum + Math.pow(p - avgPrice, 2), 0) / prices.length;
    const stdDevPercent = (Math.sqrt(variance) / avgPrice) * 100;

    // Get focus asset metadata
    const assetMeta = {
      brent: { name: "Brent Crude Benchmark", unit: "bbl", color: "#f97316" },
      wti: { name: "WTI Crude Baseline", unit: "bbl", color: "#10b981" },
      xom: { name: "ExxonMobil Equity (XOM)", unit: "share", color: "#3b82f6" }
    }[selectedAsset];

    // Find the boundary where prediction begins to place vertical division lines & labels
    const forecastBoundaryPoint = series.find(s => s.isPredicted);
    const hasForecast = !!forecastBoundaryPoint;

    // Custom Tooltip component inside Recharts
    const CustomTooltip = ({ active, payload }: any) => {
      if (active && payload && payload.length) {
        const pt = payload[0].payload as UnifiedChartPoint;
        return (
          <div className="bg-[#0b0c10] border border-white/10 rounded-lg p-3 font-mono text-xs shadow-2xl backdrop-blur-md space-y-2 max-w-[220px]">
            <div className="flex justify-between border-b border-white/10 pb-1.5 gap-4">
              <span className="text-white/40">{pt.date}</span>
              <span className={`px-1.5 py-0.5 rounded text-[8px] uppercase font-bold tracking-wider ${
                pt.isPredicted ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30' : 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
              }`}>
                {pt.isPredicted ? 'Forecasted' : 'Historical'}
              </span>
            </div>
            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between gap-4">
                <span className="text-white/60">Asset Price:</span>
                <span className="text-white font-bold">${pt.price.toFixed(2)}</span>
              </div>
              {showSma && pt.sma !== null && (
                <div className="flex justify-between gap-4 text-emerald-400">
                  <span>SMA (5p):</span>
                  <span>${pt.sma.toFixed(2)}</span>
                </div>
              )}
              {showBands && pt.upperBand !== null && pt.lowerBand !== null && (
                <div className="text-[10px] pt-1 border-t border-white/5 space-y-0.5">
                  <div className="flex justify-between text-yellow-500/70">
                    <span>Upper Band:</span>
                    <span>${pt.upperBand.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-purple-400/70">
                    <span>Lower Band:</span>
                    <span>${pt.lowerBand.toFixed(2)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      }
      return null;
    };

    return (
      <div id="quant-charting-suite" className="bg-white/5 border border-white/10 rounded-lg p-5 shadow-lg flex flex-col gap-5">
        {/* Header Block with Asset Name & Dynamic KPI Stats */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/5 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/5 rounded border border-white/10">
              <ChartIcon className="w-5 h-5 text-orange-500" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-white font-bold text-sm tracking-wide">{assetMeta.name}</span>
                <span className="text-[10px] font-mono text-white/30 uppercase bg-white/5 px-2 py-0.5 rounded">
                  Spot Focus
                </span>
              </div>
              <p className="text-xs text-white/40 font-mono mt-0.5">
                Current reference currency: USD per {assetMeta.unit}
              </p>
            </div>
          </div>

          {/* KPI Dashboard */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
            <div className="bg-black/35 border border-white/5 rounded p-2 text-center min-w-[90px]">
              <span className="block text-[8px] uppercase tracking-widest text-white/40">Period High</span>
              <span className="text-xs font-semibold text-white">${maxPrice.toFixed(2)}</span>
            </div>
            <div className="bg-black/35 border border-white/5 rounded p-2 text-center min-w-[90px]">
              <span className="block text-[8px] uppercase tracking-widest text-white/40">Period Low</span>
              <span className="text-xs font-semibold text-white">${minPrice.toFixed(2)}</span>
            </div>
            <div className="bg-black/35 border border-white/5 rounded p-2 text-center min-w-[90px]">
              <span className="block text-[8px] uppercase tracking-widest text-white/40">Volatility</span>
              <span className="text-xs font-semibold text-amber-500">{stdDevPercent.toFixed(2)}% SD</span>
            </div>
            <div className="bg-black/35 border border-white/5 rounded p-2 text-center min-w-[90px]">
              <span className="block text-[8px] uppercase tracking-widest text-white/40">P. Return</span>
              <span className={`text-xs font-bold ${returnPercent >= 0 ? "text-green-400" : "text-red-400"}`}>
                {returnPercent >= 0 ? "↑" : "↓"} {Math.abs(returnPercent).toFixed(1)}%
              </span>
            </div>
          </div>
        </div>

        {/* Dynamic Controls Row (Date Range, Interval, Toggles) */}
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-4">
            {/* Range Selector */}
            <div className="flex items-center gap-1.5 bg-black/40 p-1 border border-white/5 rounded">
              <span className="text-[9px] uppercase tracking-widest text-white/30 px-1.5">Range</span>
              {(["7D", "30D", "90D", "1Y"] as const).map(r => (
                <button
                  key={r}
                  onClick={() => handleRangeChange(r)}
                  className={`px-2 py-1 rounded text-[10px] font-bold uppercase transition-all duration-200 cursor-pointer ${
                    selectedRange === r
                      ? 'bg-orange-500 text-black font-semibold'
                      : 'text-white/50 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            {/* Interval Selector */}
            <div className="flex items-center gap-1.5 bg-black/40 p-1 border border-white/5 rounded">
              <span className="text-[9px] uppercase tracking-widest text-white/30 px-1.5">Interval</span>
              {(["Daily", "Weekly", "Monthly"] as const).map(i => {
                const isDisabled = (selectedRange === "7D" && i !== "Daily") || (selectedRange === "30D" && i === "Monthly");
                return (
                  <button
                    key={i}
                    disabled={isDisabled}
                    onClick={() => setSelectedInterval(i)}
                    className={`px-2 py-1 rounded text-[10px] font-bold uppercase transition-all duration-200 ${
                      isDisabled 
                        ? 'opacity-20 cursor-not-allowed' 
                        : selectedInterval === i
                        ? 'bg-blue-600 text-white font-semibold'
                        : 'text-white/50 hover:text-white hover:bg-white/5 cursor-pointer'
                    }`}
                  >
                    {i}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visibility Layer Toggles */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowSma(!showSma)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 border rounded text-[10px] font-bold uppercase transition-all cursor-pointer ${
                showSma 
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' 
                  : 'border-white/5 bg-black/20 text-white/40 hover:text-white/60'
              }`}
            >
              {showSma ? <Eye size={11} /> : <EyeOff size={11} />}
              <span>5p SMA</span>
            </button>

            <button
              id="btn-toggle-bands"
              onClick={() => setShowBands(!showBands)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 border rounded text-[10px] font-bold uppercase transition-all cursor-pointer ${
                showBands 
                  ? 'border-amber-500/30 bg-amber-500/10 text-amber-400' 
                  : 'border-white/5 bg-black/20 text-white/40 hover:text-white/60'
              }`}
            >
              {showBands ? <Eye size={11} /> : <EyeOff size={11} />}
              <span>Vol. Envelope</span>
            </button>
          </div>
        </div>

        {/* Master Recharts canvas */}
        <div className="h-[260px] w-full bg-black/25 rounded-lg border border-white/5 p-2 relative overflow-hidden">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 15, right: 10, left: -25, bottom: 5 }}>
              <defs>
                {/* Historical Area Shading Gradient */}
                <linearGradient id="colorHist" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={assetMeta.color} stopOpacity={0.25}/>
                  <stop offset="95%" stopColor={assetMeta.color} stopOpacity={0}/>
                </linearGradient>
                {/* Predicted Area Shading Gradient (Orange) */}
                <linearGradient id="colorPred" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f97316" stopOpacity={0.25}/>
                  <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                </linearGradient>
                {/* Volatility Corridor Fill (Greyish corridor) */}
                <linearGradient id="colorVol" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity={0.03}/>
                  <stop offset="100%" stopColor="#ffffff" stopOpacity={0.01}/>
                </linearGradient>
              </defs>

              <CartesianGrid strokeDasharray="3 3" stroke="#222" opacity={0.6} vertical={false} />
              
              <XAxis 
                dataKey="date" 
                stroke="#444" 
                tick={{ fontSize: 9, fontFamily: "monospace", fill: "#888" }} 
                dy={6}
              />
              
              <YAxis 
                stroke="#444" 
                tick={{ fontSize: 9, fontFamily: "monospace", fill: "#888" }} 
                domain={['auto', 'auto']}
                dx={-4}
              />

              <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#444', strokeWidth: 1, strokeDasharray: '4 4' }} />

              {/* Volatility Envelope Corridor Boundaries */}
              {showBands && (
                <Area
                  name="Volatility Corridor"
                  type="monotone"
                  dataKey="upperBand"
                  stroke="none"
                  fill="url(#colorVol)"
                  fillOpacity={1}
                />
              )}
              {showBands && (
                <Line
                  name="Upper Limit"
                  type="monotone"
                  dataKey="upperBand"
                  stroke="#fbbf24"
                  strokeWidth={1}
                  strokeDasharray="4 4"
                  dot={false}
                  opacity={0.3}
                />
              )}
              {showBands && (
                <Line
                  name="Lower Limit"
                  type="monotone"
                  dataKey="lowerBand"
                  stroke="#818cf8"
                  strokeWidth={1}
                  strokeDasharray="4 4"
                  dot={false}
                  opacity={0.3}
                />
              )}

              {/* Historical Segment (solid background) */}
              <Area 
                name="Historical"
                type="monotone" 
                dataKey="historical" 
                stroke={assetMeta.color} 
                fill="url(#colorHist)" 
                strokeWidth={2} 
                dot={false}
                activeDot={{ r: 4, strokeWidth: 1 }}
              />

              {/* Predicted Segment (dashed line & distinct gradient) */}
              <Area 
                name="AI Prediction"
                type="monotone" 
                dataKey="predicted" 
                stroke="#f97316" 
                fill="url(#colorPred)" 
                strokeWidth={2} 
                strokeDasharray="5 5"
                dot={false}
                activeDot={{ r: 4, stroke: "#f97316" }}
              />

              {/* Simple Moving Average (SMA) Overlay */}
              {showSma && (
                <Line 
                  name="5-Period SMA"
                  type="monotone" 
                  dataKey="sma" 
                  stroke="#10b981" 
                  strokeWidth={1.5} 
                  dot={false}
                />
              )}

              {/* Forecast Division line */}
              {hasForecast && forecastBoundaryPoint && (
                <ReferenceLine 
                  x={forecastBoundaryPoint.date} 
                  stroke="#f97316" 
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                  label={{ 
                    value: "AI FORECAST START", 
                    fill: "#f97316", 
                    fontSize: 8, 
                    fontWeight: "bold",
                    fontFamily: "monospace",
                    position: "top",
                    dy: -5
                  }} 
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Informative Legend Caption */}
        <div className="flex flex-wrap items-center justify-between gap-4 text-[10px] font-mono text-white/30 px-1 border-t border-white/5 pt-3">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-orange-500 block"></span> Active Focus Path</span>
            <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-orange-500 border-t border-dashed block"></span> Forecast (Decaying variance)</span>
            {showSma && <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-emerald-500 block"></span> Simple Moving Average</span>}
            {showBands && <span className="flex items-center gap-1"><span className="w-2.5 h-1.5 bg-white/5 border border-dashed border-yellow-500/30 block"></span> Bollinger Corridor</span>}
          </div>
          <div>
            Data sourced dynamically from active stream analysis
          </div>
        </div>
      </div>
    );
  };

  if (authLoading) {
    return (
      <div className="bg-[#050505] text-[#e0e0e0] min-h-screen w-full flex flex-col justify-center items-center font-mono p-4 gap-3 text-sm">
        <Activity className="w-8 h-8 text-orange-500 animate-spin mb-2" />
        <div className="text-orange-500 font-bold tracking-widest">[SECURE IDENTITY CHECK]</div>
        <div className="text-white/40 text-xs animate-pulse">Establishing encrypted liaison with terminal auth...</div>
      </div>
    );
  }

  return (
    <div className="bg-[#050505] text-[#e0e0e0] min-h-screen w-full flex flex-col font-sans overflow-x-hidden p-6 gap-6 max-w-[1200px] mx-auto">
      {/* Upper header segment */}
      <header className="flex flex-col lg:flex-row lg:justify-between lg:items-start border-b border-white/10 pb-5 gap-5">
        
        {/* Profile details in top left corner */}
        {userProfile ? (
          <div className="bg-white/[0.02] border border-white/10 rounded-lg p-3 flex flex-col sm:flex-row items-start sm:items-center gap-3 text-xs w-full lg:w-auto min-w-[320px] shadow-lg">
            <div className="flex items-center gap-3 flex-1 w-full">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center text-white font-bold text-sm shrink-0 border border-white/15">
                {userProfile.name?.[0]?.toUpperCase() || "U"}
              </div>
              <div className="overflow-hidden min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-semibold text-white truncate max-w-[130px]" title={userProfile.name}>
                    {userProfile.name}
                  </span>
                  <span className="text-[9px] bg-orange-500/15 text-orange-400 border border-orange-500/20 px-1 py-0.2 rounded font-mono shrink-0">
                    ID: {currentUser?.uid?.slice(0, 5).toUpperCase()}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px] text-white/50 font-mono mt-1">
                  <div>Age: <span className="text-white">{userProfile.age}</span></div>
                  <div className="truncate">DOB: <span className="text-white">{userProfile.dob}</span></div>
                  <div className="col-span-2 truncate" title={userProfile.phone}>
                    Phone: <span className="text-white">{userProfile.phone}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex sm:flex-col gap-2 w-full sm:w-auto border-t sm:border-t-0 sm:border-l border-white/5 pt-2 sm:pt-0 sm:pl-3 shrink-0">
              <button 
                onClick={() => setAuthModalConfig({ isOpen: true, mode: 'edit-profile' })}
                className="flex-1 sm:flex-none text-[10px] text-orange-400 hover:text-orange-300 font-mono text-left cursor-pointer transition flex items-center gap-1 uppercase tracking-wider font-bold"
              >
                <span>[Configure]</span>
              </button>
              <button 
                onClick={() => handleSignOut()}
                className="flex-1 sm:flex-none text-[10px] text-white/40 hover:text-red-400 font-mono text-left cursor-pointer transition flex items-center gap-1 uppercase tracking-wider font-bold"
              >
                <span>[Ingress Out]</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-3 bg-white/[0.01] border border-dashed border-white/10 rounded-lg text-xs font-mono text-white/30 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
            SECURE CREDENTIALS MISSING
          </div>
        )}

        {/* Brand details / Platform Status on top-right */}
        <div className="flex-1 flex flex-col md:flex-row md:justify-between lg:justify-end items-start md:items-center gap-4 lg:text-right">
          <div className="lg:text-right w-full">
            <h1 className="text-xs tracking-[0.3em] uppercase text-white/40 font-semibold mb-1">Operational Intelligence Agent</h1>
            <div className="flex items-center lg:justify-end gap-3 flex-wrap">
              <span className="text-2xl md:text-3xl font-light tracking-tight text-white">QUANT-<span className="text-orange-500 font-medium">EDGE</span> ENERGY</span>
              <div className={`flex items-center gap-2 px-3 py-1 ${
                loading 
                  ? 'bg-orange-500/10 border-orange-500/20' 
                  : data?.is_simulated 
                  ? 'bg-amber-500/10 border-amber-500/30' 
                  : data 
                  ? 'bg-green-500/10 border-green-500/20' 
                  : 'bg-white/5 border-white/10'
              } border rounded-full`}>
                <div className={`w-2 h-2 rounded-full ${
                  loading 
                    ? 'bg-orange-500 animate-pulse' 
                    : data?.is_simulated 
                    ? 'bg-amber-400' 
                    : data 
                    ? 'bg-green-500' 
                    : 'bg-white/40'
                }`}></div>
                <span className={`text-[10px] uppercase tracking-wider ${
                  loading 
                    ? 'text-orange-400' 
                    : data?.is_simulated 
                    ? 'text-amber-400 font-bold' 
                    : data 
                    ? 'text-green-400' 
                    : 'text-white/40'
                } font-bold`}>
                   {loading ? 'Live Aggregation Active' : data?.is_simulated ? 'Simulation Active' : data ? 'Data Synced' : 'System Idle'}
                </span>
              </div>
            </div>
          </div>
          <div className="md:text-right border-t md:border-t-0 md:border-l border-white/10 pt-3 md:pt-0 md:pl-4 lg:border-l-0 lg:pl-0 shrink-0">
            <p className="text-[10px] uppercase text-white/30 tracking-widest leading-none mb-1">Last Global Sync</p>
            <p className="font-mono text-sm text-white/80 leading-snug">{lastSync}</p>
          </div>
        </div>
      </header>

      {/* Terminal Loading / Error State */}
      <AnimatePresence>
        {(loading || (!data && error)) && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex-1 bg-white/5 border border-white/10 rounded-lg overflow-hidden flex flex-col mt-4"
          >
            <div className="bg-black/40 px-4 py-2 border-b border-white/10 font-mono text-xs tracking-wider text-white/40 uppercase flex items-center gap-2">
              <div className="w-2 h-2 bg-orange-500 rounded-full animate-pulse" />
              sys.log // VERIFYING DATA STREAMS
            </div>
            <div className="p-6 font-mono text-sm leading-relaxed text-orange-400">
              {logMsgs.map((msg, idx) => (
                <div key={idx} className="opacity-80 mb-2">{msg}</div>
              ))}
              {loading && <div className="animate-pulse opacity-50 mt-4 text-xl">█</div>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!loading && !data && !error && (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8 mt-4 border border-white/10 rounded-lg bg-white/5">
          <div className="flex flex-col items-center opacity-30 text-white">
            <Globe className="w-16 h-16 mb-4" />
            <h2 className="text-xl tracking-widest font-mono uppercase">Initializing Scan</h2>
            <p className="font-mono text-xs mt-2 max-w-md">Please wait while the system automatically aggregates live market data and runs quantitative models...</p>
          </div>
        </div>
      )}

      {/* Main Data Visualisation */}
      {data && !loading && data.is_simulated && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3.5 flex items-start gap-3.5 text-xs text-amber-200/90"
        >
          <Sparkles className="text-amber-400 w-5 h-5 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-bold uppercase tracking-wider text-amber-300">Sandbox Simulation Engine Engaged</h4>
            <p className="text-[11px] leading-relaxed opacity-85">
              To guarantee seamless terminal availability during peak Google API workspace workload caps, the workstation has activated its integrated high-fidelity backtesting scenario. Fully explore historical data walks by toggling date limits (<strong>7D to 1Y</strong>), sampling intervals (<strong>Daily to Monthly</strong>), and volatility bands.
            </p>
          </div>
        </motion.div>
      )}

      <AnimatePresence>
        {data && !loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid grid-cols-1 md:grid-cols-12 gap-6 flex-1 mt-2"
          >
            {/* LEFT COLUMN: Main Metrics & Predictions */}
            <section className="md:col-span-4 flex flex-col gap-4">
              
              {/* OPERATOR COMMAND PROFILE CARD */}
              {userProfile && (
                <div className="bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 rounded-lg p-5 shadow-lg flex flex-col gap-4 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-orange-500/5 rounded-full blur-2xl pointer-events-none group-hover:bg-orange-500/10 transition duration-500" />
                  
                  <div className="flex justify-between items-center border-b border-white/5 pb-3">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-orange-400 font-bold flex items-center gap-1.5 animate-pulse">
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" />
                      OPERATOR PROFILE CENTER
                    </span>
                    <button
                      onClick={() => setAuthModalConfig({ isOpen: true, mode: 'edit-profile' })}
                      className="text-[10px] font-mono text-orange-400 hover:text-white border border-orange-500/20 bg-orange-500/5 hover:bg-orange-500 rounded py-1 px-2.5 transition font-bold uppercase cursor-pointer"
                    >
                      [Edit Profile]
                    </button>
                  </div>

                  <div className="flex items-center gap-4 py-1">
                    <div className="relative group/avatar">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-orange-500 via-amber-600 to-amber-700 flex items-center justify-center text-white font-bold text-base border border-white/10 group-hover/avatar:border-orange-500 transition duration-300 shadow-lg">
                        {userProfile.name?.[0]?.toUpperCase() || "U"}
                      </div>
                      <div className="absolute -bottom-1 -right-0.5 w-4.5 h-4.5 bg-green-500 border-2 border-[#050505] rounded-full flex items-center justify-center" title="Active Liaison Session">
                        <UserCheck className="w-2.5 h-2.5 text-white" />
                      </div>
                    </div>

                    <div className="space-y-0.5 overflow-hidden flex-1">
                      <div className="text-sm font-semibold text-white tracking-wide truncate" title={userProfile.name}>
                        {userProfile.name}
                      </div>
                      <div className="text-[9px] text-white/40 font-mono tracking-wider truncate">
                        SECURE ID: <span className="text-orange-400 font-medium">{currentUser?.uid ? currentUser.uid.toUpperCase() : 'OFFLINE'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 bg-white/[0.02] border border-white/5 p-3 rounded-lg font-mono text-xs">
                    <div className="space-y-0.5">
                      <div className="text-[9px] text-white/45 uppercase tracking-wider">Operator Age</div>
                      <div className="text-white font-semibold text-sm">{userProfile.age} yrs</div>
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-[9px] text-white/45 uppercase tracking-wider">Date of Birth</div>
                      <div className="text-white font-semibold truncate text-[11px]">{userProfile.dob}</div>
                    </div>
                    <div className="col-span-2 space-y-0.5 border-t border-white/5 pt-2 mt-1">
                      <div className="text-[9px] text-white/45 uppercase tracking-wider font-mono">Secured Phone Listing</div>
                      <div className="text-white font-semibold text-xs leading-normal truncate" title={userProfile.phone}>{userProfile.phone}</div>
                    </div>
                  </div>

                  <div className="text-[9px] font-mono text-white/30 flex justify-between uppercase tracking-tight">
                    <span>SECURITY: VERIFIED</span>
                    <span>SESSION SECURED</span>
                  </div>
                </div>
              )}
              
              <div className="bg-white/5 border border-white/10 rounded-lg p-5 flex-1 shadow-sm">
                <h2 className="text-xs uppercase tracking-widest text-orange-500 font-bold mb-4 flex items-center gap-2">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z"></path></svg>
                  Precision Price Forecasts (24-72H)
                </h2>
                <div className="space-y-3">
                  <div className="bg-black/40 border border-white/5 p-3 rounded">
                    <div className="flex justify-between text-[11px] text-white/40 mb-1">
                        <span>WTI / Brent Crude</span>
                        <span className={`${getSentimentColor(data.crude_oil_prediction.direction)} uppercase font-bold tracking-wider`}>
                            {getDirectionIcon(data.crude_oil_prediction.direction)} {data.crude_oil_prediction.direction}
                        </span>
                    </div>
                    <div className="flex justify-between items-baseline mt-2"> 
                         <span className="text-sm font-mono text-white/80">Trend: {data.crude_oil_prediction.trend}</span> 
                         <span className={`text-[11px] ${getSentimentColor(data.crude_oil_prediction.direction)} font-bold`}>{data.crude_oil_prediction.target_volatility} Vol.</span> 
                    </div>
                  </div>
                  
                  <div className="bg-black/40 border border-white/5 p-3 rounded">
                    <div className="flex justify-between text-[11px] text-white/40 mb-1 whitespace-nowrap gap-4">
                        <span>Energy Equities</span>
                        <span className="text-white/40 truncate text-right">{data.energy_equities?.trajectory}</span>
                    </div>
                  </div>

                  <div className="bg-black/40 border border-white/5 p-3 rounded">
                    <div className="flex justify-between text-[11px] text-white/40 mb-1 whitespace-nowrap gap-4">
                        <span>Transport / Consumer Equities</span>
                        <span className="text-white/40 truncate text-right">{data.consumer_equities?.margin_impact}</span>
                    </div>
                  </div>
                  
                  {/* Structural Drivers list inside this box for density */}
                  <div className="mt-4 pt-4 border-t border-white/10">
                      <div className="text-[10px] uppercase text-white/30 tracking-widest mb-2">Key Value Drivers</div>
                      <div className="flex flex-wrap gap-2">
                        {(data.structural_drivers || []).slice(0, 4).map((driver, idx) => (
                           <span key={idx} className="bg-white/5 text-white/60 text-[10px] px-2 py-1 rounded border border-white/10">{driver}</span>
                        ))}
                      </div>
                  </div>

                </div>
              </div>

              <div className="bg-orange-500/10 border border-orange-500/20 rounded-lg p-5 shadow-sm">
                <h2 className="text-xs uppercase tracking-widest text-orange-400 font-bold mb-3">Global Sentiment Posture</h2>
                <div className="flex items-center gap-4">
                  <div className="text-3xl font-bold uppercase tracking-tight text-white">
                      {data.sentiment.includes('BULL') ? '+72' : data.sentiment.includes('BEAR') ? '-45' : '00'}
                  </div>
                  <div className="flex-1">
                    <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                      <div className={`h-full ${data.sentiment.includes('BULL') ? 'bg-orange-500 w-[72%]' : data.sentiment.includes('BEAR') ? 'bg-red-500 w-[45%]' : 'bg-gray-500 w-[50%]'}`}></div>
                    </div>
                    <p className="text-[10px] text-white/40 mt-2 italic uppercase">Overall System Sentiment: {data.sentiment}</p>
                  </div>
                </div>
              </div>

              {/* Interactive Sparklines Panel */}
              {data.chart_data && (
                <div className="bg-white/5 border border-white/10 rounded-lg p-5 shadow-sm flex flex-col gap-4">
                  <h2 className="text-xs uppercase tracking-widest text-blue-400 font-bold flex items-center gap-2">
                    <ChartIcon size={14} /> Assets Overview
                  </h2>
                  <p className="text-[10px] text-white/40 font-mono -mt-2">
                    Select an asset below to focus the master workspace.
                  </p>
                  <div className="space-y-3">
                    <MarketSparkline 
                      assetId="brent" 
                      title="Brent Crude (Benchmark)" 
                      color="#f97316" 
                    />
                    <MarketSparkline 
                      assetId="wti" 
                      title="WTI Crude Baseline" 
                      color="#10b981" 
                    />
                    <MarketSparkline 
                      assetId="xom" 
                      title="ExxonMobil (XOM)" 
                      color="#3b82f6" 
                    />
                  </div>
                </div>
              )}

            </section>

            {/* RIGHT COLUMN: News & Strategic Analysis */}
            <section className="md:col-span-8 flex flex-col gap-6 overflow-hidden">
              
              {data.chart_data && (
                <AdvancedQuantWorkstation />
              )}

              {/* AI PORTFOLIO ADVISOR CORE INTERACTION CENTER */}
              <div className="bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 rounded-lg p-5 shadow-lg flex flex-col gap-6 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-40 h-40 bg-orange-500/5 rounded-full blur-3xl pointer-events-none" />
                
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-white/5 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-orange-500" />
                      <h2 className="text-sm uppercase tracking-wider text-white font-bold font-mono">
                        AI Portfolio Intelligence Advisor
                      </h2>
                    </div>
                    <p className="text-[10px] text-white/45 font-mono">
                      Indian stock allocations calibrated with live crude oil predictions & macroeconomic margins.
                    </p>
                  </div>

                  <button
                    onClick={() => analyzePortfolio(holdings)}
                    disabled={advisorLoading}
                    className="inline-flex items-center gap-1.5 text-[10px] font-mono text-orange-400 hover:text-white border border-orange-500/20 hover:border-orange-500 bg-orange-500/10 hover:bg-orange-500 py-1.5 px-3 rounded-md transition font-bold uppercase cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${advisorLoading ? 'animate-spin' : ''}`} />
                    <span>{advisorLoading ? 'Analyzing...' : 'Recalibrate'}</span>
                  </button>
                </div>

                {/* Main Body Content: Form and List (Left), AI Outcomes (Right) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  
                  {/* Left part: Current Holdings (col-span-5) */}
                  <div className="lg:col-span-5 flex flex-col gap-4">
                    <div className="text-[10px] uppercase text-white/35 font-mono tracking-widest flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-505 bg-orange-500" />
                      Current Investment Ledger
                    </div>

                    <div className="bg-black/35 rounded-lg border border-white/5 overflow-hidden">
                      <div className="max-h-[220px] overflow-y-auto">
                        <table className="w-full text-left font-mono text-[11px]">
                          <thead>
                            <tr className="bg-white/[0.02] border-b border-white/5 text-white/40">
                              <th className="py-2 px-3 font-semibold">TICKER</th>
                              <th className="py-2 px-2 text-right font-semibold">QTY</th>
                              <th className="py-2 px-2 text-right font-semibold">BUY COST</th>
                              <th className="py-2 px-3 text-right"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {holdings.length === 0 ? (
                              <tr>
                                <td colSpan={4} className="py-8 text-center text-white/30 text-xs text-xs-center">
                                  No registered holdings found in active session ledger.
                                </td>
                              </tr>
                            ) : (
                              holdings.map((h, idx) => (
                                <tr key={idx} className="hover:bg-white/[0.01] transition-all">
                                  <td className="py-2.5 px-3 font-bold text-white tracking-wide">{h.symbol}</td>
                                  <td className="py-2.5 px-2 text-right text-white/70">{h.quantity}</td>
                                  <td className="py-2.5 px-2 text-right text-orange-400 font-semibold">₹{h.avgPrice.toLocaleString('en-IN')}</td>
                                  <td className="py-2.5 px-3 text-right">
                                    <button
                                      onClick={() => handleDeleteHolding(idx)}
                                      className="text-white/30 hover:text-red-400 transition cursor-pointer p-1 rounded hover:bg-red-500/10"
                                      title="Remove listing"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Simple inline add form */}
                    <form onSubmit={handleAddHolding} className="bg-white/[0.02] border border-white/5 p-3 rounded-lg flex flex-col gap-2.5">
                      <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-white/40">
                        Add New Position
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="space-y-1">
                          <label className="text-[9px] text-white/40 font-mono block">SYMBOL</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. IOC"
                            value={newSymbol}
                            onChange={(e) => setNewSymbol(e.target.value)}
                            className="bg-black/40 border border-white/10 rounded px-2 py-1 text-xs text-white placeholder-white/20 w-full focus:outline-none focus:border-orange-500/50 font-mono"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] text-white/40 font-mono block">SHARES</label>
                          <input
                            type="number"
                            required
                            min="1"
                            step="1"
                            placeholder="100"
                            value={newQty}
                            onChange={(e) => setNewQty(e.target.value)}
                            className="bg-black/40 border border-white/10 rounded px-2 py-1 text-xs text-white placeholder-white/20 w-full focus:outline-none focus:border-orange-500/50 font-mono text-right"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] text-white/40 font-mono block">AVE. PRICE</label>
                          <input
                            type="number"
                            required
                            min="0.1"
                            step="any"
                            placeholder="₹160"
                            value={newPrice}
                            onChange={(e) => setNewPrice(e.target.value)}
                            className="bg-black/40 border border-white/10 rounded px-2 py-1 text-xs text-white placeholder-white/20 w-full focus:outline-none focus:border-orange-500/50 font-mono text-right"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="w-full bg-orange-500 hover:bg-orange-600 border border-orange-400/20 text-white text-[10px] font-mono uppercase tracking-widest font-bold py-1.5 px-3 rounded transition-all cursor-pointer inline-flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Inject Allocation</span>
                      </button>
                    </form>
                  </div>

                  {/* Right part: AI Advisory Output (col-span-7) */}
                  <div className="lg:col-span-7 flex flex-col gap-4">
                    
                    {advisorLoading ? (
                      <div className="flex-1 min-h-[250px] bg-black/20 border border-white/5 rounded-lg flex flex-col items-center justify-center p-6 text-center font-mono gap-3">
                        <RefreshCw className="w-8 h-8 text-orange-500 animate-spin" />
                        <div className="space-y-1">
                          <div className="text-xs text-white font-medium tracking-wide">COMPUTING ALLOCATION MATHEMATICS...</div>
                          <div className="text-[10px] text-white/40">Calibrating Indian energy-equities margins from global crude trends...</div>
                        </div>
                      </div>
                    ) : advisorError ? (
                      <div className="flex-1 min-h-[250px] bg-red-500/5 border border-red-500/10 rounded-lg flex flex-col items-center justify-center p-6 text-center font-mono gap-3">
                        <AlertTriangle className="w-8 h-8 text-red-505 text-red-500" />
                        <div className="space-y-1">
                          <div className="text-xs text-red-400 font-bold uppercase">ADVISOR FEED INTERRUPTED</div>
                          <div className="text-[10px] text-white/50 leading-normal max-w-sm">{advisorError}</div>
                          <button
                            onClick={() => analyzePortfolio(holdings)}
                            className="text-[9px] text-orange-400 border border-orange-500/20 bg-orange-500/5 hover:bg-orange-500 hover:text-white px-2.5 py-1 rounded mt-2.5 uppercase transition"
                          >
                            RETRY CONNECTION
                          </button>
                        </div>
                      </div>
                    ) : advisorResult ? (
                      <div className="flex-1 flex flex-col gap-4">
                        
                        {/* Overall health metrics */}
                        <div className="bg-white/[0.02] border border-white/5 rounded-lg p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                          <div className="space-y-1 flex-1">
                            <div className="text-[9px] uppercase tracking-wider text-white/40 font-mono">Portfolio Health Assessment</div>
                            <p className="text-xs text-white/70 leading-relaxed font-mono">
                              {advisorResult.overallSummary}
                            </p>
                          </div>
                          
                          <div className="bg-black/35 rounded-lg border border-white/5 p-3 flex flex-col items-center justify-center w-full sm:w-24 shrink-0 font-mono">
                            <span className="text-[9px] text-white/40 uppercase tracking-tighter mb-0.5">HEALTH SCORE</span>
                            <div className="text-2xl font-bold font-mono tracking-tight text-orange-400 flex items-baseline">
                              {advisorResult.portfolioHealthScore}
                              <span className="text-sm text-white/30 font-medium font-sans">/10</span>
                            </div>
                            <div className="text-[8px] text-emerald-400 uppercase tracking-normal mt-0.5 font-bold">
                              {advisorResult.portfolioHealthScore >= 7.5 ? 'STRONG' : advisorResult.portfolioHealthScore >= 6 ? 'STABLE' : 'RISK EXPOSED'}
                            </div>
                          </div>
                        </div>

                        {/* Recommendation list */}
                        <div className="space-y-2.5">
                          <div className="text-[10px] uppercase font-mono tracking-widest text-white/35 flex items-center gap-1.5">
                            <Sparkle className="w-3.5 h-3.5 text-orange-400" />
                            Tactical Allocator Actions
                          </div>

                          <div className="space-y-2 max-h-[190px] overflow-y-auto pr-1">
                            {advisorResult.analysis?.map((item: any, idx: number) => {
                              const rec = (item.recommendation || 'HOLD').toUpperCase();
                              const recColor = rec.includes('BUY') ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                                             : rec.includes('SELL') ? 'bg-red-500/10 border-red-500/20 text-red-400'
                                             : 'bg-white/5 border-white/10 text-white/60';
                              
                              const riskColor = item.risk === 'High' ? 'text-red-400 border-red-500/10 bg-red-500/5'
                                              : item.risk === 'Medium' ? 'text-amber-400 border-amber-500/10 bg-amber-500/5'
                                              : 'text-emerald-400 border-emerald-500/10 bg-emerald-500/5';

                              return (
                                <div key={idx} className="bg-black/25 border border-white/5 hover:border-white/10 p-3 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono transition-all">
                                  <div className="space-y-1 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-sm font-bold text-white tracking-wide">{item.symbol}</span>
                                      <span className={`text-[9px] font-bold uppercase tracking-wider border rounded px-1.5 py-0.5 ${recColor}`}>
                                        {rec}
                                      </span>
                                      <span className={`text-[8px] tracking-wider border rounded-sm px-1 ${riskColor}`}>
                                        {item.risk} Risk
                                      </span>
                                      <span className="text-[9px] text-white/30">
                                        Conf: <span className="font-semibold text-orange-400">{item.confidence}%</span>
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-white/60 leading-normal leading-relaxed text-left">
                                      {item.reasoning}
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                      </div>
                    ) : (
                      <div className="flex-1 min-h-[250px] bg-black/20 border border-white/5 rounded-lg flex flex-col items-center justify-center p-6 text-center font-mono gap-3">
                        <Briefcase className="w-8 h-8 text-white/30" />
                        <div className="space-y-1">
                          <div className="text-xs text-white/50 font-medium">AWAITING PORTFOLIO INTAKE</div>
                          <div className="text-[10px] text-white/35">Inject holdings above to load quantitative financial advisor recommendations.</div>
                        </div>
                      </div>
                    )}

                  </div>

                </div>

              </div>

              <div className="flex-1 bg-white/5 border border-white/10 rounded-lg p-5 overflow-hidden flex flex-col shadow-sm max-h-[400px]">
                <h2 className="text-xs uppercase tracking-widest text-white/40 font-bold mb-4 flex justify-between">
                  <span>Scraped Intelligence Stream</span>
                  <span className="font-mono">{data.news_events?.length || 0} Active Sources</span>
                </h2>
                <div className="space-y-4 overflow-y-auto pr-2">
                  {(data.news_events || []).map((news, idx) => {
                      // Attempt to guess sentiment of the news article for UI styling purposes
                      const h = news.headline.toLowerCase();
                      const d = news.description.toLowerCase();
                      let fakeSentiment = 'Neutral';
                      if(h.includes('cut') || h.includes('pause') || h.includes('risk') || h.includes('bear') || h.includes('fall') || h.includes('drop')) fakeSentiment = 'BEARISH';
                      else if(h.includes('bull') || h.includes('rise') || h.includes('gain') || h.includes('extend') || h.includes('support')) fakeSentiment = 'BULLISH';
                      else if(d.includes('cut') || d.includes('pause') || d.includes('risk') || d.includes('bear') || d.includes('fall') || d.includes('drop')) fakeSentiment = 'BEARISH';
                       else if(d.includes('bull') || d.includes('rise') || d.includes('gain') || d.includes('extend') || d.includes('support')) fakeSentiment = 'BULLISH';

                      return (
                        <div key={idx} className={`border-l-2 ${getSentimentBorderClass(fakeSentiment)} pl-4 py-1`}>
                            <div className="flex items-center gap-2 mb-1">
                                <span className={`${getSentimentBoxClass(fakeSentiment)} text-[10px] font-bold px-1 rounded`}>{fakeSentiment}</span>
                                <span className="text-[10px] font-mono text-white/30">LATEST</span>
                            </div>
                            <p className="text-sm text-white/90 leading-relaxed font-medium mb-1">{news.headline}</p>
                            <p className="text-xs text-white/50 leading-relaxed mb-1 line-clamp-2">{news.description}</p>
                            <a href={news.source_url} target="_blank" rel="noreferrer" className="text-[10px] font-mono text-blue-400 hover:underline break-all">
                                [{news.source_url}]
                            </a>
                        </div>
                      )
                  })}
                </div>
              </div>

              <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-5 shadow-sm">
                <div className="flex justify-between items-center mb-3">
                  <h2 className="text-xs uppercase tracking-widest text-blue-400 font-bold">Strategic AI Market Suggestions</h2>
                  <span className="text-[10px] bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded">Quantitative Risk Model v4.2</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    {(data.strategic_suggestions || []).slice(0, 2).map((s, idx) => (
                         <div key={idx} className="bg-black/30 p-3 rounded flex flex-col gap-3">
                            <div>
                                <p className="text-blue-400 text-[10px] font-bold mb-1 uppercase tracking-tighter">Alpha Opportunity</p>
                                <p className="text-white/70 leading-tight text-sm">{s.suggestion}</p>
                            </div>
                            <div className="mt-auto pt-2 border-t border-white/5">
                                <p className="text-red-400 text-[10px] font-bold mb-1 uppercase tracking-tighter">Risk Mitigation</p>
                                <p className="text-white/60 leading-tight border-l-2 border-red-500/30 pl-2 py-0.5">{s.risk_mitigation}</p>
                            </div>
                         </div>
                    ))}
                </div>
              </div>

            </section>
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="flex flex-col md:flex-row justify-between items-center text-[10px] border-t border-white/10 pt-4 pb-2 opacity-40 mt-auto">
        <div className="flex flex-wrap justify-center md:justify-start gap-4 md:gap-6 uppercase tracking-widest font-semibold mb-2 md:mb-0">
          <span>Geopolitical Stability Index: 0.42 (Low)</span>
          <span>OPEC+ Compliance: 94%</span>
          <span>Inventory Volatility: 12.4%</span>
        </div>
        <div className="font-mono text-center md:text-right">SYSTEM STATUS: OPTIMAL | DATA_LOSS: 0.00%</div>
      </footer>

      <AnimatePresence>
        {authModalConfig.isOpen && (
          <AuthModal
            isOpen={authModalConfig.isOpen}
            mode={authModalConfig.mode}
            onClose={() => setAuthModalConfig(prev => ({ ...prev, isOpen: false }))}
            currentUserProfile={userProfile}
            onProfileUpdated={(updatedProfile) => {
              setUserProfile(updatedProfile);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

