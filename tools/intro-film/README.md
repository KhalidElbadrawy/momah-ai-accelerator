# Introduction film

The landing-page film is drawn by `film.html`, one frame at a time.

1. Run the app locally on port 3900 with the demonstration data.
2. `node shots2.cjs .` and `node shots-capability.cjs .` capture the stills into `shots/`. The office sequence in `office/` is cut from a screen recording of the authoring page at 15 frames a second (`f001.jpg` to `f195.jpg`, 1150 pixels wide).
3. `mkdir frames && node render.cjs` writes every frame; encode them with ffmpeg at 30 frames a second.
4. Copy the result to `src/assets/media/intro.mp4` and a poster frame to `intro-poster.webp`.

Every figure in the film comes from the demonstration design. Check them again before re-rendering.

The music was generated with ElevenLabs Music from a text prompt (about 120 beats a minute, G minor, quiet for 16 seconds, then the full beat). The generated track ends near 41 seconds; for this film, seconds 24 to 36 are repeated once with ffmpeg so the last hit lands near 51. The film is cut to it through the `OUT` and `FILM` anchor times near the end of `film.html`: if the music changes, measure where its beat enters and where it ends, and move those anchors. It is mixed in with ffmpeg at about -16 LUFS.

`film.html?cut=teaser` (run `CUT=teaser node render.cjs`) is a cut for sharing on its own: it does not fold back to the opening, and holds on the sign-off with a line pointing to the guided demo.
