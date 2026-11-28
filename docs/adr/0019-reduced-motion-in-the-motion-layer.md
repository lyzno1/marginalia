# 0019. Reduced motion keeps fades and drops movement, decided once in the motion layer

Status: Accepted

## Context

Readers who ask for reduced motion should still get feedback, not none (Emil Kowalski: fewer, gentler animations, not none). Components, demos and Base UI popups each set their own transitions, and a rule that has to win over all of them should not need `!important` ([0002](0002-cascade-layers-and-stacking-context.md)).

## Decision

- One place decides it: `@media (prefers-reduced-motion: reduce)` inside `@layer motion`, the last layer, which beats every component and demo. Base UI sets none of these properties inline.
  - `*, ::before, ::after` may transition only `opacity, color, background-color, display, overlay, --canvas-scrim`. `display` and `overlay` stay because they move nothing and keep the lightbox shown in the top layer while it fades; `--canvas-scrim` is the canvas's share of the photo scrim, a colour, and comes last so it shifts no other property's position in a duration list ([0018](0018-note-photos-and-lightbox.md)).
  - Base UI's `[data-starting-style]` / `[data-ending-style]` get `scale: none`, so a popup does not jump to its start scale before fading. Only scale is reset everywhere: a dialog is centred with `translate`, so `translate: none` applies only to a popover viewport's sliding content (`[data-activation-direction] > …`).
- The rule rewrites only `transition-property`; durations and easings still match by position in each element's own list. So `opacity` comes first in every transition list that has it, and under reduced motion it keeps its own duration. A guard test found two lists where this was wrong, `.gallery img` (was `transform 200ms, opacity 120ms`) and the demo `.Popover` (was `width, height, opacity, scale`); opacity now leads both.
- `transition-behavior: allow-discrete` is always its own declaration, with the longhands, never inside the `transition` shorthand: a browser that does not know `allow-discrete` drops the whole shorthand that contains it, losing the transition, not just the discrete part.
- `filter` does not transition under reduced motion, so blurs that would only jump are turned off there: the copy icon swap ([0013](0013-code-block-frame-and-copy-button.md)) and the popover viewport's text ([0022](0022-demo-behaviour.md)), and their scale with them.
- Every hover and press scale on the site sits behind `prefers-reduced-motion: no-preference`.
- Page transitions under reduced motion: see [0020](0020-cross-document-view-transitions-and-prerendering.md).

## Consequences

Moving these rules into an earlier layer lets component transitions override reduced motion. Resetting `translate` globally de-centres dialogs. Putting `opacity` later in a transition list gives the fade another property's duration under reduced motion.

Guarded by `src/style.test.ts`: "opacity comes first in any transition list" and "allow-discrete stays in its own transition-behavior declaration".

## Where

- `src/style.css`: `@layer motion`, `@media (prefers-reduced-motion: reduce)`
- `src/components/demos/demo.module.css`: transition lists, `.Viewport` blur rules
- `src/style.test.ts`
