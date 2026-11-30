'use client';

import { useState } from 'react';
import { copy } from '@/lib/copy';
import { HereList } from './HereList';
import { locateOnce, type LivePosition } from './useLiveLocation';

type State =
  | { s: 'idle' }
  | { s: 'finding' }
  | { s: 'error'; message: string }
  | { s: 'found'; position: LivePosition; key: number };

/** Log screen: "Places around me", so you can scoop where you are without typing. */
export function NearbyPlaces() {
  const t = copy.live;
  const [state, setState] = useState<State>({ s: 'idle' });

  async function find() {
    setState({ s: 'finding' });
    try {
      const position = await locateOnce();
      setState({ s: 'found', position, key: Date.now() });
    } catch (e) {
      const why = e instanceof Error ? e.message : '';
      setState({
        s: 'error',
        message:
          why === 'denied' ? t.denied : why === 'unsupported' ? t.unsupported : t.unavailable,
      });
    }
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => void find()}
        disabled={state.s === 'finding'}
        className="border-line bg-bg flex min-h-11 w-full items-center justify-center gap-2 rounded-full border-2 px-4 text-sm font-bold"
      >
        <span aria-hidden>📍</span>
        {state.s === 'finding' ? t.finding : t.nearbyButton}
      </button>
      {state.s === 'error' ? (
        <p role="alert" className="text-skip mt-2 text-sm">
          {state.message}
        </p>
      ) : null}
      {state.s === 'found' ? (
        <div className="mt-2">
          <p className="text-muted text-xs">{t.hereHint}</p>
          <HereList key={state.key} position={state.position} />
        </div>
      ) : null}
    </div>
  );
}
