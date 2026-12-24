# G0979: Earthquake Response

A single-screen top-down emergency search-and-rescue HTML5 Canvas game set inside a quake-damaged multi-room building.

## Project Structure

```text
├── index.html          # Game shell, title screen, HUD, and status modals
├── style.css           # Dark disaster-response styling and responsive layout
├── game.js             # Single-screen 2D building interior, simulation, and Web Audio synth
├── assets/
│   ├── emblem.svg      # Rescue shield favicon and emblem
│   └── medkit.svg      # Field medkit icon asset
├── src/
│   └── assets/images/  # Generated title-screen backdrop key art
└── README.md           # Project overview and controls
```

## Controls

- **Move:** `WASD` or Arrow Keys
- **Locate / Interact / Escort:** Press `E` near hidden or located survivors
- **Clear Rubble:** Hold `Space` or `E` near rubble piles
- **Sprint:** Hold `Shift`
- **Pause:** `Esc` or `P`
- **Mute / Unmute Audio:** `M`

## Gameplay

1. Search the damaged building interior using the acoustic **Signal** indicator and directional radar arc to detect hidden survivors.
2. Approach a detected location and press **`E`** to inspect and locate the survivor (updates the **Located** counter).
3. Hold `Space` or `E` near trapped rubble piles to break through fallen debris and free trapped survivors.
4. Escort up to two located survivors at a time to either the **Exit Zone** (Main Lobby) or the **Triage Bay** to extract them.
5. Evacuate all 3 floors while watching for **aftershock warnings**, **falling ceiling target rings**, and **ruptured steam/gas vents**.

## Running Locally

```bash
npm install
npm run dev
```

Open the local development URL shown in the terminal, then click **Start Game** (or press `Enter` / `Space`).
