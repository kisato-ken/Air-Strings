import { Synth } from "./audio.js";
import { HAND_MODEL, MEDIAPIPE_BUNDLE, MEDIAPIPE_WASM, defaultSettings, forgetSettings, loadSettings, saveSettings } from "./config.js";
import { HandTracker } from "./hands.js";
import { stepToMidi } from "./music.js";
import { Renderer } from "./renderer.js";
import { StringSet } from "./strings.js";
import { $, Panel, buildSliders, explain } from "./ui.js";

const PHONE = matchMedia("(pointer: coarse)").matches;
document.documentElement.classList.toggle("phone", PHONE);

const video = $("video"), canvas = $("canvas"), stage = $("stage");
const settings = loadSettings();
const panel = new Panel($("panel"));
const synth = new Synth(settings);
const renderer = new Renderer(canvas);
const tracker = new HandTracker(settings, panel.log);
const strings = new StringSet(settings, {
  noteForStep: step => stepToMidi(step, $("scale").value, Number($("root").value)),
  onPluck: (note, strength) => synth.play(note, strength),
  onEvent: panel.log,
});

let detector, playing = false;
let lastVideoTime = -1, lastDetection = performance.now(), fps = 0, detectMs = 0;

// ---- playing ----
function frame() {
  const now = performance.now();
  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    detect(now);
  }
  renderer.draw({ video, tracker, strings, showHands: $("showHands").checked, now });
  panel.draw({ visible: $("showPanel").checked, fps, detectMs, hands: tracker.hands, stringCount: strings.count, now });
  requestAnimationFrame(frame);
}

function detect(now) {
  fps = fps * 0.9 + 100 / Math.max(1, now - lastDetection);   // smoothed hand updates per second
  lastDetection = now;
  const started = performance.now();
  const { landmarks, worldLandmarks = [] } = detector.detectForVideo(video, now);
  detectMs = performance.now() - started;
  tracker.update(landmarks, worldLandmarks, canvas, now);
  strings.update(tracker.hands, canvas.width, now);
}

// ---- starting up ----
async function start() {
  $("go").disabled = true;
  $("msg").textContent = "Allow the camera when your browser asks…";
  if (PHONE) setFullScreen(true);   // must happen right on the tap
  try {
    const loading = detector ?? loadDetector();   // load while the player answers the camera question
    Promise.resolve(loading).catch(() => {});     // reported below
    await synth.start();
    await startCamera();
    $("msg").textContent = "Loading the hand model. The first time takes a moment…";
    detector = await loading;
    $("start").remove();
    playing = true;
    fitCamera();
    keepAwake();
    panel.log("ready, show both hands");
    requestAnimationFrame(frame);
  } catch (error) {
    console.error(error);
    video.srcObject?.getTracks().forEach(track => track.stop());
    video.srcObject = null;
    setFullScreen(false);
    $("go").disabled = false;
    $("msg").textContent = explain(error);
  }
}

async function startCamera() {
  const size = PHONE ? { width: 960, height: 540 } : { width: 1280, height: 720 };
  video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { ...size, frameRate: 30, facingMode: "user" }, audio: false });
  await video.play();
}

async function loadDetector() {
  const { FilesetResolver, HandLandmarker } = await import(MEDIAPIPE_BUNDLE);
  const files = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM);
  const create = delegate => HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: HAND_MODEL, delegate },
    runningMode: "VIDEO",
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  try {
    return await create("GPU");
  } catch (error) {
    console.warn("No graphics support, using the slower CPU mode", error);
    return create("CPU");
  }
}

// ---- fitting the screen ----
// Match the canvas to the camera. Phones swap width and height when turned, so carry the strings over.
function fitCamera() {
  const size = { width: video.videoWidth, height: video.videoHeight };
  if (!playing || !size.width || !size.height) return;
  if (size.width !== canvas.width || size.height !== canvas.height) {
    strings.rescale({ width: canvas.width, height: canvas.height }, size);
    tracker.forget();
    Object.assign(canvas, size);
  }
  stage.style.setProperty("--shape", `${size.width}/${size.height}`);
  fitDrawing();
}

function fitDrawing() {
  if (!playing) return;
  const propped = PHONE && stage.classList.contains("full");   // a propped-up phone is read from further back
  renderer.fit(stage.getBoundingClientRect(), propped ? 1.3 : 1);
}

function setFullScreen(on) {
  stage.classList.toggle("full", on);
  $("full").textContent = on ? "Exit full screen" : "Full screen";
  if (!on) {
    if (document.fullscreenElement) document.exitFullscreen();
  } else {
    // iPhones may refuse real full screen; the picture then simply fills the page.
    stage.requestFullscreen?.()
      .then(() => { if (!stage.classList.contains("full")) document.exitFullscreen(); })
      .catch(() => {});
  }
  fitDrawing();
}

// Nobody touches the screen while playing, so it would go to sleep.
const keepAwake = () => navigator.wakeLock?.request("screen").catch(() => {});

// ---- before the camera is on: a small harp sways behind the start button ----
const demo = [48, 52, 55, 60, 64, 67, 72, 76].map((note, i) => ({
  a: { x: 740 + i * 62, y: 90 + i * i * 4.5 }, b: { x: 760 + i * 56, y: 640 - i * 30 }, note, pluckedAt: 0, strength: 0,
}));
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let nextDemoPluck = 0;

function drawDemo() {
  if (playing) return;
  const now = performance.now();
  if (!still && now > nextDemoPluck) {
    Object.assign(demo[Math.floor(Math.random() * demo.length)], { pluckedAt: now, strength: 0.9 });
    nextDemoPluck = now + 900;
  }
  renderer.drawDemo(demo, now);
  if (!still) requestAnimationFrame(drawDemo);
}

// ---- controls ----
const drawSliders = () => buildSliders(settings, key => {
  if (key === "ring" || key === "bright") synth.forgetNotes();
  saveSettings(settings);
});

// Buttons give up focus after a click, so Space plucks a string instead of pressing them again.
const onClick = (id, action) => $(id).addEventListener("click", event => { action(); event.target.blur(); });
onClick("go", start);
onClick("clear", () => strings.clear());
onClick("clearFull", () => strings.clear());
onClick("full", () => setFullScreen(!stage.classList.contains("full")));
onClick("reset", () => {
  Object.assign(settings, defaultSettings());
  forgetSettings();
  synth.forgetNotes();
  drawSliders();
});

addEventListener("keydown", event => {
  if (event.code === "Escape" && stage.classList.contains("full")) setFullScreen(false);
  if (event.code === "Space" && strings.latest) {
    event.preventDefault();
    strings.pluck(strings.latest, 1, performance.now());
  }
});
addEventListener("resize", fitDrawing);
addEventListener("pointerdown", () => synth.resume());   // after a call, iPhones wait for a tap
video.addEventListener("resize", fitCamera);
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) setFullScreen(false); });
document.addEventListener("visibilitychange", () => {    // coming back from another app
  if (document.hidden || !playing) return;
  keepAwake();
  synth.resume();
  video.play().catch(() => {});
});

drawSliders();
drawDemo();
