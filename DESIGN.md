# Captain Laundry character design guidelines

These are the standing character rules for every Captain Laundry game in this repo (the survivor game, Quest, Tower of Suds, Suds Run, Spin Cycle, Wash Defense, Suds Kart, Fold Rush, Fold Stack, Captain Laundry's Laundromat, Sock Match, Suds Squadron, Suds Empire, Suds Flip and Percy & Schmoe) and for any future title.
Follow them for new characters, updates and redraws so the cast stays recognisable from game to game.

## Standing rules

1. **All future female main characters across Captain Laundry games are redheads.** This covers Wash Defense updates, any new games, and redraws of existing characters. Use vibrant, shaded red hair: deep auburn in the shadows, copper in the midtones and warm ginger highlights. Never flat orange, and never brown or black.
2. **Shaded arcade character-sheet style.** All character art is drawn in code with the shared shaded painter (`quest/src/gfx.ts`). It uses a fixed top-left light, hand-picked colour ramps (darkest to lightest), part edges and an ink outline (`INK`, `#16131f`). Don't add flat-filled or anti-aliased sprites.
   The one exception is **Suds Empire**, whose board, tokens and card art must stay razor-sharp at any size and pixel density, so its characters are vector SVG (`suds-empire/src/figures.ts`, with shared gradients in `suds-empire/src/paint.ts`). They keep the same colour ramps as gradients, the top-left light and the `INK` outline, so they read as the same cast.
   **Suds Flip** reuses the Suds Empire figurines unchanged for its hero cards, results screen and disc emblems (`suds-flip/src/art.ts`), adding only mouth overlays for its expressions.
   **Percy & Schmoe** is the other exception: Percy and Schmoe are Aaron's real cats, so their sprites, portraits and title art are the approved high-resolution paintings in `percy-schmoe/assets/`. Percy is a chunky orange-and-white British Shorthair with a white blaze, white muzzle and one small ginger smudge on the viewer's left side of his upper lip only. Schmoe is a lean orange mackerel tabby whose ears flatten sideways and back when he is scared. Captain Laundry and Ironing Girl keep their signature looks: washer-drum helmet, navy suit, red cape, and Ironing Girl's vibrant red hair.
   Every Suds Empire token is a full-body collectible figurine standing on a beveled silver pedestal. The player colour lives only on the pedestal's enamel band and the soft glow under the piece on the board, never as a disc or badge frame around the figure.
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
| Suds Squadron flight | Flies up the screen in the classic superhero pose: both fists stretched overhead and firing soap bubbles, silver helmet and yellow face between the arms, navy suit with the swirl logo and gold belt, silver boots trailing and the red cape rippling behind. He leans into turns and the Spin Cycle Roll is a corkscrew barrel roll that shows the face, the side and the cape in turn. | `R.silver`, `R.navy`, `R.red`, `R.yellow`, `R.gold` |
| Suds Empire figurine | Full-body collectible figurine on a silver pedestal, also used at large size beside the board title: chrome helmet with twin dark visor slots and ear pods, smiling yellow face, navy suit with the swirl logo, silver pauldrons, gauntlets and boots, gold belt and a flowing red cape. | `R.silver`, `R.navy`, `R.red`, `R.yellow`, `R.gold` |
| Suds Flip hero and disc | The Suds Empire figurine on a pedestal with a royal-blue (`#2b5fd9`) band, with grin, shocked, sad and thinking mouths. His disc side is navy with a silver rim and a round crop of his helmeted head and shoulders. | `R.silver`, `R.navy`, `R.red`, `R.yellow`, `R.gold` |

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
| Suds Squadron flight | Flying wingman: the same pose as Captain Laundry at the wingman scale (26x24 against his 34x30). Coral suit with cyan gloves, boots and belt, the steam-iron emblem, the silver visor band with its gold crest, and a white steam cape. Her red hair streams back past her shoulders over the white cape so it pops. Steam beams from her fists. | `CORAL`, `CYAN`, `STEAM`, `HAIR`, `R.silver` |
| Suds Empire figurine | Follows the approved Suds Empire mockup, so it drops the visor band: voluminous long wavy red hair with no headband, big blue eyes and a warm smile, a white and teal suit with the swirl emblem, a white steam cape, silver gauntlets and boots, and a chrome steam iron held up in one hand. Same figurine on the token pedestal and beside the board title. | `HAIR`, `CYAN`, `STEAM`, `R.silver` |
| Suds Flip hero and disc | The Suds Empire figurine on a pedestal with a coral (`#ff7a64`) band, with grin, shocked, sad and thinking mouths. Her disc side is pearl white with a coral rim and a round crop of her face framed by her red hair. | `HAIR`, `CYAN`, `STEAM`, `R.silver` |

## Stain Slayer Suzy

A stain-busting rival introduced in Suds Empire, armed with a spray bottle. As a female main character she is a redhead.

| Part | Look | Ramp |
|---|---|---|
| Hair | **Vibrant red**, big and curly, shaded like Ironing Girl's | `HAIR` |
| Face | Warm skin with freckles, dark eyes, a smile and rosy cheeks | `R.skin` |
| Goggles | Green-rimmed goggles across her forehead, over the bangs | lime |
| Suit | Purple top with a lime collar over a lime undershirt | purple, lime |
| Badge | A spray bottle on the chest | lime |
| Suds Empire figurine | Full body on the silver pedestal, curls spilling over her shoulders, spray bottle held ready | `HAIR`, purple, lime |

## Percy and Schmoe

The heroes of **Percy & Schmoe: The Great Laundromat Escape**.

| Part | Look |
|---|---|
| Percy | Chunky orange-and-white British Shorthair, mostly white body with big ginger patches, ginger head, white blaze, white muzzle and chest, golden eyes. One small ginger smudge sits on the viewer's left upper lip, just below-left of the pink nose. The other side of the lip stays white. |
| Schmoe | Lean athletic orange mackerel tabby, golden eyes, worried face. When scared, the ears flatten out to the sides and back. |
| Captain Laundry | Prisoner in the boss room, still in the washer-drum helmet, navy suit and red cape. |
| Ironing Girl | Red-haired getaway driver in the outro. |

## Checklist for new or updated characters

- Female main character? Red hair, shaded as described above.
- Built with the shared painter and ramps, with an ink outline.
- Signature silhouette reads at sprite size, from every angle the game shows.
- Hair, costume and vehicle palettes are separated by a contrasting accent.
- Check every place the character appears: portraits, select screens, in-game sprites or turntables, results and podium screens, and README screenshots.
