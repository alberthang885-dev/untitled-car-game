# Untitled Car Game

A 3D arcade driving game in one file. Drive around a city, pull off stunts for cash, crash into things, and survive police, the army and stranger things as your wanted level climbs. There are four maps: sunny **Lakeside**, **Zone: Purple** (a neon city of super towers with an upside-down city overhead), and two story maps you unlock by playing: **M.O.O.N.** and the **Domain of Nubthong**.

No install, no account and no internet needed to play.

---

## ▶ Play it: https://untitled-car-game.pages.dev

The game now lives on that website: no download, always the newest version. **All new versions are released there only.** Coming from the downloaded copy? Click **PLAY ON THE WEBSITE** on its main menu to bring your progress.

## Old downloaded copy (no longer updated)

1. Go to the **[Releases page](https://github.com/alberthang885-dev/untitled-car-game/releases/latest)**.
2. Under **Assets**, click **`Untitled-Car-Game.html`** to download it.
   (Ignore the two "Source code" files. Those are for developers.)
3. Double-click the downloaded file. It opens in your web browser and the game starts.

That's it. Your progress is saved in that browser on that computer.

**Works best in:** Chrome or Edge on a Windows or Mac computer. Firefox works too. It needs a keyboard or a gamepad, so it isn't made for phones.

---

## 🔄 Updating

- **Easiest:** when a new version is out, the main menu shows an **UPDATE** button. Click it. In Chrome or Edge it replaces your game file in place; in other browsers it downloads the new file for you.
- **By hand:** download `Untitled-Car-Game.html` again from the [Releases page](https://github.com/alberthang885-dev/untitled-car-game/releases/latest), put it where the old one was (replace it), and open it in the same browser. Your progress stays.

The release notes on the Releases page list what changed.

---

## 🎮 Controls

| Action | Keyboard | Gamepad |
|---|---|---|
| Accelerate | **W** or ↑ | RT |
| Brake / reverse | **S** or ↓ | LT |
| Steer | **A** / **D** | Left stick |
| Drift (handbrake) | **Space** | X or RB |
| Nitro | **Shift** | B or LB |
| Jump / flip back over / get unstuck | **Q** | A |
| Balloons (if fitted) / Swanmobile wings | **E** | D-pad up |
| Change camera | **C** | Y |
| Look back | **B** | |
| Horn | **H** | |
| Pause | **Esc** | Start |

In the air: hold **Space** and use **W/S** to tip forwards or back, **A/D** to spin.

The full list is also in the game under **Controls**, and the **tutorial** in the main menu walks you through it.

---

## 💡 Good to know

- **Earn cash** with drifts, jumps, near misses and tricks. Spend it in the **Garage** on cars, upgrades, paint and **cases**.
- **Wanted level:** causing trouble brings police, then helicopters, the army, tanks and worse. Get out of sight to lose them.
- **Zone: Purple** (hard map): flip gravity onto the upside-down city by riding a purple **gravity lift** or flying through the ring at the end of a **skyway**. Hit any building at speed to drive up its walls.
- **M.O.O.N.** (story map): get wrecked on Lakeside at wanted 10+ to be abducted to the moon. Low gravity, craters, alien hover cars.
- **Domain of Nubthong** (story map): reach wanted 15 anywhere, then buy the $100,000 plane ticket in Map Select.
- **Cases:** Mythic cars (the rarest) only drop from Exotic and Mythic cases.
- **Promo codes:** Settings → **Promo code**.
- **Start over:** Settings → **Reset progress** (click twice). This wipes your cash, cars and achievements but keeps your settings.

## 🛠 Problems?

| Problem | Fix |
|---|---|
| The file opens as text or code | Right-click it → **Open with** → Chrome or Edge. |
| Black or blank screen | Update your browser and turn on hardware acceleration (Chrome: Settings → System). |
| Runs slowly | Settings → lower **Graphics quality**, or choose **Lite** style or a lower resolution. |
| No sound | Click anywhere in the game once; browsers block sound until you do. |

---

## For developers

- Source: `src/*.js`, joined in filename order into `template.html`. three.js r169 is in `vendor/`.
- Build: `node build.js`. This writes `dist/Untitled Car Game.html` (and a copy next to the repo folder) plus `dist/version.json`, which the in-game updater checks.
- Music: the first `.mp3` or `.ogg` in `music/` is embedded by the build.
- Website: `deploy-cloudflare.ps1` publishes the game to Cloudflare Pages (run `npx wrangler login` once first).
- Every push to `main` rebuilds the game and republishes the **latest** release automatically, using `RELEASE_NOTES.md` for the title and notes.
