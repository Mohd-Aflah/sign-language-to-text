# Sign Language to Text: documentation

## Files

| File | Purpose |
|---|---|
| `src/letters.js` | Hand points to letter, letters to text |
| `src/main.js` | The page, camera and drawings |
| `model/letters.json` | Trained network and test results |
| `model/guide.json` | One typical hand for each letter |
| `training/hands.json` | Hand points for every photo where a hand was found |
| `training/train.py` | Training and testing |
| `training/guide.mjs` | Chooses the typical hands |
| `vendor/mediapipe/` | Hand detection |
| `test/letters.test.js` | Tests |

## Training it again

```bash
pip install -r training/requirements.txt
python training/train.py
node training/guide.mjs
```

It takes a minute or two and needs no graphics card.

## Adding your own hands

Each entry in `training/hands.json` looks like this:

```json
{ "split": "train", "file": "A19", "label": "A", "w": [[0.01, 0.08, 0.02]], "hand": "Right" }
```

`w` holds 21 points from MediaPipe's `worldLandmarks`. Add entries from more people to make the model fairer and more accurate, and keep each person in one split only.

## Settings

`new Speller(900, 0.6)` in `src/letters.js` means hold for 900 milliseconds and accept scores of 0.6 or more. Raise them for fewer wrong letters, or lower them for faster typing.

## Support

support@aflah.xyz

Copyright © 2026 Mohammed Aflah
