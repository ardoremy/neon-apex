# Neon Apex

[Play Sunset Circuit](https://ardoremy.github.io/neon-apex/) in a modern browser. Race the pink Comet GT against two computer drivers over three laps. Your fastest lap is saved in this browser when local storage is available.

## Run locally

Open index.html directly, or run `npx --yes http-server . -p 8173 -a 127.0.0.1 -c-1` from this folder with Node.js installed and visit http://127.0.0.1:8173. No build step is needed.

## Drive

- Hold ↑ or W to accelerate. Use ↓ or S to brake.
- Steer with ← and → or A and D. The car follows the road automatically. Tap toward the inside of a bend to shorten your line.
- Hold Space briefly while steering to slide. Release it and straighten up to regain grip.
- Press Escape to pause or resume. Enter starts another race from the results screen.
- On phones, hold Gas with one thumb and steer with the other. Tap Drift while turning. The speaker button toggles sound.

## Tune the game

Edit `HANDLING` at the top of game.js and reload. Try raising `topSpeed` from 480 to 510 or lowering `grip` from 7 to 5 for longer slides. Speed is in world pixels per second. Higher `driftGrip` makes the handbrake slide settle sooner. Increase `assist` toward 1 for easier turns.

The `bends` array in game.js defines the circuit. Rival speeds are in `race()`. The rivals follow the track independently and cannot knock you off course. drive.js handles physics and race rendering. sky.js and comet.svg draw the title artwork.
