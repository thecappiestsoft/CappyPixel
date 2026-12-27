import { createRoot } from 'react-dom/client';
import 'dockview-react/dist/styles/dockview.css';
import './styles.css';
import { App } from './ui/App';
import './cappy-a11y.css';
import './cappy-a11y.js';

createRoot(document.getElementById('root')!).render(<App />);
