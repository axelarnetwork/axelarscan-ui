const TRANSACTION_PATH =
  /^\/(?:gmp|lite\/gmp|tx|txs|transaction|transactions)\/([^/]+)\/?$/;

/** The search pages sit under the same prefixes as the detail pages. */
const SEARCH_SEGMENT = 'search';

/**
 * Extracts the transaction identifier from GMP or transaction detail URLs:
 * /gmp/<tx>, /lite/gmp/<tx>, and /tx, /txs, /transaction or /transactions
 * followed by /<tx>, but not the search pages. Preserves the full identifier
 * including any log-index suffix (e.g. 0xabc...-1 or 0xabc...:1) so the data
 * connector can resolve it as a messageId.
 */
export function extractTxFromPathname(pathname: string): string | null {
  const segment = pathname.match(TRANSACTION_PATH)?.[1];
  if (!segment || segment === SEARCH_SEGMENT) return null;

  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}
