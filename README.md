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
- **Clear Rubble / Action:** Hold `Space` or `E` near rubble piles
- **Sprint:** Hold `Shift`
- **Pause:** `Esc` or `P`
- **Mute / Unmute Audio:** `M`

## Gameplay

1. Survey the entire damaged building interior on one screen — Executive Office, Conference Room, Records & Break Room, Central Corridor, Utility Room, Main Lobby, and Triage Bay.
2. Hold `Space` near rubble piles to break through fallen debris and free trapped survivors.
3. Escort up to two survivors at a time to either the **Exit Zone** (Main Lobby) or the **Triage Bay** to extract them.
4. Watch for **aftershock warnings**, **falling ceiling target rings**, and **ruptured steam/gas vents**.
5. Evacuate all 3 floors before reaching 3 survivor losses or losing responder suit HP.

## Running Locally

```bash
npm install
npm run dev
```

Open the local development URL shown in the terminal, then click **Start Game** (or press `Enter` / `Space`).
