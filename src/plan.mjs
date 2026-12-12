// LongTail LP Planner CLI — zero dependencies, Node >= 18.
// Usage: node src/plan.mjs <token-address> [positionUsd] [feeTier] [poolTvlUsd]
//        node src/plan.mjs --fixture [positionUsd] [feeTier] [poolTvlUsd]
//        node src/plan.mjs --fixture --json
// Optional COINGECKO_API_KEY env is honoured but never required or logged.
// Live mode fetches the public CoinGecko API (no key needed).

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { planPosition, SOL_ADDRESS } from "./lp.mjs";

const API = "https://api.coingecko.com/api/v3";
const __dirname = dirname(fileURLToPath(import.meta.url));

const pct = (x) => `${(x * 100).toFixed(2)}%`;
const usd = (x) =>
  "$" + x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function fetchJson(url) {
  const headers = { accept: "application/json" };
  const key = process.env.COINGECKO_API_KEY;
  if (key) headers["x-cg-demo-api-key"] = key; // never printed
  const res = await fetch(url, { headers });
  if (res.status === 429) throw new Error("CoinGecko rate limit (429) — wait a minute and retry.");
  if (!res.ok) throw new Error(`CoinGecko request failed (HTTP ${res.status}) for ${url}`);
  return res.json();
}

function printPlan(plan, meta) {
  console.log(`LongTail LP Planner — ${meta.name} (${meta.symbol}) vs SOL  [${meta.mode}]`);
  console.log(`Token: ${meta.address}`);
  console.log(`Window: 30 days, ${plan.points} price points  ·  Position: ${usd(meta.positionUsd)}  ·  Fee tier: ${(meta.feeTier * 100).toFixed(2)}%  ·  Assumed pool TVL: ${usd(meta.poolTvlUsd)}`);
  console.log("");
  console.log(`Token/SOL ratio change: ${pct(plan.ratioChange)}  (ratio ${plan.ratioStart.toExponential(3)} -> ${plan.ratioEnd.toExponential(3)})`);
  console.log(`Impermanent loss:       ${pct(plan.il)}`);
  console.log(`Fee income estimate:    ${usd(plan.feeEstimateUsd)}  (${pct(plan.feeReturn)} of position)`);
  console.log("");
  console.log("Outcomes on a " + usd(meta.positionUsd) + " position:");
  console.log(`  Hold 50/50:        ${usd(plan.holdUsd)}  (${pct(plan.holdReturn)})`);
  console.log(`  LP, no fees:       ${usd(plan.lpNoFeesUsd)}  (${pct(plan.lpReturnNoFees)})`);
  console.log(`  LP, with fees:     ${usd(plan.lpWithFeesUsd)}  (${pct(plan.lpReturnWithFees)})`);
  console.log("");
  console.log("Risk:");
  console.log(`  Worst ratio drawdown (30d): ${pct(plan.maxDrawdown)}`);
  console.log(`  Daily volatility of ratio:  ${pct(plan.dailyVolatility)}`);
  console.log("");
  console.log("Assumptions (read before trusting the fee number):");
  console.log("  - Full-range constant-product LP, no rebalancing, fees compounded in.");
  console.log("  - Fee estimate = 24h volume x 30 days x fee tier x (position / assumed pool TVL).");
  console.log("  - Real pool TVL and real pool fees are NOT measured: CoinGecko public");
  console.log("    endpoints do not expose them. 30-day window only.");
  console.log("  - Past impermanent loss does not predict future impermanent loss.");
  console.log("  - Descriptive only, not financial advice.");
  console.log("Data by CoinGecko.");
}

async function main() {
  const args = process.argv.slice(2);
  const fixture = args.includes("--fixture");
  const jsonOut = args.includes("--json");
  const rest = args.filter((a) => a !== "--fixture" && a !== "--json");

  let plan, meta;
  if (fixture) {
    const fx = JSON.parse(readFileSync(join(__dirname, "..", "fixtures", "sample-pair.json"), "utf8"));
    const positionUsd = Number(rest[0] ?? fx.positionUsd);
    const feeTier = Number(rest[1] ?? fx.feeTier);
    const poolTvlUsd = Number(rest[2] ?? fx.poolTvlUsd);
    plan = planPosition({ tokenPrices: fx.tokenPrices, solPrices: fx.solPrices, volume24hUsd: fx.volume24hUsd, positionUsd, feeTier, poolTvlUsd });
    meta = { name: fx.token.name, symbol: fx.token.symbol, address: fx.token.address, mode: "fixture (labeled sample data)", positionUsd, feeTier, poolTvlUsd };
  } else {
    const address = rest[0];
    if (!address) {
      console.error("Usage: node src/plan.mjs <solana-token-address> [positionUsd] [feeTier] [poolTvlUsd]");
      console.error("   or: node src/plan.mjs --fixture");
      process.exit(2);
    }
    const positionUsd = Number(rest[1] ?? 1000);
    const feeTier = Number(rest[2] ?? 0.0025);
    const poolTvlUsd = Number(rest[3] ?? 1000000);
    const [coin, tokenChart, solChart] = await Promise.all([
      fetchJson(`${API}/coins/solana/contract/${address}`),
      fetchJson(`${API}/coins/solana/contract/${address}/market_chart?vs_currency=usd&days=30`),
      fetchJson(`${API}/coins/solana/contract/${SOL_ADDRESS}/market_chart?vs_currency=usd&days=30`),
    ]);
    const volume24hUsd = coin.market_data?.total_volume?.usd ?? 0;
    plan = planPosition({ tokenPrices: tokenChart.prices, solPrices: solChart.prices, volume24hUsd, positionUsd, feeTier, poolTvlUsd });
    meta = { name: coin.name, symbol: (coin.symbol ?? "").toUpperCase(), address, mode: "live (CoinGecko public API)", positionUsd, feeTier, poolTvlUsd };
  }

  if (jsonOut) console.log(JSON.stringify({ ...plan, ...meta }, null, 2));
  else printPlan(plan, meta);
}

main().catch((e) => {
  console.error("Error:", e.message);
  process.exit(1);
});
