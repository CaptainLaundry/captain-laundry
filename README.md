# Captain Laundry

A laundry-themed, Vampire Survivors-style survival game for the browser, brought to you by Curbside Laundries.
Steer Captain Laundry through endless waves of rogue clothes while your weapons fire on their own.
Collect soap bubbles to level up, evolve your weapons, and survive until the Laundry Mountain shows up. Then defeat it.

**Play:** https://captainlaundry.github.io/captain-laundry/

![Gameplay](screenshots/d-evolved-play.png)

There is also a second game, **Captain Laundry Quest: The Spin Cycle Saga**, a top-down action-adventure in the classic 8- and 16-bit adventure style.
Play it at https://captainlaundry.github.io/captain-laundry/quest/ or with the **QUEST MODE** button on the survivor title screen.

The third game, **Captain Laundry: Tower of Suds**, is a single-screen climbing platformer.
Play it at https://captainlaundry.github.io/captain-laundry/tower/ or with the **TOWER MODE** button on the survivor title screen.

The fourth game, **Captain Laundry: Suds Run**, is a side-scrolling platformer.
Play it at https://captainlaundry.github.io/captain-laundry/suds-run/ or with the **SUDS RUN** button on the survivor title screen.

## Controls

| | Desktop | Phone / tablet |
|---|---|---|
| Move | WASD or arrow keys | Drag anywhere (floating joystick) |
| Pick upgrade | Click, or keys 1-4 / arrows + Enter | Tap a card |
| Pause | Esc / P or the pause button | Pause button |
| Sound | Sound button (setting is saved) | Sound button |

## Content

- **Stages:** Suds City Laundromat, The Lost Sock Dimension, Clothesline Countryside, The Lint Trap Caverns
- **Enemies:** Sock Swarm, Undie Bat, T-Shirt Ghost, Pants Walker, Lint Blob (splits when popped), Hoodie Brute (mini-boss), The Laundry Mountain (final boss at 10:00)
- **Weapons:** Pod Launcher (starting weapon), Dryer Sheet Orbit, Softener Splash, Bleach Beam, Iron Smash, Clothespin Boomerang, Static Shock, Bubble Burst
- **Passives:** Stain Remover, Spin Cycle, Lucky Quarter, Fabric Guard, Starch, Clothesline, Wool Socks, Fresh Scent

### Evolutions

Get a weapon to max level and own its partner passive. Then open a Laundry Basket (Hoodie Brutes drop them, and Pants Walkers sometimes do) to evolve the weapon.

| Weapon | + Passive | = Evolution |
|---|---|---|
| Pod Launcher | Spin Cycle | Mega Pod Barrage |
| Dryer Sheet Orbit | Lucky Quarter | Fresh Breeze Cyclone |
| Softener Splash | Fabric Guard | Lavender Flood |
| Bleach Beam | Stain Remover | Ultra Whitening Ray |
| Iron Smash | Starch | Steam Press Quake |
| Clothespin Boomerang | Clothesline | Clothesline Cyclone |
| Static Shock | Wool Socks | Thunder Dryer |
| Bubble Burst | Fresh Scent | Foam Fortress |

## Quest mode

Explore 9 overworld screens around the laundromat village of Sudsville, clear 2 dungeons and beat the Lint Trap Dragon and the Spin Cycle King.

![Quest mode](screenshots/quest-sudsville.png)

| | Keyboard | Gamepad | Phone / tablet |
|---|---|---|---|
| Move | Arrow keys or WASD | D-pad / left stick | On-screen d-pad |
| A: blade, talk, read, open | Z, J or Space | A | A button |
| B: use the selected item | X or K | B / X | B button |
| Items and pause menu | Enter, Esc, P or I | Start | MENU button |
| Mute | M | | Sound option in the menu |

- **Items:** Plunger Blade, Wash Wand (fires a beam at full health), Frisbee Dryer Sheet, Detergent Pod Bombs, Spray Bottle, Retractable Clothesline, Ironing Board Shield, Fabric Softener (auto-revive)
- **Enemies:** Lint Lobber, Hamper Brute, Moth, Washer Mimic, Sock Skeleton, Static Wizard
- **Dungeons:** Lint Lair (Lint Trap Dragon) and Spin Cycle Keep (Spin Cycle King), each with keys, locked doors, a puzzle and a dungeon item
- Quarters buy gear at the Quarter Shop, hidden caves hold a heart container and the Wash Wand, and progress saves to the browser automatically.

The quest lives in `quest/` (`quest/index.html` and `quest/src/`). All of its art and audio are original and generated in code.

## Tower of Suds

The Agitator, a furious giant washing machine, has carried Pip the laundromat kitten to the top of the tower.
Climb girders and ladders, jump over everything it throws, and reach Pip before the bonus timer runs out.

![Tower of Suds](screenshots/tower-rinse-ramps.png)

| | Keyboard | Gamepad | Phone / tablet |
|---|---|---|---|
| Move and climb | Arrow keys or WASD | D-pad / left stick | On-screen d-pad |
| Jump | Space, Z, X, J or K | A / B / X / Y | JUMP button |
| Start / confirm | Enter or any jump key | Any face button | Tap the menu, or JUMP |
| Pause | Esc or P | Start | PAUSE button |
| Mute | M | | SOUND button |

- **Stages:** Rinse Ramps (sloped girders), Folding Floor (conveyor belts, one reverses), Bubble Lifts (rising and sinking rafts over a suds pit), Shutdown Switches (step on all four switches to unplug the Agitator)
- **Hazards:** rolling detergent bottles that sometimes take ladders, hopping laundry baskets, bouncing sock balls, and static sparks that crawl out of the dryer, hamper and floor grates and chase you
- **Plunger:** grab one to smash hazards for 8 seconds (you can't climb while holding it)
- **Scoring:** jumping over hazards scores 100, then 200 and 500 for combos. Smashes, bonus items (lost socks, quarters, pods) and the remaining bonus timer score too. You get an extra life at 10,000 points and then every 20,000.
- Each round loops the four stages faster. The high score saves to the browser.

The tower lives in `tower/` (`tower/index.html` and `tower/src/`). It reuses the quest's shaded painter and hero sprite, and its art and audio are original and generated in code.
Add `?stage=1`–`4` (and optionally `&round=2`) to jump to a stage. With `?debug`, `N` clears the stage, `G` toggles god mode, `U` gives a plunger, `C` stops the boss and `K` loses a life.

## Suds Run

Rogue laundry has escaped the machines of Suds City. Run and jump across two worlds of four levels each, then beat the Lint Golem and Baron Von Wrinkle to win back the golden socks.
Each level ends at a clothesline: grab the pole and hang up the last sock. The higher you grab it, the more points you score.

![Suds Run](screenshots/suds-run-laundromat.png)

| | Keyboard | Gamepad | Phone / tablet |
|---|---|---|---|
| Move | Arrow keys or WASD | D-pad / left stick | On-screen d-pad |
| Jump (hold to jump higher) | Space, Z or K | A / Y | A button |
| Run, and fire bubbles with the Blaster | Shift, X or J | B / X / triggers | B button |
| Drop down a laundry chute | Down or S | D-pad down | D-pad down |
| Start / confirm | Enter or jump | Start / A | Tap the menu, or A |
| Pause | Esc or P | Start | PAUSE button |
| Mute | M | | SOUND button |

- **Worlds:** Suds City (Laundromat Floor, Lint Basement, Sudsy Rooftops, Dryer Fortress) and Spin Cycle Heights (Clothesline Park, Dryer Duct, Midnight Rooftops, Wrinkle Works)
- **Enemies:** walking socks, snapping clothespins (some hide in laundry chutes), hopping lint bunnies, hampers you can stomp and kick, swooping dryer sheets, plus the Lint Golem and Baron Von Wrinkle bosses
- **Wash blocks and towel blocks:** bump them for quarters (100 quarters = extra life), power-ups, lucky socks and multi-coin towels. Big Captain Laundry can break towel blocks.
- **Power-ups:** Fresh Pack (grow big), Detergent Blaster (shoot soap bubbles), Static Charge (9 seconds of invincibility) and the Lucky Sock (extra life)
- Some laundry chutes lead to bonus rooms. Checkpoint flags, steam vents, moving lifts and boiling suds pits complete the levels.
- Lives, score, quarters and a timer are shown at the top. Unlocked levels and the high score save to the browser, and the world map lets you replay any unlocked level.

The game lives in `suds-run/` (`suds-run/index.html` and `suds-run/src/`). It reuses the quest's shaded painter and hero sprite, and its art, levels and audio are original and generated in code.
Add `?level=1-1` through `?level=2-4` to start at a level and `?touch` to force the on-screen controls.
With `?debug`, `N` skips to the goal or boss, `G` toggles god mode, `B` cycles power-ups, `T` gives a Static Charge, `L` adds a life, `O` loses one, `U` unlocks every level and `[` / `]` jump 10 tiles. `?auto` turns on a simple autoplayer.

## Development

```bash
npm install
npm run dev      # local dev server
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build
```

The game uses TypeScript, Vite and plain HTML5 canvas, with no runtime dependencies other than the bundled pixel font.
All sprites, tiles and props are drawn in code (`src/sprites.ts`), and all sound and music are synthesized with WebAudio (`src/audio.ts`).

Adding `?debug` to the URL enables test keys: `]` skips ahead 60 seconds, `B` jumps to the boss, `L` levels you up and `G` toggles god mode.

## Deployment

Every push to `main` runs `.github/workflows/deploy.yml`, which builds the site and publishes it to GitHub Pages.
The build uses relative asset paths, so it works at `/captain-laundry/` without any extra configuration.
Pages needs a one-time setting: **Settings > Pages > Build and deployment > Source: GitHub Actions**.
