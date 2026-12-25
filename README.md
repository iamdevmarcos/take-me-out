# Take Me Out

An unofficial, local 3D concert player for **Take Me Out** by Franz Ferdinand. It opens on the Band stage, paused at the beginning. Press **Play** or **Space** to start. The standalone player needs no network connection.

This show contains flashing lights. The player respects the system reduced-motion preference automatically.

## Rights

All rights in the song, lyrics, and recording of **Take Me Out** belong to their owners. This project claims none of those rights.

| Work | Credit | Rights holders |
| --- | --- | --- |
| Song and lyrics | **Take Me Out** | Written by Alex Kapranos, Nick McCarthy, Bob Hardy, and Paul Thomson. Published by Universal Music Publishing. ISWC `T-011.185.219-7`. |
| Performance | Franz Ferdinand | The band and its performers. |
| Master recording | Domino Recording Co. Ltd. | Phonographic copyright ℗ 2004 Domino Recording Co. Ltd. Copyright © 2004 Domino Recording Co. Ltd. |

The 3D stage, camera direction, mixer, and interface are an independent visualization. They are not affiliated with, endorsed by, or sponsored by Franz Ferdinand, Domino Recording Company, or Universal Music Publishing.

The English captions reproduce the song lyrics for timed display. Those lyrics remain the property of the writers and publishers named above.

The source recording stays unchanged. Live ambience uses a separately generated crowd recording plus a stereo room response. That ambience is not part of the original master.

Keep the recording, captions, production build, and standalone HTML on your own device. This repository does not grant any license to copy, publish, or redistribute the song, the lyrics, or the master.

## Watch the show

- Select **Band** or **Pyramid** to switch stages while the music continues.
- **Director** follows the song with timed shots. Choose a fixed angle to frame the scene yourself. The browser's reduced-motion preference selects Floor on first load.
- Drag to orbit and pinch or scroll to zoom. Double-click or double-tap to reset.
- Click the waveform to seek. Click the elapsed time for a precise jump or to copy a local link. Try 0:55 for the crowd cue, 1:03 for the ensemble jump, and 3:45 for the finale.
- English captions are on by default for both stages. Use **CC** or **C** to toggle them. **Settings → Download SRT** saves the included English file. The cues were timed by ear against the supplied recording.
- Under **Settings**, adjust the delay in 0.1-second steps or load an LRC, SRT or VTT file. You can also drop a caption file onto the stage. Choose **Use English** to restore the included subtitles. The player remembers these preferences when browser storage is available.

## Mixer

- **Channels** controls the original recording and **Live ambience**. Set ambience to zero to remove the crowd and room reflections. Speaker icons toggle mute. **Add stems** layers up to eight local audio files, starting at the beginning of the track. The files stay in this session.
- **Equalizer** adjusts bass, midrange and treble by up to 12 dB. **Reset** returns all three to 0 dB. The spectrum shows the signal after equalization, before ambience and output volume.
- **Synthesizer** has triangle, sine and sawtooth waves. Click or touch the keys, or use **A S D F G H J K** for the white keys and **W E T Y U** for the black keys. You can hold several at once.

## Shortcuts

| Key          | Action                                     |
| ------------ | ------------------------------------------ |
| Space        | Play or pause                              |
| Left / right | Seek five seconds                          |
| P            | Switch stage                               |
| 0            | Director                                   |
| 1–5          | Floor, Front row, Balcony, On stage, Arena |
| D            | Open the mixer                             |
| C            | Toggle captions                            |
| M / R / F    | Mute, repeat or full screen                |
| Escape       | Close a panel                              |

## Run locally

Open the supplied `Take-Me-Out.html` directly in a WebGL 2 browser. To work on the source, install a current Node.js release and run these commands from the project directory.

```sh
npm ci
npm run dev
```

Open [the local player](http://127.0.0.1:5188/). The local server binds to the loopback interface. The source uses the supplied recording in `local/musica.mp3`, the separately generated audience effect in `local/audience.mp3`, and the bundled English subtitles in `local/Take-Me-Out.en.srt`. The local files and the build output stay out of version control.

```sh
npm test
npm run build
npm run offline
npm run preview
```

The production build recreates `dist/`. Run the offline command afterwards to create `dist/Take-Me-Out.html`. The build, standalone HTML, and private source archive include the local recording. Keep them on your device.

## Performance

The stage uses fictional, stylized performers. The movement cues, airborne poses, and shot list are in `performance.js`. `musicians.js` controls the joint rig. Mouth motion uses an approximate envelope from the stereo recording and hand-timed vocal sections. `guide.js` contains beat and lighting markers for the supplied version, which runs about four minutes. `venue.js` mixes the generated crowd recording with a stereo room response.

## Software

The player uses [Three.js](https://threejs.org/) under the MIT License, copyright © 2010-2026 three.js authors. Local development uses [Vite](https://vitejs.dev/).
