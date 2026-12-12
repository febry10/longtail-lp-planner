// LongTail LP Planner — pure LP math (no I/O, no network).
// Full-range constant-product AMM, token-vs-SOL pair.
//
// Exact relations used (all returns are fractions, e.g. 0.05 = +5%):
//   r          = (token/SOL price ratio at end) / (ratio at start)
//   ilFactor   = 2*sqrt(r) / (1 + r)          // LP value / HODL value
//   il         = ilFactor - 1                  // impermanent loss (<= 0)
//   holdReturn = 0.5*(tokenEnd/tokenStart - 1) + 0.5*(solEnd/solStart - 1)
//   lpReturn   = (1 + holdReturn) * ilFactor - 1   // LP, before fees
//   feeReturn  = feeEstimateUsd / positionUsd
//   lpWithFees = (1 + lpReturn) * (1 + feeReturn) - 1  (fees compounded in)
//     — equivalently lpValue + fees, expressed as a return on the position.
// Fee estimate (disclosed proxy, NOT real pool data):
//   feeEstimateUsd = volume24hUsd * 30 * feeTier * (positionUsd / poolTvlUsd)
//   i.e. 30 days of the token's 24h volume, times the fee tier, times the
//   user's share of an assumed pool. Real pool TVL/fees are not exposed by
//   CoinGecko's public endpoints, so this is an estimate from stated
//   assumptions, not a measurement.

export const SOL_ADDRESS = "So11111111111111111111111111111111111111112";

/** Impermanent-loss factor LP/HODL for price-ratio change r (r > 0). */
export function ilFactor(r) {
  if (!(r > 0) || !Number.isFinite(r)) throw new Error("r must be a positive finite number");
  return (2 * Math.sqrt(r)) / (1 + r);
}

/** Impermanent loss as a fraction (<= 0; 0 when r = 1). */
export function impermanentLoss(r) {
  return ilFactor(r) - 1;
}

/** 50/50 HODL return (fraction) from start/end USD prices. */
export function holdingReturn(tokenStart, tokenEnd, solStart, solEnd) {
  return 0.5 * (tokenEnd / tokenStart - 1) + 0.5 * (solEnd / solStart - 1);
}

/** Fee income estimate in USD (see header for the disclosed proxy). */
export function feeEstimateUsd({ volume24hUsd, feeTier, positionUsd, poolTvlUsd }) {
  if (!(poolTvlUsd > 0)) throw new Error("poolTvlUsd must be positive");
  if (!(positionUsd > 0)) throw new Error("positionUsd must be positive");
  return volume24hUsd * 30 * feeTier * (positionUsd / poolTvlUsd);
}

/** Max peak-to-trough drawdown of a series (fraction, >= 0). */
export function maxDrawdown(series) {
  if (!Array.isArray(series) || series.length < 2) return 0;
  let peak = series[0];
  let worst = 0;
  for (const v of series) {
    if (v > peak) peak = v;
    const dd = peak > 0 ? (peak - v) / peak : 0;
    if (dd > worst) worst = dd;
  }
  return worst;
}

/** Sample standard deviation of daily returns of a price/ratio series. */
export function dailyVolatility(series) {
  if (!Array.isArray(series) || series.length < 3) return 0;
  const rets = [];
  for (let i = 1; i < series.length; i++) {
    if (series[i - 1] > 0) rets.push(series[i] / series[i - 1] - 1);
  }
  if (rets.length < 2) return 0;
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const variance = rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (rets.length - 1);
  return Math.sqrt(variance);
}

/**
 * Build the token/SOL ratio series from two [[timestamp, price]] arrays.
 * Aligns on the token series' timestamps, taking the nearest SOL price
 * at or before each token timestamp. Returns { timestamps, ratios }.
 */
export function buildRatioSeries(tokenPrices, solPrices) {
  const ratios = [];
  const timestamps = [];
  let j = 0;
  for (const [ts, tp] of tokenPrices) {
    while (j + 1 < solPrices.length && solPrices[j + 1][0] <= ts) j++;
    const sp = solPrices[j][1];
    if (sp > 0 && tp > 0) {
      timestamps.push(ts);
      ratios.push(tp / sp);
    }
  }
  return { timestamps, ratios };
}

/** Sample the ratio series down to roughly one point per day. */
export function dailySample(ratios, timestamps) {
  const out = [];
  const outTs = [];
  const dayMs = 24 * 3600 * 1000;
  let next = timestamps[0];
  for (let i = 0; i < ratios.length; i++) {
    if (timestamps[i] >= next) {
      out.push(ratios[i]);
      outTs.push(timestamps[i]);
      next = timestamps[i] + dayMs;
    }
  }
  if (out[out.length - 1] !== ratios[ratios.length - 1]) {
    out.push(ratios[ratios.length - 1]);
    outTs.push(timestamps[timestamps.length - 1]);
  }
  return { ratios: out, timestamps: outTs };
}

/**
 * Full plan from price series + market snapshot.
 * Inputs: tokenPrices/solPrices as [[ts, price]] (30d, hourly),
 * volume24hUsd, positionUsd, feeTier (e.g. 0.0025), poolTvlUsd.
 * Returns all outcomes in fractions and USD.
 */
export function planPosition({ tokenPrices, solPrices, volume24hUsd, positionUsd, feeTier, poolTvlUsd }) {
  const { ratios } = buildRatioSeries(tokenPrices, solPrices);
  if (ratios.length < 2) throw new Error("not enough price points to build a ratio series");
  const tokenStart = tokenPrices[0][1];
  const tokenEnd = tokenPrices[tokenPrices.length - 1][1];
  const solStart = solPrices[0][1];
  const solEnd = solPrices[solPrices.length - 1][1];
  const ratioStart = ratios[0];
  const ratioEnd = ratios[ratios.length - 1];
  const r = ratioEnd / ratioStart;

  const il = impermanentLoss(r);
  const hold = holdingReturn(tokenStart, tokenEnd, solStart, solEnd);
  const lpNoFees = (1 + hold) * ilFactor(r) - 1;
  const fees = feeEstimateUsd({ volume24hUsd, feeTier, positionUsd, poolTvlUsd });
  const feeReturn = fees / positionUsd;
  const lpWithFees = (1 + lpNoFees) * (1 + feeReturn) - 1;

  const daily = dailySample(ratios, tokenPrices.map(([ts]) => ts));
  return {
    r,
    ratioChange: r - 1,
    ratioStart,
    ratioEnd,
    tokenStart,
    tokenEnd,
    solStart,
    solEnd,
    il,
    holdReturn: hold,
    lpReturnNoFees: lpNoFees,
    feeEstimateUsd: fees,
    feeReturn,
    lpReturnWithFees: lpWithFees,
    holdUsd: positionUsd * (1 + hold),
    lpNoFeesUsd: positionUsd * (1 + lpNoFees),
    lpWithFeesUsd: positionUsd * (1 + lpWithFees),
    maxDrawdown: maxDrawdown(daily.ratios),
    dailyVolatility: dailyVolatility(daily.ratios),
    points: ratios.length,
  };
}
