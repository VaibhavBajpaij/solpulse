/**
 * Deterministic Execution-Quality, Slippage, and On-Chain Risk Scoring Engine.
 */

/**
 * Estimates constant-product (x * y = k) price impact % for a trade of `tradeSizeUsd`
 * against a two-sided AMM pool with total liquidity `reserveUsd`.
 */
export function estimateSlippagePct(tradeSizeUsd, reserveUsd) {
  if (!Number.isFinite(tradeSizeUsd) || tradeSizeUsd <= 0) return 0;
  if (!Number.isFinite(reserveUsd) || reserveUsd <= 0) return 100;
  const sideReserve = reserveUsd / 2;
  const impact = (tradeSizeUsd / (sideReserve + tradeSizeUsd)) * 100;
  return Number(impact.toFixed(4));
}

/**
 * Evaluates execution and smart-contract risk (0 = safest, 100 = highest risk).
 */
export function evaluateTokenExecutionRisk({ mintInfo, topPool, tradeSizeUsd = 1000 }) {
  const reasons = [];
  let score = 0;

  if (mintInfo) {
    if (mintInfo.mintAuthority) {
      score += 30;
      reasons.push(`Active Mint Authority (${mintInfo.mintAuthority.slice(0, 6)}...): supply can be inflated`);
    }
    if (mintInfo.freezeAuthority) {
      score += 25;
      reasons.push(`Active Freeze Authority (${mintInfo.freezeAuthority.slice(0, 6)}...): token accounts can be frozen`);
    }
  } else {
    score += 10;
    reasons.push('On-chain mint authority metadata unavailable');
  }

  const reserveUsd = topPool?.reserveUsd || 0;
  const volume24h = topPool?.volume24hUsd || 0;
  const slippagePct = estimateSlippagePct(tradeSizeUsd, reserveUsd);

  if (reserveUsd < 10_000) {
    score += 25;
    reasons.push(`Critically thin pool liquidity ($${Math.round(reserveUsd).toLocaleString()})`);
  } else if (reserveUsd < 50_000) {
    score += 12;
    reasons.push(`Moderate-low pool liquidity ($${Math.round(reserveUsd).toLocaleString()})`);
  }

  if (slippagePct >= 2.0) {
    score += 15;
    reasons.push(`High estimated slippage (${slippagePct}%) on $${tradeSizeUsd.toLocaleString()} order`);
  } else if (slippagePct >= 0.5) {
    score += 6;
    reasons.push(`Noticeable slippage (${slippagePct}%) on $${tradeSizeUsd.toLocaleString()} order`);
  }

  if (topPool && topPool.priceChange24h <= -25) {
    score += 10;
    reasons.push(`Sharp 24h drawdown (${topPool.priceChange24h.toFixed(1)}%)`);
  }

  if (reserveUsd > 0 && volume24h / reserveUsd > 25) {
    score += 5;
    reasons.push('Extreme volume/liquidity churn (>25x daily turnover)');
  }

  score = Math.min(100, score);
  const level = score >= 60 ? 'HIGH' : score >= 25 ? 'MEDIUM' : 'LOW';

  return {
    score,
    level,
    slippageEstimates: {
      usd100: estimateSlippagePct(100, reserveUsd),
      usd1000: estimateSlippagePct(1000, reserveUsd),
      usd10000: estimateSlippagePct(10000, reserveUsd)
    },
    reasons: reasons.length > 0 ? reasons : ['Mint & Freeze authorities renounced; healthy pool liquidity']
  };
}
