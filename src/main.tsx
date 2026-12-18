
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { initializeHeyCatch } from './lib/heycatch'

initializeHeyCatch();

// Remove dark mode class addition
createRoot(document.getElementById("root")!).render(<App />);
