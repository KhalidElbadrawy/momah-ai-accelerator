# Introduction film

The landing-page film is drawn by `film.html`, one frame at a time.

1. Run the app locally on port 3900 with the demonstration data.
2. `node shots2.cjs .` captures the stills into `shots/`. The office sequence in `office/` is cut from a screen recording of the authoring page at 15 frames a second (`f001.jpg` to `f195.jpg`, 1150 pixels wide).
3. `mkdir frames && node render.cjs` writes every frame; encode them with ffmpeg at 30 frames a second.
4. Copy the result to `src/assets/media/intro.mp4` and a poster frame to `intro-poster.webp`.

Every figure in the film comes from the demonstration design. Check them again before re-rendering.

The music was generated with ElevenLabs video-to-music from the silent film, so it has to be generated again if the timing changes. It is mixed in with ffmpeg at about -16 LUFS.
