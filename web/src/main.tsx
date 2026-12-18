import { createRoot } from 'react-dom/client';
import './style.css';
import { Engine } from './engine';
import { App } from './ui/App';

const engine = new Engine();
createRoot(document.getElementById('root')!).render(<App engine={engine} />);
if (import.meta.env.DEV) (window as unknown as { __app: Engine }).__app = engine;
