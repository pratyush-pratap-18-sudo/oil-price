/**
 * Chart Processor and Data Generator for Quant-Edge Energy Terminal.
 * Provides seeded, mathematically realistic historical and predicted market paths,
 * moving averages, and volatility envelopes (Bollinger-style bands) for customizable ranges and intervals.
 */

export interface UnifiedChartPoint {
  date: string;       // Formatted date string (e.g., "May 12" or "Q1 2026")
  rawDate: Date;
  price: number;      // Current price (or main line price)
  predicted: number | null; // Predicted price line (null for historical segment)
  historical: number | null; // Historical price line (null for predicted segment)
  sma: number | null; // Simple Moving Average
  upperBand: number | null; // Upper Volatility Band
  lowerBand: number | null; // Lower Volatility Band
  isPredicted: boolean;
}

// Simple seeded random generator for deterministic paths based on a string seed
function seededRandom(seedStr: string) {
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = seedStr.charCodeAt(i) + ((hash << 5) - hash);
  }
  return function() {
    const x = Math.sin(hash++) * 10000;
    return x - Math.floor(x);
  };
}

/**
 * Generates an interactive timeseries based on baseline reports, trend directions, range, and interval.
 * Supports:
 * - Date Ranges: "7D", "30D", "90D", "1Y"
 * - Intervals: "Daily", "Weekly", "Monthly"
 */
export function processChartData(
  assetId: "wti" | "brent" | "xom",
  baseChartData: { time: string; price: number }[] | undefined,
  direction: string, // "UP", "DOWN", "SIDEWAYS"
  sentiment: string, // "Bullish", "Bearish", "Neutral"
  range: "7D" | "30D" | "90D" | "1Y",
  interval: "Daily" | "Weekly" | "Monthly"
): UnifiedChartPoint[] {
  // 1. Determine baseline anchors
  let basePrice = 75;
  if (assetId === "brent") basePrice = 80;
  if (assetId === "xom") basePrice = 115;

  // If we have actual server data points, use them as anchor reference
  if (baseChartData && baseChartData.length > 0) {
    const lastPoint = baseChartData[baseChartData.length - 1];
    if (lastPoint && typeof lastPoint.price === 'number') {
      basePrice = lastPoint.price;
    }
  }

  // Determine trend coefficients based on direction
  const dir = direction.toUpperCase();
  const sent = sentiment.toUpperCase();
  let trendSlope = 0;
  
  if (dir.includes("UP") || sent.includes("BULL")) {
    trendSlope = 0.0012; // Modest uptrend
  } else if (dir.includes("DOWN") || sent.includes("BEAR")) {
    trendSlope = -0.0012; // Modest downtrend
  } else {
    trendSlope = 0.0001; // Sideways
  }

  // Adjust slope slightly for assets (e.g., equities might trend differently)
  if (assetId === "xom") {
    trendSlope *= 0.8; // XOM is slightly less volatile than crude Brent/WTI directly
  }

  // 2. Setup date limits relative to the current live date
  const baseDate = new Date();
  
  // Total days back for history & ahead for forecast
  let historyDays = 30;
  let forecastDays = 7;

  switch (range) {
    case "7D":
      historyDays = 7;
      forecastDays = 3;
      break;
    case "30D":
      historyDays = 30;
      forecastDays = 10;
      break;
    case "90D":
      historyDays = 90;
      forecastDays = 20;
      break;
    case "1Y":
      historyDays = 365;
      forecastDays = 45;
      break;
  }

  // Determine sampling steps
  let stepDays = 1;
  if (interval === "Weekly") {
    stepDays = 7;
  } else if (interval === "Monthly") {
    stepDays = 30;
  }

  // Ensure logical intervals
  if (range === "7D") {
    stepDays = 1; // Always daily on 7D
  }

  const rawPoints: { date: Date; isPredicted: boolean; baseDelta: number }[] = [];

  // Generate historical points moving backward
  for (let d = historyDays; d >= 0; d -= stepDays) {
    const ptDate = new Date(baseDate.getTime() - d * 24 * 60 * 60 * 1000);
    rawPoints.push({
      date: ptDate,
      isPredicted: false,
      baseDelta: -d
    });
  }

  // Generate forecast points moving forward
  for (let d = stepDays; d <= forecastDays; d += stepDays) {
    const ptDate = new Date(baseDate.getTime() + d * 24 * 60 * 60 * 1000);
    rawPoints.push({
      date: ptDate,
      isPredicted: true,
      baseDelta: d
    });
  }

  // Create seeded random generator for stable, non-shifting lines
  const rand = seededRandom(`${assetId}-${range}-${interval}-${direction}-${sentiment}`);

  // Base random volatilities
  let volatility = 0.015; // 1.5% daily variance
  if (assetId === "xom") volatility = 0.012;

  // 3. Build prices
  let listPoints: { rawDate: Date; dateStr: string; price: number; isPredicted: boolean }[] = [];
  
  // Start the price at a simulated anchor far in the past, and slide forward
  let currentSimPrice = basePrice * Math.exp(-trendSlope * historyDays);

  rawPoints.forEach((p) => {
    // Generate logical walk
    const walk = (rand() - 0.49) * 2; // -1 to +1 range slightly leaning up or down depending on seed
    const dailySlopePercent = trendSlope + (walk * volatility);
    
    // Cumulative steps
    currentSimPrice = currentSimPrice * (1 + dailySlopePercent);

    // Bound prices to logical positive range
    if (currentSimPrice < 5) currentSimPrice = 5;

    // Format dates
    let formattedDate = "";
    if (range === "1Y" || range === "90D") {
      formattedDate = p.date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" });
    } else {
      formattedDate = p.date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }

    listPoints.push({
      rawDate: p.date,
      dateStr: formattedDate,
      price: Number(currentSimPrice.toFixed(2)),
      isPredicted: p.isPredicted
    });
  });

  // Smooth predictions to align cleanly with current price at boundary
  // Boundary point is the last historical point
  const lastHistIdx = listPoints.findIndex(pt => pt.isPredicted) - 1;
  if (lastHistIdx >= 0) {
    const boundaryPrice = listPoints[lastHistIdx].price;
    const modelAnchorPrice = basePrice;
    const correctionOffset = modelAnchorPrice - boundaryPrice;
    
    // Distribute correction offset over a decay curve
    listPoints = listPoints.map((pt, idx) => {
      if (idx <= lastHistIdx) {
        // Linearly blend the adjustment back in time so the current price strictly anchors at 'basePrice'
        const distancePercent = idx / lastHistIdx;
        return {
          ...pt,
          price: Number((pt.price + correctionOffset * distancePercent).toFixed(2))
        };
      } else {
        // Keep the forward forecast smooth starting from the exact current price
        const forecastIdx = idx - lastHistIdx - 1;
        const decayFactor = Math.exp(-forecastIdx * 0.1);
        return {
          ...pt,
          price: Number((pt.price + correctionOffset * decayFactor).toFixed(2))
        };
      }
    });
  }

  // 4. Compute SMAs & Volatility Bands
  // SMA Period: 5 intervals for 30D/90D, 3 for 7D, 10 for 1Y
  let smaPeriod = 5;
  if (range === "7D") smaPeriod = 3;
  if (range === "1Y") smaPeriod = 10;

  const result: UnifiedChartPoint[] = listPoints.map((pt, index, arr) => {
    // Calculate SMA
    let sum = 0;
    let count = 0;
    for (let i = Math.max(0, index - smaPeriod + 1); i <= index; i++) {
      sum += arr[i].price;
      count++;
    }
    const sma = count > 0 ? Number((sum / count).toFixed(2)) : null;

    // Calculate Deviation for Volatility Bands
    let devSum = 0;
    for (let i = Math.max(0, index - smaPeriod + 1); i <= index; i++) {
      if (sma !== null) {
        devSum += Math.pow(arr[i].price - sma, 2);
      }
    }
    const stdDev = count > 1 ? Math.sqrt(devSum / (count - 1)) : 0;
    const bandStretch = range === "1Y" ? 2.5 : 2.0;

    const upperBand = sma !== null ? Number((sma + bandStretch * stdDev).toFixed(2)) : null;
    const lowerBand = sma !== null ? Number((sma - bandStretch * stdDev).toFixed(2)) : null;

    return {
      date: pt.dateStr,
      rawDate: pt.rawDate,
      price: pt.price,
      predicted: pt.isPredicted ? pt.price : null,
      historical: !pt.isPredicted ? pt.price : null,
      sma,
      upperBand,
      lowerBand,
      isPredicted: pt.isPredicted
    };
  });

  return result;
}
