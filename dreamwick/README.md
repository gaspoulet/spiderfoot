# Dreamwick

A first-person exploration game in the look of early 3D consoles. You are Nyx, a night watchman, and the only one awake.

**Playable now:** the village square, the Forest of Eyes (lantern puzzle, three kinds of nightmare, the Sleepless Eye), the full cleansing sequence, the Mage, and the Moonstep power. The Twisted Manor, the Black Sea Shore and the Blade are on the map or the title screen, but closed.

## Run it

No build step. Serve this folder over HTTP:

```bash
python3 -m http.server 8000
```

To put it online, upload `index.html`, `css/`, `js/` and `vendor/` to any static host. For the desktop and Steam build, see [desktop/STEAM.md](desktop/STEAM.md).

| | Keyboard and mouse | Controller | Touch |
|---|---|---|---|
| Move, look | WASD, mouse | Sticks | Left thumb, right thumb |
| Bolt / Lance | Click / hold, release | RT / hold, release | Bolt / hold, release |
| Wave | Q or right click | LT, LB or Y | Wave |
| Moonstep (earned) | Shift | B | Dash |
| Jump, use, pause | Space, E, Esc | A, X, Start | Buttons |

## Add to it

| To add | Do this |
|---|---|
| A district | Extend `District` (`js/districts/district.js` lists the hooks), then replace its `sealed(...)` entry in `js/districts/index.js`. Call `this.cleanse(position)` when it is beaten: the wisps, chimney, bedroom, waking, saving and power are handled. |
| A villager | Add them to `js/data/villagers.js` and give them a house in `js/world/village.js`. |
| The Blade | Write a `Kit` (`js/classes/kit.js`; `mage.js` is the example) and set it in `js/classes/index.js`. |
| A power | Add it to `js/powers/index.js` and name it in a district's `power` field. |
| A creature | Extend `Enemy` in `js/entities/enemies.js` and add it to `BESTIARY`. |

All textures, models and sounds are generated in code. Third-party parts: [three.js](vendor/three.LICENSE) (MIT, r188) and the [IM Fell English](vendor/fonts/IM-Fell-English.LICENSE) typeface (OFL).
