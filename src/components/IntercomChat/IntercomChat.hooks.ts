'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import Intercom from '@intercom/messenger-js-sdk';
import { ENVIRONMENT } from '@/lib/config';
import { extractTxFromPathname } from './IntercomChat.utils';

const INTERCOM_API_BASE = 'https://api-iam.intercom.io';

/** Returns the Intercom messenger function, or undefined if not yet initialised. */
function getMessenger(): ((...args: unknown[]) => void) | undefined {
  const messenger = (
    window as unknown as { Intercom?: (...args: unknown[]) => void }
  ).Intercom;
  return typeof messenger === 'function' ? messenger : undefined;
}

/**
 * Sets latest_swap_tx_hash to the transaction on the given page, or empty,
 * together with the network it belongs to. A hidden tab sends nothing, since
 * it can still navigate, for example on a redirect.
 */
function sendTransactionHash(pathname: string): void {
  if (document.visibilityState !== 'visible') return;
  getMessenger()?.('update', {
    latest_swap_tx_hash: extractTxFromPathname(pathname) ?? '',
    axelar_environment: ENVIRONMENT,
    axelar_app: 'axelarscan',
  });
}

/**
 * Boots the Intercom messenger and, while it is open, keeps
 * latest_swap_tx_hash in sync with the transaction page in view so Fin can
 * look it up without asking the user.
 */
export function useIntercomChat(appId: string | undefined): void {
  const pathname = usePathname();
  const isMessengerOpen = useRef(false);

  // Only a tab with the messenger open writes the hash and its network: the
  // attributes belong to the contact, so a tab loading in the background would
  // otherwise overwrite the one the user is chatting from. The callbacks are registered
  // once and read window.location.pathname at call time.
  useEffect(() => {
    if (!appId) return;
    Intercom({
      app_id: appId,
      api_base: INTERCOM_API_BASE,
      axelar_app: 'axelarscan',
    });

    getMessenger()?.('onShow', () => {
      isMessengerOpen.current = true;
      sendTransactionHash(window.location.pathname);
    });

    getMessenger()?.('onHide', () => {
      isMessengerOpen.current = false;
    });

    // Another tab may have written its hash while this one was hidden.
    const onVisibilityChange = () => {
      if (!isMessengerOpen.current) return;
      sendTransactionHash(window.location.pathname);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [appId]);

  // Intercom throttles `update` after 20 calls in 30 minutes, so navigation
  // sends the hash only while the messenger is open.
  useEffect(() => {
    if (!appId || !isMessengerOpen.current) return;
    sendTransactionHash(pathname);
  }, [appId, pathname]);
}
