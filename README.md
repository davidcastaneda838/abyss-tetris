# 🐙 Abyss Tetris — a classic reborn in the deep sea

**Abyss Tetris** is a full web arcade cabinet: the classic Tetris game mode
set (Marathon, Sprint 40, Ultra), modern spin mechanics, a Top-10 leaderboard,
and a deep-sea / bioluminescent aesthetic — glowing plankton, rising bubbles,
light shafts filtering down through the water column, and a real-time
synthesized soundtrack. All in pure vanilla HTML, CSS and JavaScript.

No build step, no frameworks, no images, no audio files. Open `index.html`
in a browser and it runs.

## 🌊 The look

- **The water column** — a fixed CSS backdrop that gradients from sunlit
  surface blue at the top down to the near-black abyss at the bottom
  (never painted on the canvas, so the playfield stays clean)
- **Light shafts & caustics** — drifting surface shimmer above the cabinet
- **Bubbles & plankton** — layered dots rising on seamless CSS loops,
  pulsing with bioluminescent glow
- **Murk grain + depth vignette** — a layered overlay for the underwater feel
- **Biolume blocks** — pre-rendered sprites with a baked-in color halo,
  seven hue-separated tetromino colors so spike/spin reads stay instant
- **Pressure surge** — screen shake and a brightness surge on Tetris clears
- **Neon-deep HUD** — glowing panels, jellyfish-pink danger pulse when the
  stack gets high

## 🎵 The sound

Every sound is generated in real time with the Web Audio API.

- **Deep-sea "Korobeiniki"** — the classic Tetris melody played on a glassy
  sea-bell lead (sine fundamental with shimmering partials, dotted-eighth
  echo), a rolling triangle bassline, sonar thumps on 1 & 3, and bubble pops
  on the backbeats
- **SFX bank** — sine-blip moves, water-sweeps on hard drops, bubble sweeps
  on line clears, a four-note arpeggio for a Tetris, a sinking sonar for
  game over

Toggle sound with <kbd>M</kbd> or the sound box. Muted state is remembered.

## 🕹️ Gameplay

- **7-bag randomizer**, 3-piece preview, hold with one swap per piece
- **Modern rotations** with a full kick table (wall kicks, floor kicks,
  and the I-piece kick set), plus **T-spin** detection (3-corner rule)
- **Lock delay** 500 ms with up to 15 resets, DAS 160 ms / ARR 40 ms
- **Scoring** — guideline values, B2B ×1.5, combo scaling, perfect-clear bonus
- **Modes** — Marathon (endless, gravity rises every 10 lines, ranked by
  score), Sprint 40 (ranked by time), Ultra (3:00 on the clock at fixed speed)
- **Top 10 leaderboard** per mode, stored in `localStorage` under the
  `abyss-tetris-*` prefix, with initials entry on a new record
- **Ghost piece, line-clear flash, particle bloom, score popups, screen shake**
- **Responsive** — the cabinet scales down on short and narrow screens
- **`prefers-reduced-motion`** respected — every animation stops

## 🛠️ Tech

- **HTML5 Canvas** for the playfield (with pre-rendered glow-sprite blocks
  rendered at `devicePixelRatio` for crisp edges)
- **CSS** for the backdrop, cabinet, and all overlay effects
- **Web Audio API** for 100% procedural synthesis
- **`localStorage`** for leaderboard, mode, and mute state

Live demo: **https://davidcastaneda838.github.io/abyss-tetris/**

*Built with ❤️ and a lot of deep water.*
