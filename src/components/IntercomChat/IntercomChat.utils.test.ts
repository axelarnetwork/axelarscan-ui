/**
 * @jest-environment node
 */
import { extractTxFromPathname } from './IntercomChat.utils';

const evmHash = `0x${'ab'.repeat(32)}`;
const cosmosHash = 'CD'.repeat(32);

describe('extractTxFromPathname', () => {
  it.each([
    [`/gmp/${evmHash}`, evmHash],
    [`/gmp/${evmHash}-3`, `${evmHash}-3`],
    [`/gmp/${evmHash}:3`, `${evmHash}:3`],
    [`/gmp/${evmHash}%3A3`, `${evmHash}:3`],
    [`/gmp/${evmHash}_7_14`, `${evmHash}_7_14`],
    [`/gmp/${evmHash}/`, evmHash],
    [`/lite/gmp/${evmHash}`, evmHash],
    [`/tx/${cosmosHash}`, cosmosHash],
    [`/txs/${cosmosHash}`, cosmosHash],
    [`/transaction/${cosmosHash}`, cosmosHash],
    [`/transactions/${cosmosHash}`, cosmosHash],
  ])('reads %s as %s', (pathname, expected) => {
    expect(extractTxFromPathname(pathname)).toBe(expected);
  });

  it.each([
    '/gmp/search',
    '/txs/search',
    '/transactions/search',
    '/gmp',
    '/gmp/',
    '/',
    '',
    `/block/${evmHash}`,
    `/gmp/${evmHash}/extra`,
    `/lite/transactions/${cosmosHash}`,
    '/gmp/%E0%A4%A',
  ])('returns null for %j', pathname => {
    expect(extractTxFromPathname(pathname)).toBeNull();
  });
});
