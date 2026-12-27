# Sign Language to Text

Spell with the American Sign Language alphabet in front of your camera and watch the letters become text you can edit or have read aloud. Video never leaves your device.

![Sign Language to Text screenshot](docs/screenshot.png)

**Live demo:** https://mohd-aflah.github.io/sign-language-to-text/

## Features

- Reads 24 letters of the alphabet from a live camera
- Hold a sign for about a second to type it, so stray movements are ignored
- Works with either hand
- A drawn guide to every letter, taken from real hands
- A demo that spells HELLO without a camera
- Runs entirely in the browser, with nothing loaded from other sites

## Run it

It is a static site, so any web server works:

```bash
npx serve .
```

Then open the address it prints. Browsers allow the camera only on `localhost` or `https`.

### Results

Measured on 64 test photos of the 24 letters:

| Step | Result |
|---|---|
| Hand found in the photo | 56 of 64 |
| Letter read correctly when a hand was found | 46 of 56 (82.1%) |
| Both steps together | 46 of 64 (71.9%) |

The mistakes were mostly between similar shapes, such as V read as U and M read as S. Live video can do better or worse than these photos, and that has not been measured.

## Test it

```bash
npm test
```

The tests check the letter model against PyTorch, recompute the reported result in JavaScript, and check typing, left hands and unsteady signs.

## How it works

MediaPipe finds 21 points on your hand. `src/letters.js` turns them into bone directions and fingertip distances, which do not depend on where the hand is or how big it looks. A small neural network then picks the letter.

More detail is in [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md).

## Limits

- It reads the fingerspelling alphabet, not sign language as a whole. Real signing uses words, movement, face and grammar
- J and Z are left out because they need movement
- It learned from only 427 photos, probably of very few people, so it may work less well for some hands
- The test photos come from the same collection as the training photos, so results on new people could be lower
- A, E, M, N, S and T are all closed fists and are easily confused
- The download is about 22 MB the first time the camera starts

## Credits

- Hand photos: [sign language](https://universe.roboflow.com/object-detection/sign-language-sokdr) on Roboflow Universe, CC BY 4.0, part of Roboflow 100. The photos are not included. `training/hands.json` holds the hand points measured from them
- Hand detection: [MediaPipe](https://ai.google.dev/edge/mediapipe) by Google, Apache Licence 2.0 (`vendor/mediapipe/LICENSE`)

## Support

Questions or bugs: [support@aflah.xyz](mailto:support@aflah.xyz)

## Licence and copyright

Copyright © 2026 Mohammed Aflah ([aflah.xyz](https://aflah.xyz)). Released under the [MIT Licence](LICENSE). Third-party parts keep their own licences.
