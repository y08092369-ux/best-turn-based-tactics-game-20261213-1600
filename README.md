# ⚔ Ashen Banner — Turn-Based Tactics

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/y08092369-ux/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/y08092369-ux/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics campaign in the browser: six heroes, four
hand-built maps, and an enemy host that hunts your healer. Built for the
make.fun **best turn-based tactics game** bounty — static files, no build
step, no network requests, synthesized sound, original art drawn in code.

![Ashen Banner battle](screenshots/1-battle.jpg)

## The campaign

1. **The Broken Ford** — raiders hold the far bank; take the bridge back.
2. **Pines of the Veil** — wraiths in the forest, where cover cuts both ways.
3. **The Ember Vents** — the ground burns; golems shrug off steel, not fire or poison.
4. **Bannerfall Keep** — the Ash Warlord and his guard ring the forts.

Win a map by defeating every foe; lose if all six heroes fall. XP, levels,
kills and wounds carry between missions, so how you win matters.

## How it plays

- **Initiative order** — every unit acts fastest-first, shown in the turn-order
  bar. On a hero's activation: move, then attack, use an ability, or wait.
- **Move & range overlays** — blue tiles are reachable moves (terrain costs
  apply), red tiles are weapon range, purple is ability range, orange is the
  blast cross. A gold dotted path previews the exact route.
- **Damage forecast** — hover any foe to see damage, hit %, crit %, flanking
  and high-ground bonuses, and whether it can counterattack, before committing.
- **Terrain that changes the plan** — forest (+2 DEF, +18 evade), hills
  (+1 DEF, +1 range for bows and magic), forts (+3 DEF, heals each round),
  rivers and crags that block, bridges to hold, ember vents that burn campers.
- **Flanking** — strike with an ally on the foe's opposite side for
  +2 damage, +8 hit, +10 crit.
- **Six classes, six abilities** — Knight (Shield Wall), Lancer (Banner
  Charge), Archer (Arrow Volley), Ember Mage (Ember Nova), Cleric (Dawn
  Mend), Rogue (Ashen Venom), each with cooldowns and a distinct silhouette.
- **An AI that thinks** — enemies score every reachable tile and strike:
  expected damage, kills, target value (healers and mages first), counterattack
  risk, terrain safety, area-ability clusters, drains and poison.
- **Feel** — move tweens, lunges, arrows and fireballs, particles, floating
  damage, screen shake, banners, a battle log that explains every miss, and a
  synthesized war-drum score with per-action sound effects. No audio files.

## Controls

| Input | Action |
|---|---|
| Mouse | Hover to preview, click to move / attack / target |
| Arrows / WASD | Move the cursor |
| Enter / Space | Confirm |
| 1 or Q | Ability targeting |
| E | Wait |
| U | Undo move |
| Esc | Cancel targeting |
| H | Help |
| M | Mute |
| R | Restart mission |

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server. `game/index.html` plays
offline in desktop Chrome; every script is a file under `game/`.

Hand-in check (writes `game/`, `screenshots/` and `dossier.json` to `out/`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game posed via `?shot=1` … `?shot=4`
(see `shots.json` and `game/src/shots.js`).

## Source layout

| File | Job |
|---|---|
| `game/src/config.js` | Terrain rules and every unit class |
| `game/src/maps.js` | The four campaign maps and placements |
| `game/src/state.js` | Battle/campaign state, initiative order |
| `game/src/pathfinding.js` | Dijkstra movement, ranges, damage forecast |
| `game/src/combat.js` | Strikes, abilities, poison, XP and level-ups |
| `game/src/enemy-ai.js` | Enemy tile/strike scoring and decisions |
| `game/src/render-board.js` | Terrain, overlays, unit figures |
| `game/src/render-ui.js` | Turn-order bar, unit card, forecast, overlays |
| `game/src/effects.js` | Particles, projectiles, floating text |
| `game/src/audio.js` | Synthesized sound effects and music |
| `game/src/input.js` | Mouse/keyboard translation |
| `game/src/shots.js` | Screenshot scene staging |
| `game/src/main.js` | Turn orchestration and the frame loop |
| `main.ts` | Hand-in program: copies the game, writes the dossier |
| `vendor/makefun-game.ts` | The kit's dossier library, unchanged |

## License

MIT — see [LICENSE](LICENSE).

---

Built with an AI agent on [make.fun](https://make.fun/?ref=91r4zkwd) — enter
the next bounty and build your own.
