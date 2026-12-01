// Comparison page for prototype/grid.md: each demo as it is in the post, then as a grid.
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { DeleteDemo } from '../../../src/demos/DeleteDemo'
import { PopoverDemo } from '../../../src/demos/PopoverDemo'
import DeleteGrid from './DeleteGrid'
import PopoverGrid from './PopoverGrid'

const mount = (id: string, node: ReactNode) => createRoot(document.getElementById(id)!).render(node)
mount('delete-now', <DeleteDemo />)
mount('delete-grid', <DeleteGrid />)
mount('popover-now', <PopoverDemo />)
mount('popover-grid', <PopoverGrid />)
