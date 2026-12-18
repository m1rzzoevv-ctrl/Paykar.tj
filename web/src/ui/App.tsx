import { useSyncExternalStore } from 'react';
import type { Engine } from '../engine';
import { ReceiptPanel, TillPanel } from './Checkout';
import { EngineCtx, useEngine, useSnap } from './common';
import { Hud } from './Hud';
import { BasketPanel, MapPanel, MenuPanel, SearchPanel } from './Panels';
import { ErrorScreen, TitleScreen } from './Title';
import { toasts } from './toast';

export function App({ engine }: { engine: Engine }) {
  return (
    <EngineCtx.Provider value={engine}>
      <Shell />
    </EngineCtx.Provider>
  );
}

function Shell() {
  const e = useEngine();
  const snap = useSnap();
  const view = snap.view;
  return (
    <div className={`ui${e.touch ? ' is-touch' : ''}${view ? ' has-panel' : ''}`} data-state={snap.phase}>
      <Hud />
      <div className={`scrim${view ? ' is-on' : ''}${view === 'receipt' ? ' is-dark' : ''}`} onClick={e.close} />
      <TitleScreen />
      <BasketPanel />
      <SearchPanel />
      <MapPanel />
      <MenuPanel />
      <TillPanel />
      <ReceiptPanel />
      <Toasts />
      <ErrorScreen />
    </div>
  );
}

function Toasts() {
  const list = useSyncExternalStore(toasts.subscribe, toasts.get);
  return (
    <div className="toasts" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={`toast${t.off ? ' is-off' : ''}`} role="status">
          {t.msg}
        </div>
      ))}
    </div>
  );
}
