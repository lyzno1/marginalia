// Comparison page for prototype/demo-count.md: each demo as it is (four cards) next to the
// recommended version (three cards).
import { createRoot } from 'react-dom/client'
// The real DeleteDemo with only its card list set to four or three; build-popover.mjs generates
// both, so the comparison survives whichever count the post's demo ships with.
import { DeleteDemo as DeleteDemoFour } from 'virtual:delete-demo-four'
import { DeleteDemo as DeleteDemoThree } from 'virtual:delete-demo-three'
import { CardDetails, ITEMS_FOUR } from '../popover/PopoverDemo'

const mount = (id: string, node: React.ReactNode) => createRoot(document.getElementById(id)!).render(node)
mount('delete-four', <DeleteDemoFour />)
mount('delete-three', <DeleteDemoThree />)
mount('details-four', <CardDetails items={ITEMS_FOUR} oldHint />)
mount('details-three', <CardDetails />)
