# Captain Laundry character design guidelines

These are the standing character rules for every Captain Laundry game in this repo (the survivor game, Quest, Tower of Suds, Suds Run, Spin Cycle, Wash Defense, Suds Kart, Fold Rush, Fold Stack, Captain Laundry's Laundromat, Sock Match and Suds Squadron) and for any future title.
Follow them for new characters, updates and redraws so the cast stays recognisable from game to game.

## Standing rules

1. **All future female main characters across Captain Laundry games are redheads.** This covers Wash Defense updates, any new games, and redraws of existing characters. Use vibrant, shaded red hair: deep auburn in the shadows, copper in the midtones and warm ginger highlights. Never flat orange, and never brown or black.
2. **Shaded arcade character-sheet style.** All character art is drawn in code with the shared shaded painter (`quest/src/gfx.ts`). It uses a fixed top-left light, hand-picked colour ramps (darkest to lightest), part edges and an ink outline (`INK`, `#16131f`). Don't add flat-filled or anti-aliased sprites.
3. **Reuse the shared ramps.** Start from `R` in `quest/src/gfx.ts` (navy, silver, red, gold, skin and so on) and the Suds Kart ramps in `suds-kart/src/racers.ts`. Only add a new ramp when nothing fits, and give it 5-7 steps.
4. **Readable silhouettes.** Each hero has one signature shape that still reads at sprite size, such as Captain Laundry's round helmet and cape or Ironing Girl's ponytail and visor band. Keep it in every pose and from every angle.
5. **Hair must pop against the costume.** Separate the hair from the suit with a contrasting accent (a silver band, cyan trim or a white cape) and keep the hair hue warmer and more orange than any red or coral in the outfit.

## Captain Laundry

The hero of every game. A laundromat superhero in a washer-drum helmet.

| Part | Look | Ramp |
|---|---|---|
| Helmet | Round, chrome silver dome with ear pods and a white shine at top left | `R.silver` |
| Face | Bright yellow, with black dot eyes and a wide smile | `R.yellow` |
| Suit | Navy bodysuit | `R.navy` |
| Chest logo | Light-blue swirl (white and `#a8c8ff` on the kart model) | — |
| Belt | Gold | `R.gold` |
| Cape | Red, flowing behind | `R.red` |
| Gloves, boots, shoulders | Silver | `R.silver` |
| Suds Kart ride | Turbo Washer: a silver washer body with cyan trim, a glass porthole nose and drum wheels. Bubble exhaust. | `R.silver`, `CYAN` |
| Suds Squadron plane | Twin-boom suds fighter: silver booms with red engine cowls, navy wings with red tips and a central nacelle with a washer-porthole nose. His silver helmet and red cape stripe show through the canopy. Soap-bubble cannons. | `R.silver`, `R.navy`, `R.red` |

## Ironing Girl

Captain Laundry's speed-and-drift partner, introduced in Suds Kart and the lead of Fold Rush. She is the reference design for future female leads.
Her 2D walking sprite set (front, back, side, carry, fold, toss) is in `fold-rush/src/partner.ts`.

| Part | Look | Ramp |
|---|---|---|
| Hair | **Vibrant red.** A full cap with bangs, side locks and a swinging ponytail. Deep auburn shadows, copper midtones, ginger highlights and darker strand shading. | `HAIR` in `suds-kart/src/racers.ts` (`#2a0705` → `#ffad5e`) |
| Visor band | Silver headband with a gold steam-iron crest and a cyan gem | `R.silver`, `R.gold` |
| Face | Warm skin, dark eyes, a white smile and rosy cheeks (`#ff9f8a`) | `R.skin` |
| Suit | Coral bodysuit with a white and pale-cyan steam-iron emblem on the chest | `CORAL` |
| Accents | Cyan belt, shoulder pads and gloves | `CYAN` |
| Cape | White steam cape | `STEAM` |
| HUD colour | `#ff7a64` (dark partner `#86202a`) | — |
| Suds Kart ride | Steam-Iron Racer: a pointed silver soleplate, a coral shell with a cyan centre stripe and a silver iron handle at the back. Steam exhaust. | `R.silver`, `CORAL`, `CYAN` |
| Suds Squadron plane | Steam-Iron Wingman: the same soleplate, shell and handle with coral-tipped wings. Her red hair, silver band and ponytail show in an open cockpit lined in dark cyan so the hair pops. Steam-beam guns. | `R.silver`, `CORAL`, `CYAN`, `HAIR` |

## Checklist for new or updated characters

- Female main character? Red hair, shaded as described above.
- Built with the shared painter and ramps, with an ink outline.
- Signature silhouette reads at sprite size, from every angle the game shows.
- Hair, costume and vehicle palettes are separated by a contrasting accent.
- Check every place the character appears: portraits, select screens, in-game sprites or turntables, results and podium screens, and README screenshots.
