import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ilFactor,
  impermanentLoss,
  holdingReturn,
  feeEstimateUsd,
  maxDrawdown,
  dailyVolatility,
  buildRatioSeries,
  planPosition,
} from "../src/lp.mjs";

const approx = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

test("IL is zero when the price ratio does not move (r = 1)", () => {
  assert.ok(approx(impermanentLoss(1), 0));
  assert.ok(approx(ilFactor(1), 1));
});

test("IL is negative when the ratio moves either way", () => {
  assert.ok(impermanentLoss(2) < 0);
  assert.ok(impermanentLoss(0.5) < 0);
  assert.ok(impermanentLoss(1.5) < 0);
});

test("known IL values: r = 2 and r = 0.5 both give about -5.72%", () => {
  // 2*sqrt(2)/3 - 1 = -0.0571909584
  assert.ok(approx(impermanentLoss(2), -0.0571909584, 1e-9));
  assert.ok(approx(impermanentLoss(0.5), -0.0571909584, 1e-9));
});

test("known IL values: r = 4 gives -20%, r = 0.25 gives -20%", () => {
  assert.ok(approx(impermanentLoss(4), -0.2, 1e-9));
  assert.ok(approx(impermanentLoss(0.25), -0.2, 1e-9));
});

test("IL is symmetric in log space: IL(r) == IL(1/r)", () => {
  for (const r of [1.2, 2, 3.7, 10]) {
    assert.ok(approx(impermanentLoss(r), impermanentLoss(1 / r), 1e-12));
  }
});

test("holding return is the 50/50 average of the two legs", () => {
  // token +20%, SOL -10% -> hold +5%
  assert.ok(approx(holdingReturn(1, 1.2, 10, 9), 0.05));
});

test("fee estimate math: volume x 30 x tier x share", () => {
  // $10M daily volume, 0.25% tier, $1,000 of a $1M pool -> 10e6*30*0.0025*0.001 = $750
  const fees = feeEstimateUsd({ volume24hUsd: 10_000_000, feeTier: 0.0025, positionUsd: 1000, poolTvlUsd: 1_000_000 });
  assert.ok(approx(fees, 750));
});

test("fee estimate scales with position and shrinks with bigger pools", () => {
  const base = feeEstimateUsd({ volume24hUsd: 1_000_000, feeTier: 0.01, positionUsd: 1000, poolTvlUsd: 1_000_000 });
  const bigger = feeEstimateUsd({ volume24hUsd: 1_000_000, feeTier: 0.01, positionUsd: 2000, poolTvlUsd: 1_000_000 });
  const deeper = feeEstimateUsd({ volume24hUsd: 1_000_000, feeTier: 0.01, positionUsd: 1000, poolTvlUsd: 2_000_000 });
  assert.ok(approx(bigger, 2 * base));
  assert.ok(approx(deeper, base / 2));
});

test("max drawdown: flat series 0, falling series measured peak-to-trough", () => {
  assert.equal(maxDrawdown([1, 1, 1]), 0);
  assert.ok(approx(maxDrawdown([10, 12, 6, 9]), 0.5)); // peak 12 -> trough 6
  assert.ok(approx(maxDrawdown([5, 4, 3]), 0.4));
});

test("daily volatility is 0 for a flat series and positive for a moving one", () => {
  assert.equal(dailyVolatility([100, 100, 100, 100]), 0);
  assert.ok(dailyVolatility([100, 110, 90, 105]) > 0);
});

test("ratio series aligns token and SOL prices by timestamp", () => {
  const token = [[1000, 2], [2000, 4], [3000, 3]];
  const sol = [[500, 10], [1500, 10], [2500, 20]];
  const { ratios } = buildRatioSeries(token, sol);
  assert.deepEqual(ratios, [0.2, 0.4, 0.15]);
});

test("plan: LP without fees always trails Hold when the ratio moves", () => {
  const token = Array.from({ length: 31 }, (_, i) => [i, 2 * (1 + (i / 30) * 0.5)]);
  const sol = Array.from({ length: 31 }, (_, i) => [i, 50]);
  const plan = planPosition({ tokenPrices: token, solPrices: sol, volume24hUsd: 0, positionUsd: 1000, feeTier: 0.0025, poolTvlUsd: 1_000_000 });
  assert.ok(plan.il < 0);
  assert.ok(plan.lpReturnNoFees < plan.holdReturn);
  assert.ok(approx(plan.feeEstimateUsd, 0));
  assert.ok(approx(plan.lpReturnWithFees, plan.lpReturnNoFees));
});

test("plan: with zero ratio change, IL is zero and LP equals Hold before fees", () => {
  const token = Array.from({ length: 31 }, (_, i) => [i, 2]);
  const sol = Array.from({ length: 31 }, (_, i) => [i, 50]);
  const plan = planPosition({ tokenPrices: token, solPrices: sol, volume24hUsd: 1_000_000, positionUsd: 1000, feeTier: 0.0025, poolTvlUsd: 1_000_000 });
  assert.ok(approx(plan.il, 0));
  assert.ok(approx(plan.lpReturnNoFees, plan.holdReturn));
  assert.ok(plan.lpReturnWithFees > plan.lpReturnNoFees); // fees are the only gain
});
