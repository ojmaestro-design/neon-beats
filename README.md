# Neon Beats

An original neon rhythm-dodge game. Dodge the beat, beat the bosses, explore the world map.

**Play it:** https://ojmaestro-design.github.io/neon-beats/

Works on iPad (touch) and computer (WASD to move, SHIFT to dash, SPACE for your ability).

## For whoever is editing the code

- The game's code is in `client/src`. The main gameplay file is `client/src/components/GameCanvas.tsx`.
- Built-in levels and characters are in `client/src/data`.
- `docs` is the finished game that GitHub Pages shows. Don't edit it by hand: run `npm install`, then `npm run build:pages`.
- The hosted version has no server. Progress, scores and created levels are saved on each player's own device. `server` is kept for when online co-op comes back.

© All rights reserved. Please don't copy or sell this game.
