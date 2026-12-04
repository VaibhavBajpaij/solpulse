import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateSlippagePct, evaluateTokenExecutionRisk } from '../src/lib/risk.mjs';
import { parseMintAccountInfo } from '../src/lib/solana.mjs';

test('estimateSlippagePct computes constant-product impact', () => {
  assert.equal(estimateSlippagePct(0, 100_000), 0);
  assert.equal(estimateSlippagePct(1000, 0), 100);
  // $1,000 trade against $200,000 pool ($100,000 per side) -> 1000 / 101000 = 0.9901%
  assert.equal(estimateSlippagePct(1000, 200_000), 0.9901);
});

test('evaluateTokenExecutionRisk flags active mint and freeze authorities', () => {
  const res = evaluateTokenExecutionRisk({
    mintInfo: {
      mintAuthority: 'MintAuth1111111111111111111111111111111111',
      freezeAuthority: 'FreezeAuth11111111111111111111111111111111',
      decimals: 6,
      supplyUi: 1_000_000
    },
    topPool: { reserveUsd: 5000, volume24hUsd: 200_000, priceChange24h: -30 },
    tradeSizeUsd: 1000
  });

  assert.equal(res.level, 'HIGH');
  assert.ok(res.score >= 80);
  assert.ok(res.reasons.some((r) => r.includes('Mint Authority')));
  assert.ok(res.reasons.some((r) => r.includes('Freeze Authority')));
});

test('evaluateTokenExecutionRisk returns LOW for renounced deep pool', () => {
  const res = evaluateTokenExecutionRisk({
    mintInfo: {
      mintAuthority: null,
      freezeAuthority: null,
      decimals: 6,
      supplyUi: 1_000_000_000
    },
    topPool: { reserveUsd: 5_000_000, volume24hUsd: 1_000_000, priceChange24h: 2.5 },
    tradeSizeUsd: 1000
  });

  assert.equal(res.level, 'LOW');
  assert.equal(res.score, 0);
});

test('parseMintAccountInfo extracts supply and authorities', () => {
  const parsed = parseMintAccountInfo({
    value: {
      data: {
        parsed: {
          type: 'mint',
          info: {
            mintAuthority: null,
            freezeAuthority: 'Auth123',
            isInitialized: true,
            decimals: 6,
            supply: '5000000'
          }
        }
      }
    }
  });

  assert.equal(parsed.mintAuthority, null);
  assert.equal(parsed.freezeAuthority, 'Auth123');
  assert.equal(parsed.supplyUi, 5);
});
