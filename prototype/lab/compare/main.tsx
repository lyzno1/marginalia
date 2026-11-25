// Comparison page for prototype/demo-count.md: each demo as it is (four cards) next to the
// recommended version (three cards).
import { createRoot } from 'react-dom/client'
import DeleteDemo from '../../../src/components/demos/DeleteDemo'
// The real DeleteDemo with only its card list cut to three; build-popover.mjs generates it.
import DeleteDemoThree from 'virtual:delete-demo-three'
import { CardDetails, ITEMS_FOUR } from '../popover/PopoverDemo'

const mount = (id: string, node: React.ReactNode) => createRoot(document.getElementById(id)!).render(node)
mount('delete-four', <DeleteDemo />)
mount('delete-three', <DeleteDemoThree />)
mount('details-four', <CardDetails items={ITEMS_FOUR} oldHint />)
mount('details-three', <CardDetails />)
