# EMBERCREST — 2D Pixel Action Frontier

A zero-build, 60fps HTML5 Canvas 2D pixel-art action-frontier game featuring **five distinct Wu Xing elemental kits**, **Pure Elemental `R` transformations**, **Elemental Slash (`1v1 BO3` • `3v3 BO5` • `5v5 Full Elements BO7`)**, **Endless Survival (Stages 1–100, up to 1,000 foes & 5 bosses)**, **Quick Clash skirmishes**, and a **live open-world Hearth Camp** with base-building and relics.

## How to Play
- **Zero-setup:** Double-click `index.html` directly in any modern desktop or mobile browser.
- **Local server (recommended):** Run `python -m http.server 8765` in this folder and open `http://127.0.0.1:8765`.

## Five Wu Xing Elements

Each element has a completely distinct combat kit across **Left Click (`LMB`)**, **Right Click / `Shift`**, **`Q`**, **`E`**, and **`R` (Pure Elemental Form)**:

| Element | Class | `LMB` Primary | `Shift` / Right-Click | `Q` Signature | `E` Signature | `R` Pure Elemental Form |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 🔥 **Fire** | Ember Warden *(Burst Diver)* | Standard 3-hit cleave + 3rd-hit AoE ember splash & Scorch | **Blaze Leap** — Long-range dash leaving scorching fire trails | **Cinder Wave** — Expanding fire wave that melts turrets & applies Scorch | **Inferno Rush** — Damaging i-frame dash; detonates Scorched foes in an AoE blast + CD refund | **Living Inferno** — +Atk/Crit/Speed, flame trails & extra wave finishers |
| 💧 **Water** | Tide Weaver *(Evasive Flow)* | Ranged 3-shot **Aqua Bolts** (3rd hit pierces & AoE splashes) | **Ripple Step** — Ultra-low CD short fluid dash | **Tidal Riposte** — Low-CD dodge-counter stance firing a piercing counter-wave on hit | **Mist Veil** — Turn transparent & untouchable with +50% speed (breaks on attack) | **Living Tide** — +Speed/Atk Spd, -40% CDs & 3-bolt hydro fan |
| 🪨 **Earth** | Terra Guard *(Juggernaut)* | Slow, devastating **Seismic Maul** with heavy stun & knockback | **Earth Burrow** — Dive underground (`0.36s`) to glide under swarms/shots & erupt in a stun shockwave *(blocked while Rooted)* | **Erupting Peak** — Summons a solid rock peak knocking foes away (**Wall-Slam** combo into walls) | **Stone Rampart** — Raises a solid stone wall that blocks enemies & destroys enemy projectiles | **Tectonic Colossus** — Stone shield, +DR/Atk/Spd, quake footsteps & 145px tremor slams |
| 🌿 **Wood** | Grove Strider *(Zone Control)* | Long-reach **Briar Lash** (+60% bonus dmg vs Rooted & 3rd-hit heal) | **Sylvan Sprint** — +65% move speed surge with startup dodge window | **Entangling Roots** — Thorn burst + 3.2s root zone trapping foes | **Sanctuary Canopy** — 42% DR & steady healing nature zone | **Briar Treant** — +Speed/Atk Spd/Reach, strong regen & trailing snare-roots |
| ⚙️ **Iron** | Iron Architect *(Fortress Engineer)* | Lower-dmg **Rivet Strike** with heavy 3rd-hit knockback shove | **Ironclad Plating** — Temp shield, DR & thorns with startup **Perfect Deflect** | **Steel Spikes** — Persistent spike fields (up to 2) that pierce & slow shoved foes | **Auto-Turret** — Deploy a locking laser turret for sustained crossfire | **Siege Automaton** — Iron shield, +DR, overclocked turrets, twin flechettes & spike steps |

### Organic Wu Xing Matchups
Rather than artificial flat damage multipliers, elemental counters emerge naturally from kit interactions:
- **Fire → Iron / Wood:** Deals `+65%` damage to shields, melts turrets with `Cinder Wave`, and Scorch cuts enemy damage reduction by `25%`.
- **Water → Fire:** Cleanses Scorch, douses fire waves/trails, and punishes burst dives with `Tidal Riposte`.
- **Earth → Water / Iron:** `Stone Rampart` blocks ranged bolts and turret fire, while `Earth Burrow` dives cleanly under kiting.
- **Wood → Earth:** `Entangling Roots` locks out `Earth Burrow` and outranges `Seismic Maul`, while `Sanctuary Canopy` sustains through heavy blows.
- **Iron → Wood:** `Steel Spikes` + `Auto-Turret` control space and punish melee/sprint pressure without chasing into roots.

## Game Modes
- **🗺️ Frontier & Hearth Camp:** Explore 5 escalating sectors, claim Beacons, discover 8 Relics, build/upgrade camp structures, and defeat 5 Rival Champions.
- **⚔️ Elemental Slash (`1v1 BO3` • `3v3 BO5` • `5v5 Full Elements BO7`):** Battle across **Easy / Normal / Hard** difficulties in solo 1v1 showdowns, customizable 3v3 elemental squads, or full 5v5 all-elements teamfights with shared elemental synergy and instant tag-swap on KO.
- **🔥 Endless Survival:** Fight escalating waves with a **Stage Selector (Stages 1–100)**, **5 selectable Arena Biomes** that expand dynamically up to `96×74`, stationary provoke-only enemies, and multi-boss milestones (2–5 bosses from Wave 60–100, capping at 1,000 foes).
- **🏆 Quick Clash:** Short objective-based skirmishes (Control Point, Supply Scramble, Elimination).

## Controls
- **Move:** `WASD` / `Arrow Keys` (or virtual thumbstick on touch screens)
- **Primary 3-Hit Combo:** `Left Click`, `Space`, or `J` (hold to chain)
- **Elemental Mobility / Defense:** `Shift`, `Right Click`, or `K` (trigger Perfect Dodge / Deflect / Burrow on incoming hits for empowered counter-strikes & cooldown refunds)
- **Signature Skill 1:** `Q` or `1` (swappable with Shockwave Slam / Ricochet Chakram)
- **Signature Skill 2:** `E` or `2` (swappable with Auto-Turret / Gravity Snare)
- **Pure Elemental Form (Ultimate):** `R` at 100% Surge charge
- **Interact:** `F`
- **Camp, Loadout & Quick Element Switcher:** `B` or `Tab`
- **Settings & Save Slots:** `Esc` (supports multiple profiles + JSON / save-code export & import)

## Project Structure
```text
index.html         Entry point & HUD/modal layout (zero build step)
style.css          Responsive desktop & mobile UI styling
js/
  constants.js     5 Wu Xing classes, elemental kits, skills, relics, sectors & buildings
  sprites.js       Procedural pixel-art sprites (Wardens, 22×22 Pure Elemental R forms, foes, props)
  entities.js      Player combat, all 5 elemental skills, Perfect Dodge/Deflect & R transformations
  ai.js            Enemy AI, reactive Elemental Slash squad AI, Rival Champions & ranged cues
  game.js          Core 60fps loop, physics, projectiles, hazards, Wu Xing interactions & rendering
  modes.js         Endless Survival (Stages 1–100 + 5 biomes) & Elemental Slash (1v1/3v3/5v5)
  quickclash.js    Quick Clash skirmish modes
  world.js         Overworld frontier, sector arenas, expandable survival & Elemental Slash arenas
  ui.js            HUD, minimap, Camp/Loadout/Profile modals, Elemental Slash & Survival pickers, touch controls
  audio.js         Procedural Web Audio synth SFX & adaptive combat music
  storage.js       Multi-profile localStorage persistence + JSON / save-code transfer
```
