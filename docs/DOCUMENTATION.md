# Sign Language to Text: documentation

## Spelling

1. Press "Start camera" and allow the camera. The first time about 22 MB are loaded, which can take a while.
2. Hold one hand up with the whole hand and the wrist in the picture. Lines show the points that were found.
3. Hold a sign still until the bar is full. The letter is added to your text.
4. Lower your hand, or change the sign, before you type the same letter again.

The large letter is the one with the highest score. The two bars show the next two candidates. When the highest score is below your lowest score, the page says "Not sure" and types nothing.

You can edit the text at any time. J and Z need movement and are not read, so there is a button for each. "Read aloud" uses only voices that are on your device, because other voices send the text to a server. When there is no such voice, the page says so.

"Watch a demo" spells HELLO with recorded hand points. They go through the same model as the camera picture.

## Settings

| Setting | Normal | Range | Effect |
|---|---|---|---|
| Hold time | 0.9 seconds | 0.3 to 2.5 seconds | How long a letter must stay the same before it is typed |
| Lowest score | 60% | 30% to 95% | Readings below it are ignored |

Raise them for fewer wrong letters, or lower them for faster typing. A gap of up to a quarter of a second does not break a hold. Both settings are kept in your browser and also used for practice. In the code they are `new Speller(900, 0.6)` in `src/letters.js`.

## When the camera does not start

| Message | What to do |
|---|---|
| The camera needs a secure address | Open the page with `https`, or from `localhost` |
| The camera is blocked | Allow the camera for this page in the browser, and in the privacy settings of the device |
| No camera was found | Connect a camera, or read a photo instead |
| The camera is in use or does not answer | Close other apps and tabs that use it |
| The hand detector could not be loaded | Check the connection and start again |

## Reading a photo

Open a picture or drop it on the page. JPEG, PNG and WebP work in every current browser. Pictures larger than 1,600 pixels are made smaller first. The page draws the points it found, and shows the letter and the five highest scores.

One hand is read. If nothing is found, the hand is often cut off at the wrist, too small or too dark. "Use a recorded hand" shows the drawn points of a test volunteer instead, with the letter that this person was asked to show, so that you can also see wrong answers.

## Learning the letters

The chart shows a typical hand for each of the 24 letters, chosen by `training/guide.mjs` from the training photos of the first collection. Hands are drawn as your own hand looks in the mirrored camera picture. On the page of a letter you can turn the hand by dragging or with the arrow keys, look at it from the front, the side and the back, and switch to a left hand.

"What it is mixed up with" is counted from the photos of the three test volunteers. The closest other letter is the wrong letter with the highest score, also where the answer was right.

Type a word to see it as a row of hands.

The short descriptions of the hand shapes were written for this site and were not checked by a Deaf teacher. To learn to sign, learn from Deaf people.

## Practising

Choose letters or short words. The page asks, you hold the sign, and it checks the answer.

- A letter counts as right when nothing else was held before it. Later tries for the same letter are not counted again.
- In the first 1.5 seconds after a question a wrong letter is ignored, because the hand may still be moving. It counts if it is still held after that, unless it is the sign of the question before.
- A skipped letter does not count. An example with a recorded hand does not count either.
- Letters come up by weight: 1 + 9 x (1 - s)², where s = (right + 1) / (asked + 2). A new letter has a weight of 3.25. The same letter never comes twice in a row.
- The results are kept in your browser only. "Forget my results" deletes them.

The model itself reads a few letters badly, for example M. The page then says so, because a wrong answer can be the mistake of the model and not yours.

## From picture to letter

1. MediaPipe finds 21 points of the hand, in metres, on your device.
2. A left hand is mirrored, so that the model only has to know right hands.
3. The points become 95 numbers: the directions of 20 bones (60 numbers), the 10 distances between fingertips, and the 25 distances from each fingertip to the wrist and the four knuckles. Distances are measured in palm lengths.
4. A network with two hidden layers of 192 and 96 units gives a score for each of the 24 letters. It has 39,288 weights.
5. `Speller` types a letter when it stayed the same for the hold time.

## Files

| File | Purpose |
|---|---|
| `src/letters.js` | Hand points to letter, letters to text |
| `src/spell-view.js` | Spell: camera, demo, text and settings |
| `src/photo-view.js` | Read a photo |
| `src/learn-view.js`, `src/signs.js` | The letters, and how to form them in words |
| `src/practice-view.js`, `src/practice.js` | Practice, and its rules without the page |
| `src/accuracy-view.js` | Tables and the grid of mistakes |
| `src/stage.js`, `src/camera.js` | Camera picture and recorded hands, and the messages for camera problems |
| `src/detector.js` | Starts MediaPipe |
| `src/hand.js` | Draws a hand in 3D on a plain canvas |
| `src/page.js`, `src/style.css` | Small helpers and styles |
| `model/letters.json` | Trained network and test results |
| `model/guide.json` | One typical hand for each letter |
| `model/accuracy.json`, `model/examples.json` | All results of the Accuracy page, and one recorded hand for each cell of the grids |
| `training/hands.json` | Hand points of the first photo collection |
| `training/photos.npz` | Hand points of the ten volunteers |
| `training/photos.py` | Downloads their photos and measures the points |
| `training/train.py` | Compares four settings and trains the best |
| `training/comparison.json` | Results of every comparison run |
| `training/evaluate.py` | The final test, for the first model and the new one |
| `training/previous.json` | The first model, kept for the comparison |
| `training/measure.mjs`, `training/people.mjs` | Work out every table of the site and the paper, without Python |
| `training/npz.js` | Reads `photos.npz` |
| `training/guide.mjs` | Chooses the typical hands |
| `vendor/mediapipe/` | Hand detection |
| `docs/PAPER.md` | The research paper |
| `test/` | Tests |
| `site/`, `kit/` | Builds the documentation pages, and the look of the site |

## Training it again

```bash
pip install -r training/requirements.txt
python training/train.py
python training/evaluate.py
node training/guide.mjs
node training/measure.mjs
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

## Support

support@aflah.xyz

Copyright © 2026 Mohammed Aflah
