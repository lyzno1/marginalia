# 0024. The navigation demo models Next.js loading.tsx with a keyed Suspense boundary

Status: Accepted

## Context

The post "loading.tsx 为什么每次都出现" needs a demo showing why the loading skeleton appears on every navigation. In Next.js the LoadingBoundary sits under the segment's key, and navigation is a transition. React throttles showing a fallback for 300ms.

## Decision

- A small console with three pages, the fewest to move between in both directions. Each page's data comes back after `DELAY` (100ms) and is fetched on every visit, like a route's RSC payload. 100ms is well under React's 300ms fallback throttle, so the loading.tsx version visibly holds its skeleton about three times longer than the data takes.
- Navigation runs in `startTransition`. The two versions differ only in the Suspense boundary: "loading.tsx" keys it by the route, so every navigation mounts a new boundary and React shows its fallback; "页面里的 Suspense" keeps one boundary mounted, which has already shown content, so the transition keeps the old page until the new one is ready.
- The request is created in the click handler (`go`), never during render.
- The first page uses `settled()`: a resolved promise with `status = 'fulfilled'` and `value` set, which React's `use` reads at once without suspending.
- Switching version resets to the home page.
- The skeleton draws the same two lines as a page (a title and a sentence) as grey bars, so swapping between them moves nothing below.
- Tab panels follow [0022](0022-demo-frame-tabs-and-delete-focus.md).

## Consequences

Raising `DELAY` above 300ms hides the point of the demo, because the skeleton would then be justified. Creating the promise during render refetches on every render.

## Where

- `src/components/demos/NavigationDemo.tsx`: `DELAY`, `settled`, `request`, `NavigationDemo`, `PageView`, `Skeleton`
- `src/components/demos/demo.module.css`: `.Console*`, `.SkeletonBar`
