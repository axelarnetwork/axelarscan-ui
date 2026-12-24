import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { usePathname } from 'next/navigation';
import Intercom from '@intercom/messenger-js-sdk';
import { useIntercomChat } from './IntercomChat.hooks';

jest.mock('next/navigation', () => ({ usePathname: jest.fn(() => '/') }));
jest.mock('@intercom/messenger-js-sdk', () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock('@/lib/config', () => ({ ENVIRONMENT: 'testnet' }));

interface ProbeProps {
  appId: string | undefined;
}

type MessengerWindow = Window & { Intercom?: (...args: unknown[]) => void };

const hashA = `0x${'aa'.repeat(32)}`;
const hashB = `0x${'bb'.repeat(32)}`;

function Probe({ appId }: ProbeProps) {
  useIntercomChat(appId);
  return null;
}

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let messenger: jest.Mock;
let root: Root;
let visibilityState: DocumentVisibilityState;

/** Mounts or re-renders the hook as the given route. */
function renderAt(pathname: string, props: ProbeProps = { appId: 'app-id' }) {
  jest.mocked(usePathname).mockReturnValue(pathname);
  window.history.replaceState(null, '', pathname);
  act(() => root.render(createElement(Probe, props)));
}

/** Calls the callback the hook registered for a messenger event. */
function fire(event: 'onShow' | 'onHide') {
  const calls = messenger.mock.calls.filter(([command]) => command === event);
  expect(calls).toHaveLength(1);
  act(() => (calls[0][1] as () => void)());
}

function setVisibility(state: DocumentVisibilityState) {
  visibilityState = state;
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

/** Every `update` call the hook made, in order. */
function updates(): unknown[] {
  return messenger.mock.calls
    .filter(([command]) => command === 'update')
    .map(([, payload]) => payload);
}

function hashUpdate(transactionHash: string) {
  return {
    latest_swap_tx_hash: transactionHash,
    axelar_environment: 'testnet',
    axelar_app: 'axelarscan',
  };
}

beforeEach(() => {
  messenger = jest.fn();
  (window as MessengerWindow).Intercom = messenger;
  visibilityState = 'visible';
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => visibilityState,
  });
  root = createRoot(document.createElement('div'));
});

afterEach(() => {
  act(() => root.unmount());
  delete (window as MessengerWindow).Intercom;
  jest.clearAllMocks();
});

describe('useIntercomChat', () => {
  it('does nothing without an app id', () => {
    renderAt(`/gmp/${hashA}`, { appId: undefined });

    expect(Intercom).not.toHaveBeenCalled();
    expect(messenger).not.toHaveBeenCalled();
  });

  it('boots without writing a transaction hash or network', () => {
    renderAt(`/gmp/${hashA}`);

    expect(Intercom).toHaveBeenCalledWith({
      app_id: 'app-id',
      api_base: 'https://api-iam.intercom.io',
      axelar_app: 'axelarscan',
    });
    expect(updates()).toEqual([]);
  });

  it('sends the hash of the page in view when the messenger opens', () => {
    renderAt(`/gmp/${hashA}`);
    renderAt(`/gmp/${hashB}`);

    fire('onShow');

    expect(updates()).toEqual([hashUpdate(hashB)]);
  });

  it('sends an empty hash when the messenger opens off a transaction page', () => {
    renderAt('/validators');

    fire('onShow');

    expect(updates()).toEqual([hashUpdate('')]);
  });

  it('sends nothing on navigation while the messenger is closed', () => {
    renderAt('/');
    renderAt(`/gmp/${hashA}`);
    renderAt('/gmp/search');

    expect(updates()).toEqual([]);
  });

  it('sends the hash on every navigation while the messenger is open', () => {
    renderAt(`/gmp/${hashA}`);
    fire('onShow');

    renderAt(`/tx/${hashB}`);
    renderAt('/gmp/search');
    renderAt('/validators');

    expect(updates()).toEqual([
      hashUpdate(hashA),
      hashUpdate(hashB),
      hashUpdate(''),
      hashUpdate(''),
    ]);
  });

  it('stops after the messenger closes and resumes when it reopens', () => {
    renderAt(`/gmp/${hashA}`);
    fire('onShow');
    fire('onHide');
    renderAt(`/gmp/${hashB}`);

    fire('onShow');

    expect(updates()).toEqual([hashUpdate(hashA), hashUpdate(hashB)]);
  });

  it('sends the hash again when the tab becomes visible with the messenger open', () => {
    renderAt(`/gmp/${hashA}`);
    fire('onShow');

    setVisibility('hidden');
    setVisibility('visible');

    expect(updates()).toEqual([hashUpdate(hashA), hashUpdate(hashA)]);
  });

  it('sends nothing when the tab becomes visible with the messenger closed', () => {
    renderAt(`/gmp/${hashA}`);

    setVisibility('hidden');
    setVisibility('visible');

    expect(updates()).toEqual([]);
  });

  it('sends nothing on navigation while the tab is hidden', () => {
    renderAt(`/gmp/${hashA}`);
    fire('onShow');
    setVisibility('hidden');

    renderAt(`/gmp/${hashB}`);
    expect(updates()).toEqual([hashUpdate(hashA)]);

    setVisibility('visible');
    expect(updates()).toEqual([hashUpdate(hashA), hashUpdate(hashB)]);
  });

  it('waits for a tab that opened the messenger while hidden to become visible', () => {
    renderAt(`/gmp/${hashA}`);
    setVisibility('hidden');

    fire('onShow');
    expect(updates()).toEqual([]);

    setVisibility('visible');
    expect(updates()).toEqual([hashUpdate(hashA)]);
  });

  it('stops listening for visibility changes on unmount', () => {
    renderAt(`/gmp/${hashA}`);
    fire('onShow');
    act(() => root.unmount());
    root = createRoot(document.createElement('div'));

    setVisibility('visible');

    expect(updates()).toEqual([hashUpdate(hashA)]);
  });
});
