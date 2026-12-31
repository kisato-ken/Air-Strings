<div align="center">

# Air strings

**Pinch strings out of the air with your webcam, then pluck them with a finger.**

[![Tests](https://github.com/kisato-ken/Air-Strings/actions/workflows/test.yml/badge.svg)](https://github.com/kisato-ken/Air-Strings/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-5266eb)](LICENSE)
[![No build step](https://img.shields.io/badge/build-none-5266eb)](#run-it-on-your-computer)

### [Play it in your browser](https://air-strings-0xg8.netlify.app)

![The start screen: a small harp of glowing strings beside the title "Pinch a string out of the air"](assets/start-screen.jpg)

</div>

Air strings is a musical instrument with nothing to hold. Your webcam follows both hands, a pinch makes a string, and the distance between your hands sets the note. It runs entirely in the browser, on computers and phones.

- **Real string sound:** every pluck is synthesised live, with no audio samples.
- **Build a harp:** let go of a string and it stays in the air, up to ten at a time.
- **Private:** hand tracking runs on your device, and your video is never uploaded.
- **Light:** plain HTML, CSS and JavaScript, with no framework and no build step.

## How to play

![Three strings hanging in the air, labelled E3, A3 and E4, with a tracked hand plucking them](assets/playing.jpg)

*Simulated hand on a plain background. In the app, you see your own camera picture.*

| To do this | Do this |
|---|---|
| Make a string | Pinch thumb and index finger on both hands |
| Change the note | Pull apart for lower notes, move together for higher ones |
| Hang it in the air | Let go |
| Pluck it | Sweep an index finger through it. Faster is louder |
| Pick it up again | Pinch both of its ends |
| Throw it away | Pick it up, bring your hands together and let go |
| Pluck without hands | Press <kbd>Space</kbd> |

Choose the scale and root note under the picture. **Tune playing and sound** has sliders for pinch and pluck sensitivity, steadiness, note spacing, volume, ring time and brightness. They are saved in your browser.

### On a phone

Open the link in Safari or Chrome, not inside another app, and prop the phone up so the camera sees both hands. Sideways gives you the most room. Use the speaker or wired headphones, because Bluetooth adds a delay.

### If tracking struggles

Turn on **Tracking details** to see hand updates per second. Around 20 or more plays well. If it is lower, add light, since webcams slow down in the dark, and close other heavy tabs.

## Run it on your computer

Browsers only allow the camera on `https` or `localhost`, so serve the folder instead of opening the file:

```sh
git clone https://github.com/kisato-ken/Air-Strings.git
cd Air-Strings
python -m http.server 8000
```

Then open <http://localhost:8000>. You need to be online, because the hand model loads from the web.

The tests need [Node.js](https://nodejs.org) 20 or newer and nothing else:

```sh
npm test
```

## How it works

```mermaid
flowchart LR
  Camera --> MediaPipe["MediaPipe<br/>21 points per hand"]
  MediaPipe --> Hands["hands.js<br/>steady hands, clean pinches"]
  Hands --> Strings["strings.js<br/>rules of the instrument"]
  Strings --> Audio["audio.js<br/>plucked sound"]
  Strings --> Renderer["renderer.js<br/>glowing strings"]
```

- **Pinches** compare the thumb-index gap with the size of the hand, on screen and in 3D. Letting go takes a clearly wider gap than pinching, so a string doesn't flicker.
- **Steadiness** comes from a filter that smooths hard when a hand is still and barely at all when it moves fast. That hides shaking without adding lag.
- **Plucks** count when a fingertip passes from one side of a string to the other, so fast sweeps between two camera pictures still register.
- **Sound** uses Karplus-Strong synthesis: a burst of noise circulates in a short loop and mellows on every pass. Playback speed corrects the last fraction of pitch, and the tests check the tuning.

### Project structure

```text
index.html          The page
css/styles.css      Look and layout
js/
  main.js           Start-up, camera, full screen and controls
  config.js         Sliders, scales and every tunable number
  hands.js          Follows hands and detects pinches
  strings.js        Making, stretching, hanging and plucking strings
  music.js          Notes, scales and string length to pitch
  audio.js          Plucked-string synthesis
  renderer.js       Drawing on the camera picture
  ui.js             Sliders, tracking readout and error messages
  geometry.js       Distance and smoothing
test/               Tests for the playing rules and the sound
```

`hands.js`, `strings.js`, `music.js` and `geometry.js` never touch the page, which is what makes the playing rules testable.

## Put your own copy online

Any static host with `https` works. On Netlify, import the repository and leave the build command empty; `netlify.toml` covers the rest.

## Ideas for later

- Strum with all the fingers, not just the index
- Vibrato from wiggling a hand
- Save a harp and bring it back

## Credits

Hand tracking by [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker). Typeface: [Inter](https://rsms.me/inter/).

## License

[MIT](LICENSE)
