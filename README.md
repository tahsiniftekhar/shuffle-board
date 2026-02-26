# Shuffle Board Challenge

A drag-and-drop card shuffling application built with modern React and TypeScript. Implements fluid interactions with pointer event handling and dynamic state management.

![shuffle board](<./public/shuffle-board.png>)

## Core Features & Implementation

- **Pointer Event Capture** — Uses `setPointerCapture()` for precision drag tracking with offset calculations
- **Smart Drop Detection** — Calculates insertion index by comparing pointer position against cumulative card heights and gaps
- **Smooth Animations** — `requestAnimationFrame` interpolation (35% easing) for drop-target height transitions
- **Discriminated Union Types** — Drag state modeled as discriminated union for exhaustive type checking
- **Synchronized Batching** — `flushSync` for atomic state updates during drop operations
- **Dynamic DOM References** — Map-based card ref management for efficient pointer capture and position queries
- **Cross-Column Transfer** — Intelligent card reordering between columns with boundary clamping

## Stack

- **React 19** — Hooks-based UI with `useEffect`, `useRef`, `useMemo`
- **TypeScript 5.8** — Strict type safety with discriminated unions
- **Vite 7** — Development server with HMR
- **Tailwind CSS 4** — Production-optimized styling

## Setup & Development

```bash
# Install dependencies
pnpm install

# Start dev server with HMR
pnpm run dev

# Type check and build
pnpm run build

# Lint code
pnpm run lint

# Preview production build
pnpm run preview
```

## Development

- ESLint configured with TypeScript and React best practices
- Fast Refresh enabled for instant HMR feedback
- Type-aware build with `tsc` for production
