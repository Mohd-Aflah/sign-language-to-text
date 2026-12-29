# Sign Language to Text: documentation

## Files

| File | Purpose |
|---|---|
| `src/letters.js` | Hand points to letter, letters to text |
| `src/main.js` | The page, camera and drawings |
| `model/letters.json` | Trained network and test results |
| `model/guide.json` | One typical hand for each letter |
| `training/hands.json` | Hand points of the first photo collection |
| `training/photos.npz` | Hand points of the ten volunteers |
| `training/photos.py` | Downloads their photos and measures the points |
| `training/train.py` | Compares four settings and trains the best |
| `training/comparison.json` | Results of every comparison run |
| `training/evaluate.py` | The final test, for the first model and the new one |
| `training/previous.json` | The first model, kept for the comparison |
| `training/npz.js` | Reads `photos.npz` for the tests |
| `training/guide.mjs` | Chooses the typical hands |
| `vendor/mediapipe/` | Hand detection |
| `test/letters.test.js` | Tests |

## Training it again

```bash
pip install -r training/requirements.txt
python training/train.py
python training/evaluate.py
node training/guide.mjs
```

`requirements.txt` lists exact files for Python 3.13 on Linux. On other systems, install `numpy` and `torch` instead. The Train workflow does the same on GitHub. Start it by hand. It needs no graphics card.

To measure the hand points yourself, install `mediapipe`, `numpy` and `pillow`, then run `python training/photos.py`. It downloads 1.2 GB.

## How the settings were chosen

Only volunteers 1 to 7 were used. Each setting was trained seven times, each time without one person, and scored on that person. It was also scored on the validation photos of the first collection. All of this was repeated with three random starts, and the average of the two scores decided.

| Setting | Person left out | First collection | Average |
|---|---|---|---|
| First photos only | 94.7% | 88.1% | 91.4% |
| New people only | 95.8% | 78.2% | 87.0% |
| Both | 96.7% | 85.5% | 91.1% |
| Both, larger network | 96.9% | 86.4% | 91.7% |

The best two are only 0.3 points apart, which is less than the difference between people. The larger network reads new people better, and training on the first collection alone does better on photos like its own.

## Adding your own hands

Each entry in `training/hands.json` looks like this:

```json
{ "split": "train", "file": "A19", "label": "A", "w": [[0.01, 0.08, 0.02]], "hand": "Right" }
```

`w` holds 21 points from MediaPipe's `worldLandmarks`. Add entries from more people to make the model fairer and more accurate, and keep each person in one split only. Then train it again.

## Settings

`new Speller(900, 0.6)` in `src/letters.js` means hold for 900 milliseconds and accept scores of 0.6 or more. Raise them for fewer wrong letters, or lower them for faster typing.

## Support

support@aflah.xyz

Copyright © 2026 Mohammed Aflah
