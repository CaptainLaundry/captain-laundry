# Captain Laundry

A laundry-themed, Vampire Survivors-style survival game for the browser, brought to you by Curbside Laundries.
Steer Captain Laundry through endless waves of rogue clothes while your weapons fire on their own.
Collect soap bubbles to level up, evolve your weapons, and survive until the Laundry Mountain shows up. Then defeat it.

**Play:** https://captainlaundry.github.io/captain-laundry/

![Gameplay](screenshots/d-evolved-play.png)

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
