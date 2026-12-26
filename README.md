<img src="assets/icon.svg" width="64" height="64" alt="">

# Vital Error

A darkly comic surgery game for VR headsets and browsers. You're the surgeon. That's the emergency.

**[Play it](https://nearbycoder.github.io/surgeon-vr/play.html)** · **[Website and trailer](https://nearbycoder.github.io/surgeon-vr/)** · For adults, 18+

![Ambassador Ool eyes a scalpel in a teal glove, with a ringed planet in the window behind](web/media/cover.jpg)

- 40 fictional patients in six operating rooms, 12 modes and 15 instruments that each feel different.
- Made for two hands. A scrub nurse passes you the tools, and an orientation of 18 short lessons shows you how
  to use them. Controllers and bare hands both work.
- Seated or standing. The table comes to your height and reach, and you can get up and walk around it.
- Patients with faces, voices and opinions. Arteries to plug, hearts to restart, ghosts to slap.
- Also plays on a desktop or a phone. The gore can be turned down or off.

Built for Quest 3, Quest 3S and Android XR, and tested in emulated headsets. It has not been tried on a physical
one yet. Nothing in it is medical advice.

## Run it

You need Node 22 or later, clang and lld. The install script puts the pinned Blood compiler in `~/.blood`.

```sh
.github/install-blood.sh
npm ci
npm run build
npm start      # http://localhost:4173
npm test
```

The game is written in [Blood](https://github.com/nearbycoder/blood-xr) with Blood XR, in `surgery/`. The page
around it is in `web/`. `node tools/film.mjs trailer` records the trailer again from the game itself.

After a build, `node tools/film.mjs gallery` uses Playwright Chromium to capture the non-graphic
[cover](web/media/cover.jpg), [nurse handoff](web/media/shot-handoff.webp),
[NORA-7](web/media/shot-automaton.webp) and [emergency bay](web/media/shot-emergency-bay.webp).
Run `npm run build` again to include the refreshed stills in the site.

## Credits

The nurse and patients speak with a [Piper](https://github.com/rhasspy/piper) voice trained on the public-domain LJ
Speech recordings. Letters are Barlow Condensed, Anton, Space Grotesk, IBM Plex Mono and B612, all under the SIL
Open Font License. The code is under the [MIT license](LICENSE).

Created in [T3 Code](https://t3.codes).
