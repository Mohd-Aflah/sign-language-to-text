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

The model was tested on three volunteers whose hands it had never seen, with 2,400 photos of each. The settings were chosen before these photos were used. A photo where no hand was found counts as wrong.

| Letters read correctly | First version | This version |
|---|---|---|
| Volunteer 8 | 84.7% | 92.0% |
| Volunteer 9 | 92.0% | 100.0% |
| Volunteer 10 | 95.7% | 98.7% |
| Test photos of the first collection (64) | 71.9% | 76.6% |

The 100 photos of one letter by one person look much alike, so they are closer to one example than to 100. Counted that way there are 72 pairs of a person and a letter. This version reads at least 90% of the photos correctly in 68 of them, and the first version did so in 62.

What it still gets wrong: all 100 photos of volunteer 8's M are read as N, and 69 of their 100 C photos as O. Live video has not been measured.

## Test it

```bash
npm test
```

The tests check the letter model against PyTorch, recompute this version's results in JavaScript, and check typing, left hands and unsteady signs.

## How it works

MediaPipe finds 21 points on your hand. `src/letters.js` turns them into bone directions and fingertip distances, which do not depend on where the hand is or how big it looks. A small neural network then picks the letter. It learned from 16,800 photos of seven volunteers and 427 photos of the first collection.

More detail is in [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md).

## Limits

- It reads the fingerspelling alphabet, not sign language as a whole. Real signing uses words, movement, face and grammar
- J and Z are left out because they need movement
- Three people are a small test. The ten volunteers all come from Dhaka, Bangladesh, and results for other people can be lower
- The scores come from photos of hands held still for the camera, not from live video
- A, E, M, N, S and T are all closed fists and are easily confused
- The download is about 22 MB the first time the camera starts

## Credits

- Hand photos: [sign language](https://universe.roboflow.com/object-detection/sign-language-sokdr) on Roboflow Universe, CC BY 4.0, part of Roboflow 100. `training/hands.json` holds the hand points measured from them
- Photos of ten volunteers: [ASL-HG](https://doi.org/10.17632/j4y5w2c8w9.1) on Mendeley Data, CC BY 4.0, described in [this paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC12877850/). `training/photos.npz` holds the hand points measured from the 24,000 letter photos without J and Z. None of the photos are included here
- Hand detection: [MediaPipe](https://ai.google.dev/edge/mediapipe) by Google, Apache Licence 2.0 (`vendor/mediapipe/LICENSE`)

## Support

Questions or bugs: [support@aflah.xyz](mailto:support@aflah.xyz)

## Licence and copyright

Copyright © 2026 Mohammed Aflah ([aflah.xyz](https://aflah.xyz)). Released under the [MIT Licence](LICENSE). Third-party parts keep their own licences.
