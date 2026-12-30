// Finds the 21 points of a hand with MediaPipe, on this device. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
let model = null;
/** mode is VIDEO or IMAGE. The first call loads about 22 MB from this site. */
export async function detector(mode) {
  model ??= (async () => {
    const m = await import('../vendor/mediapipe/vision_bundle.mjs'),
      base = new URL('../vendor/mediapipe/', import.meta.url).href,
      files = { wasmLoaderPath: base + 'vision_wasm_internal.js', wasmBinaryPath: base + 'vision_wasm_internal.wasm' };
    // The graphics card is a little faster per frame, but its first frame can freeze the page for 20 seconds.
    return m.HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: base + 'hand_landmarker.task', delegate: 'CPU' },
      runningMode: mode,
      numHands: 1,
    });
  })();
  try {
    const ready = await model;
    await ready.setOptions({ runningMode: mode });
    return ready;
  } catch (e) {
    model = null; // the next try loads it again
    throw e;
  }
}
/** The first hand of a result: points in metres, points in the picture, and whether it is a left hand. */
export function firstHand(result) {
  if (!result.worldLandmarks[0]) return null;
  return {
    world: result.worldLandmarks[0].map((q) => [q.x, q.y, q.z]),
    flat: result.landmarks[0].map((q) => [q.x, q.y]),
    left: result.handedness[0]?.[0].categoryName === 'Left',
  };
}
