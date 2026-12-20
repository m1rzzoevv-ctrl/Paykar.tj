import { createRoot } from 'react-dom/client';

// The shop website is the main page. The old walkable 3D store still opens at #3d;
// it is loaded only then, so three.js never reaches the shop's visitors.
const root = createRoot(document.getElementById('root')!);

if (location.hash === '#3d') {
  void Promise.all([import('./engine'), import('./ui/App'), import('./style.css')]).then(([{ Engine }, { App }]) => {
    document.getElementById('view')!.hidden = false;
    const engine = new Engine();
    root.render(<App engine={engine} />);
    if (import.meta.env.DEV) (window as unknown as { __app: unknown }).__app = engine;
  });
} else {
  void Promise.all([import('./shop/Shop'), import('./shop/shop.css')]).then(([{ Shop }]) => root.render(<Shop />));
}
