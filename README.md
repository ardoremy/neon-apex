# Neon Apex

[Play solo or online](https://ardoremy.github.io/neon-apex/) or host a private race for 2–6 people. Race three laps of Sunset Circuit. Your best lap is saved in this browser.

## Play with friends

Choose **Multiplayer**, pick a nickname and colour, then **Create lobby**. Share the invite link or six-character room code privately. The countdown begins when at least two people join and everyone presses **Ready**. Press **Rematch** after the results to race again.

Everyone drives through one another without collisions. The host calculates movement, lap times and finishing order. A race ends 35 seconds after the winner finishes or after four minutes, whichever comes first. Unfinished racers get a DNF. Leaving disconnects you. Rooms are temporary and disappear when empty or when the service restarts.

On GitHub Pages the lobby creator hosts the race. Keep the tab active and the screen awake. Closing it ends the room. PeerJS connects the browsers over WebRTC. Only share the invite with trusted friends, as direct connections can expose your IP address to other players. Some networks block peer connections. A Render deployment uses a dedicated Socket.IO server instead.

## Run locally

Install Node.js 22 or newer and run `npm ci`, then `npm start`. Open http://localhost:3000 in two tabs to try multiplayer. Run `npm test` for the automated checks. Append `?direct=1` to test the GitHub Pages transport locally. Opening index.html directly also works for solo play.

## Deploy

[Deploy to Render](https://render.com/deploy?repo=https://github.com/ardoremy/neon-apex) and review the free web service in render.yaml. Open the assigned HTTPS address to play both modes. Keep one instance because rooms live in memory. The GitHub Pages version works independently. Each service has its own set of lobbies, so use the invite link to reach the right one.

## Drive

- Hold ↑ or W to accelerate. Use ↓ or S to brake.
- Steer with ← and → or A and D. Release to keep your current heading. You can turn in place to recover from a wall hit.
- Hold Space briefly while steering to slide. Release it and straighten up to regain grip.
- Escape pauses solo races. Online races keep running.
- On phones, hold Gas with one thumb and steer with the other. Tap Drift while turning.

## Tune

Edit `HANDLING` in physics.js and restart the server and reload clients together. Try raising `topSpeed` from 480 to 510 or lowering `grip` from 7 to 5 for longer slides. Speed is in world pixels per second. Higher `driftGrip` makes the handbrake slide settle sooner. The `bends` array defines the circuit. Solo opponent speeds are in `race()` in game.js.

The bundled socket-client.js is the Socket.IO browser client distributed under the MIT license in socket-client.LICENSE.

The bundled peerjs.min.js is distributed under the MIT license in peerjs.LICENSE.
