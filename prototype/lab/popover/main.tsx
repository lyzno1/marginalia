import { createRoot } from 'react-dom/client'
import { CardDetails, ListToolbar } from './PopoverDemo'

createRoot(document.getElementById('scene-a')!).render(<CardDetails />)
createRoot(document.getElementById('scene-b')!).render(<ListToolbar />)
