"""Scores the first and the new model on people neither has seen. Copyright (c) 2026 Mohammed Aflah. MIT Licence.

python training/evaluate.py

Uses persons 8, 9 and 10, and the test photos of the first collection. Run once, after the settings were chosen.
A photo where no hand was found counts as wrong.
"""

import json
from collections import Counter
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
MIRROR = np.array([-1, 1, 1])
FIRST_TEST_PHOTOS = 64  # hands.json holds only those with a hand, 56 of them
BONES = [(0, 1), (1, 2), (2, 3), (3, 4), (0, 5), (5, 6), (6, 7), (7, 8), (0, 9), (9, 10), (10, 11), (11, 12)]
BONES += [(0, 13), (13, 14), (14, 15), (15, 16), (0, 17), (17, 18), (18, 19), (19, 20)]
TIPS = [4, 8, 12, 16, 20]


def length(v):
    return np.linalg.norm(v, axis=-1)


def features(p):
    """The same sums as in train.py and src/letters.js, without PyTorch."""
    q = (p - p[:, :1]) / np.maximum(length(p[:, 9] - p[:, 0]), 1e-6)[:, None, None]
    bones = np.stack([q[:, j] - q[:, i] for i, j in BONES], 1)
    bones /= np.maximum(length(bones), 1e-12)[..., None]
    tips = q[:, TIPS]
    gaps = [length(tips[:, i] - tips[:, j]) for i in range(5) for j in range(i)]
    gaps += [length(tips[:, i] - q[:, k]) for i in range(5) for k in (0, 5, 9, 13, 17)]
    return np.concatenate([bones.reshape(len(p), -1), np.stack(gaps, 1)], 1)


def read(model, points):
    x = features(points)
    for layer in model["layers"][:-1]:
        x = np.maximum(0, x @ np.array(layer["w"]).T + layer["b"])
    last = model["layers"][-1]
    return (x @ np.array(last["w"]).T + last["b"]).argmax(1)


def score(models, points, letters, photos):
    """How many of all photos each model reads correctly, and its most common mistakes."""
    names = models["new"]["letters"]
    out = {"photos": photos, "hand_found": len(points)}
    for key, model in models.items():
        guess = read(model, points)
        wrong = Counter(
            f"{names[a]} read as {names[b]}" for a, b in zip(letters, guess, strict=True) if a != b
        )
        out[key] = {"right": int((guess == letters).sum()), "mistakes": wrong.most_common(5)}
    return out


def main():
    path = ROOT / "model/letters.json"
    new = json.loads(path.read_text())
    models = {"first": json.loads((ROOT / "training/previous.json").read_text()), "new": new}

    rows = json.loads((ROOT / "training/hands.json").read_text())
    rows = [r for r in rows if r["split"] == "test" and r["label"] in new["letters"]]
    points = np.array([np.array(r["w"]) * (1 if r["hand"] == "Right" else MIRROR) for r in rows])
    letters = np.array([new["letters"].index(r["label"]) for r in rows])
    new["test"] = {"first_photos": score(models, points, letters, FIRST_TEST_PHOTOS), "people": {}}

    with np.load(ROOT / "training/photos.npz") as saved:
        for person in (8, 9, 10):
            mine = saved["person"] == person
            seen = mine & saved["found"]
            points = saved["points"][seen] / 10000 * np.where(saved["right"][seen][:, None, None], 1, MIRROR)
            new["test"]["people"][person] = score(models, points, saved["letter"][seen], int(mine.sum()))
    path.write_text(json.dumps(new))
    print(json.dumps(new["test"], indent=1))


if __name__ == "__main__":
    main()
