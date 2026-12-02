import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/theme.css'
import './styles/app.css'
import './styles/scenes.css'
import './styles/panels.css'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
