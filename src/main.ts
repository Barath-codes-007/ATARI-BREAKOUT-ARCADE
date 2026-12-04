import { launchBreakoutGame } from './core/Game.ts';

// Prevent accidental page scrolling from Space/Arrow keys or mobile touch gestures
window.addEventListener(
  'keydown',
  (ev) => {
    if (
      ev.code === 'Space' ||
      ev.code === 'ArrowUp' ||
      ev.code === 'ArrowDown' ||
      ev.code === 'ArrowLeft' ||
      ev.code === 'ArrowRight'
    ) {
      ev.preventDefault();
    }
  },
  { passive: false }
);

launchBreakoutGame('game-container');
