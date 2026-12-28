import { platform } from './systems/platform.ts';

// The order is a rule of the platform: the Bridge first, then the game, then "ready".
await platform.init();
platform.progress(0);
const { startGame } = await import('./main.ts');
platform.progress(15);
await startGame((share) => platform.progress(15 + share * 85));
platform.progress(100);
// Two frames later the title is really on screen.
requestAnimationFrame(() => requestAnimationFrame(() => platform.gameReady()));
