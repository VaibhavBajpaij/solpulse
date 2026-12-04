/**
 * Solana JSON-RPC client for on-chain SPL Mint & Wallet inspection.
 */

const DEFAULT_RPC = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';

export async function rpcCall(method, params, rpcUrl = DEFAULT_RPC) {
  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
  });
  if (!res.ok) {
    throw new Error(`Solana RPC HTTP ${res.status}`);
  }
  const data = await res.json();
  if (data.error) {
    throw new Error(data.error.message || 'Solana RPC error');
  }
  return data.result;
}

/**
 * Parses Mint Authority, Freeze Authority, and supply from a Solana SPL Mint account.
 */
export function parseMintAccountInfo(accountResult) {
  const parsed = accountResult?.value?.data?.parsed;
  if (!parsed || parsed.type !== 'mint') {
    return null;
  }
  const info = parsed.info || {};
  const supplyRaw = BigInt(info.supply || '0');
  const decimals = Number(info.decimals || 0);
  const supplyUi = Number(supplyRaw) / Math.pow(10, decimals);

  return {
    mintAuthority: info.mintAuthority || null,
    freezeAuthority: info.freezeAuthority || null,
    isInitialized: Boolean(info.isInitialized),
    decimals,
    supplyRaw: supplyRaw.toString(),
    supplyUi
  };
}

export async function inspectTokenMint(mintAddress, rpcUrl = DEFAULT_RPC) {
  const result = await rpcCall('getAccountInfo', [mintAddress, { encoding: 'jsonParsed' }], rpcUrl);
  return parseMintAccountInfo(result);
}

export async function inspectWalletPortfolio(walletAddress, rpcUrl = DEFAULT_RPC) {
  const [balRes, tokRes] = await Promise.all([
    rpcCall('getBalance', [walletAddress], rpcUrl),
    rpcCall(
      'getTokenAccountsByOwner',
      [walletAddress, { programId: TOKEN_PROGRAM }, { encoding: 'jsonParsed' }],
      rpcUrl
    )
  ]);

  const solBalance = (balRes?.value || 0) / 1e9;
  const accounts = (tokRes?.value || [])
    .map((ta) => {
      const info = ta?.account?.data?.parsed?.info;
      if (!info) return null;
      return {
        mint: info.mint,
        uiAmount: Number(info.tokenAmount?.uiAmount || 0),
        uiAmountString: info.tokenAmount?.uiAmountString || '0',
        decimals: Number(info.tokenAmount?.decimals || 0)
      };
    })
    .filter((t) => t && t.uiAmount > 0);

  return {
    address: walletAddress,
    solBalance,
    tokenCount: accounts.length,
    tokens: accounts
  };
}
