# Sign Language to Text

Spell with the American Sign Language alphabet in front of your camera, or open a photo of a hand, and get text. It reads the fingerspelling alphabet, not sign language as a whole. Video and photos never leave your device.

![Spelling with a recorded hand: the letter, its score and the next two candidates](docs/pictures/spell.png)

**Live:** https://signs.aflah.xyz/ · **Documentation:** https://signs.aflah.xyz/documentation/ · **Paper:** [docs/PAPER.md](docs/PAPER.md)

| The 24 letters as drawings of real hands | One letter that can be turned, and what it is mixed up with | Practice with an example | The grid of answers for one test volunteer |
|---|---|---|---|
| ![The 24 letters as drawings of real hands](docs/pictures/learn-dark.png) | ![One letter that can be turned, and what it is mixed up with](docs/pictures/letter.png) | ![Practice with an example](docs/pictures/practice.png) | ![The grid of answers for one test volunteer](docs/pictures/accuracy.png) |

## Features

- Reads 24 letters of the alphabet from a live camera, with the score and the next two candidates
- Hold a sign for about a second to type it, so stray movements are ignored. Hold time and lowest score can be changed
- Text that you can edit, copy, save as a file or have read aloud
- Reads one photo of a hand and shows the five highest scores
- Every letter as a drawing of a real hand that you can turn, with the letters it is mixed up with
- Practice that asks for letters or short words, and asks weak letters more often
- All measured results as tables and a grid of mistakes, with a recorded hand for every kind of answer
- Works with either hand, in a light and a dark theme, and with a demo for computers without a camera
- Runs entirely in the browser, with nothing loaded from other sites, no account and no server

## Results

The model was tested on three volunteers whose hands it had never seen, with 2,400 photos of each. The settings were chosen before these photos were used. A photo where no hand was found counts as wrong.

| Letters read correctly | First version | This version |
|---|---|---|
| Volunteer 8 | 84.7% | 92.0% |
| Volunteer 9 | 92.0% | 100.0% |
| Volunteer 10 | 95.7% | 98.7% |
| Test photos of the first collection (64) | 71.9% | 76.6% |

The 100 photos of one letter by one person look much alike, so they are closer to one example than to 100. Counted that way there are 72 pairs of a person and a letter. This version reads at least 90% of the photos correctly in 68 of them, and the first version did so in 62.

What it still gets wrong: all 100 photos of volunteer 8's M are read as N, and 69 of their 100 C photos as O. Live video has not been measured.

The method and all tables are in the [research paper](docs/PAPER.md).

## Run it

It is a static site, so any web server works:

```bash
npx serve .
```

Then open the address it prints. Browsers allow the camera only on `localhost` or `https`.

## Test it

```bash
npm install
npm test
```

The tests check the letter model against PyTorch, work out every published number again in JavaScript, and check typing, practice, left hands, unsteady signs and the messages for camera problems. `npm run measure` writes the result files again.

## How it works

![Architecture of Sign Language to Text](docs/architecture.svg)

MediaPipe finds 21 points on your hand. `src/letters.js` turns them into bone directions and fingertip distances, which do not depend on where the hand is or how big it looks. A small neural network then picks the letter. It learned from 16,800 photos of seven volunteers and 427 photos of the first collection.

## Limits

- It reads the fingerspelling alphabet, not sign language as a whole. Real signing uses words, movement, face and grammar
- J and Z are left out because they need movement
- Three people are a small test. The ten volunteers all come from Dhaka, Bangladesh, and results for other people can be lower
- The scores come from photos of hands held still for the camera, not from live video
- A, E, M, N, S and T are all closed fists and are easily confused
- The download is about 22 MB the first time the camera starts or a photo is opened

## Documentation

| Page | What it answers |
|---|---|
| [Overview](https://signs.aflah.xyz/documentation/overview/) | What it does, how well, and how it works. |
| [Using it](https://signs.aflah.xyz/documentation/guide/) | Spelling, reading a photo, learning and practising. |
| [How a hand becomes a letter](https://signs.aflah.xyz/documentation/method/) | The steps from a picture to text, and how the model was chosen. |
| [Research paper](https://signs.aflah.xyz/documentation/paper/) | Reading the alphabet from 21 hand points, tested on people the model had never seen. |
| [Run it and train it](https://signs.aflah.xyz/documentation/code/) | Start it on your computer, test it, find the code and train the model again. |
| [Limits and credits](https://signs.aflah.xyz/documentation/limits/) | What it cannot do, and whose work it uses. |

The pages are built from this file and [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md) by `node site/build.mjs`, and the tests fail when they are out of date.

## Credits

- Typefaces: see `kit/FONTS.md`. Icons: [Phosphor](https://phosphoricons.com), MIT Licence
- Hand photos: [sign language](https://universe.roboflow.com/object-detection/sign-language-sokdr) on Roboflow Universe, CC BY 4.0, part of Roboflow 100. `training/hands.json` holds the hand points measured from them, and `model/guide.json` a typical hand for each letter
- Photos of ten volunteers: [ASL-HG](https://doi.org/10.17632/j4y5w2c8w9.1) on Mendeley Data, CC BY 4.0, described in [this paper](https://doi.org/10.1016/j.dib.2026.112492). `training/photos.npz` holds the hand points measured from the 24,000 letter photos without J and Z, and `model/examples.json` some of them. None of the photos are included here
- Hand detection: [MediaPipe](https://ai.google.dev/edge/mediapipe) by Google, Apache Licence 2.0 (`vendor/mediapipe/LICENSE`)

## Support

Questions or bugs: [support@aflah.xyz](mailto:support@aflah.xyz)

## Licence and copyright

Copyright © 2026 Mohammed Aflah ([aflah.xyz](https://aflah.xyz)). Released under the [MIT Licence](LICENSE). Third-party parts keep their own licences.
