/**
 * CoinGecko & GeckoTerminal API client for Solana market and DEX pool telemetry.
 * Supports optional COINGECKO_API_KEY (Analyst / Pro) with public endpoint fallback.
 */

const CG_PUBLIC = 'https://api.coingecko.com/api/v3';
const CG_PRO = 'https://pro-api.coingecko.com/api/v3';
const GT_BASE = 'https://api.geckoterminal.com/api/v2';

function cgHeaders() {
  const key = process.env.COINGECKO_API_KEY;
  if (key) {
    return { 'x-cg-pro-api-key': key, Accept: 'application/json' };
  }
  return { Accept: 'application/json' };
}

function cgBase() {
  return process.env.COINGECKO_API_KEY ? CG_PRO : CG_PUBLIC;
}

export async function fetchJson(url, headers = {}) {
  const res = await fetch(url, { headers: { 'User-Agent': 'SolPulse/1.0', ...headers } });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  return res.json();
}

export async function getSolanaSpotBenchmarks() {
  const url = `${cgBase()}/simple/price?ids=solana,usd-coin,jito-governance-token,jupiter-exchange-solana,raydium&vs_currencies=usd&include_24hr_change=true`;
  return fetchJson(url, cgHeaders());
}

export async function getTrendingSolanaPools(page = 1) {
  const url = `${GT_BASE}/networks/solana/trending_pools?page=${page}`;
  const json = await fetchJson(url);
  return (json.data || []).map(normalizePool);
}

export async function getTokenPools(mintAddress) {
  const url = `${GT_BASE}/networks/solana/tokens/${encodeURIComponent(mintAddress)}/pools?page=1`;
  const json = await fetchJson(url);
  return (json.data || []).map(normalizePool);
}

export async function getTokenMarketInfo(mintAddress) {
  const url = `${GT_BASE}/networks/solana/tokens/${encodeURIComponent(mintAddress)}`;
  const json = await fetchJson(url);
  const attr = json?.data?.attributes || {};
  return {
    address: attr.address || mintAddress,
    name: attr.name || 'Unknown Token',
    symbol: attr.symbol || '???',
    priceUsd: Number(attr.price_usd || 0),
    fdvUsd: Number(attr.fdv_usd || 0),
    marketCapUsd: Number(attr.market_cap_usd || 0),
    volume24hUsd: Number(attr.volume_usd?.h24 || 0),
    totalReserveUsd: Number(attr.total_reserve_in_usd || 0)
  };
}

export function normalizePool(pool) {
  const a = pool?.attributes || {};
  const baseId = pool?.relationships?.base_token?.data?.id || '';
  const quoteId = pool?.relationships?.quote_token?.data?.id || '';
  return {
    id: pool.id,
    address: a.address || '',
    name: a.name || 'Unknown Pool',
    dex: pool?.relationships?.dex?.data?.id || 'solana-dex',
    baseTokenAddress: baseId.replace(/^solana_/, ''),
    quoteTokenAddress: quoteId.replace(/^solana_/, ''),
    basePriceUsd: Number(a.base_token_price_usd || 0),
    quotePriceUsd: Number(a.quote_token_price_usd || 0),
    reserveUsd: Number(a.reserve_in_usd || 0),
    volume24hUsd: Number(a.volume_usd?.h24 || 0),
    priceChange1h: Number(a.price_change_percentage?.h1 || 0),
    priceChange24h: Number(a.price_change_percentage?.h24 || 0),
    poolCreatedAt: a.pool_created_at || null
  };
}
