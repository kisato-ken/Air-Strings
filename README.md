# Air strings

**Play it:** https://air-strings-0xg8.netlify.app

Play a string in mid air with your webcam. Pinch thumb and index finger on both hands to make a string between them. Pull your hands apart for lower notes, bring them closer for higher notes. Every new note plucks the string.

Let go and the string stays hanging in the air. Sweep an index finger through it to pluck it (faster is louder), and make more strings to build a harp.

- **Change a hanging string:** pinch both of its ends to pick it up again.
- **Throw one away:** pick it up, bring your hands together and let go. **Clear strings** removes them all.
- **Space** plucks the string you're holding, or the last one you left.

## Run it

The camera only works on `localhost` or `https`, so serve the folder instead of double-clicking the file:

```
cd air-strings
python -m http.server 8000
```

Then open http://localhost:8000 in Chrome and press **Start camera and sound**. It needs internet the first time, to load MediaPipe and the hand model.

## Put it online

Upload `index.html` to any static host with `https` (GitHub Pages, Netlify, Vercel, Cloudflare Pages). It is the only file the site needs.

## On a phone

Open the `https` link in Safari or Chrome, not inside another app. Prop the phone up so the camera sees both hands; sideways gives the most room. It fills the screen when you press Start and keeps the screen awake. Use the speaker or wired headphones, because Bluetooth adds a delay.

## How it works

- **Tracking:** MediaPipe HandLandmarker (Tasks Vision, JS) gives 21 points per hand, up to 2 hands.
- **Pinch:** thumb tip to index tip distance divided by hand size (wrist to middle knuckle). It is measured on screen and in 3D, and the wider one counts. Letting go needs a clearly wider gap than pinching, so it doesn't flicker.
- **String:** when both hands pinch, a line joins the two pinch points (smoothed).
- **Pitch:** string length maps to a scale step, with longer meaning lower. Pick the scale and root at the bottom.
- **Sound:** Karplus-Strong plucked string, made in plain JavaScript and played with Web Audio.

## Tuning

Open **Tune playing and sound** under the picture and use the sliders while you play. They are saved in your browser, and **Reset sliders** restores the defaults. The defaults live in `TUNING` at the top of the script, with a few less common knobs just below it.

**Tracking details** shows hand updates per second. If it is well under 25, add more light (webcams slow down in the dark) and close other heavy tabs.

## Ideas for next steps

- Vibrato from wiggling a hand.
- Strum with all the fingers, not just the index.
