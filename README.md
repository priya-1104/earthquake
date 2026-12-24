# G0979: Earthquake Response

A top-down emergency search-and-rescue HTML5 Canvas game set in a quake-damaged urban district.

## Project Structure

```text
├── index.html          # Game shell, title screen, HUD, and status modals
├── style.css           # Dark disaster-response styling and responsive layout
├── game.js             # 60fps Canvas simulation loop, hazards, and Web Audio synth
├── assets/
│   ├── emblem.svg      # Rescue shield favicon and emblem
│   └── medkit.svg      # Field medkit icon asset
├── src/
│   └── assets/images/  # Generated title-screen backdrop key art
└── README.md           # Project overview and controls
```

## Controls

- **Move:** `WASD` or Arrow Keys
- **Clear Rubble / Action:** Hold `Space` or `E` near rubble piles
- **Sprint:** Hold `Shift`
- **Pause:** `Esc` or `P`
- **Mute / Unmute Audio:** `M`

## Gameplay

1. Locate waiting and trapped survivors across damaged city blocks (off-screen chevrons indicate direction).
2. Hold `Space` near rubble piles to break through concrete and free trapped survivors.
3. Escort up to two survivors at a time back to the emerald **H-Pad Safe Zone** to extract them.
4. Watch for **aftershock warnings**, **falling debris target rings**, and **ruptured gas vents**.
5. Secure all 3 sectors before reaching 3 survivor losses or losing responder suit HP.

## Running Locally

```bash
npm install
npm run dev
```

Open the local development URL shown in the terminal, then click **Start Game** (or press `Enter` / `Space`).
