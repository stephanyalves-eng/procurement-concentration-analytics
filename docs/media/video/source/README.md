# Portfolio video: sources and rendering

| File | Role |
|---|---|
| `build_video.py` | Computes and checks the figures, times the subtitles from the narration words, encodes with ffmpeg. The spoken text and highlighted phrases are in `SCENES`. |
| `scene.html` | Draws every scene, the camera zooms and the captions. |
| `render.mjs` | Captures `scene.html` frame by frame in headless Chrome. |
| `capture_app.mjs` | Captures real states of the built dashboard into `shots/`. |
| `narration/` | The narration take (`narration.mp3`), its word timestamps and voice settings. |

Requirements: Node 20+, Google Chrome (or set `CHROME_PATH`), Python 3.11+ with `imageio-ffmpeg`, and
the IBM Plex Sans, IBM Plex Mono and Newsreader fonts installed.

From the repository root:

```powershell
npm install
npm run build
npm install --prefix docs/media/video/source
node docs/media/video/source/capture_app.mjs
python docs/media/video/source/build_video.py
```

Review single frames with `python docs/media/video/source/build_video.py --stills 5,30,60`.

To change the narration, edit `SCENES`, record a new take, replace `narration/narration.mp3` and
`narration/words.json` (word start and end times), and render again.
