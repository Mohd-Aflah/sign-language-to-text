"""Trains the letter reader on hand points. Copyright (c) 2026 Mohammed Aflah. MIT Licence.

python training/train.py    no graphics card needed

Settings are compared by leaving out one person at a time among persons 1 to 7. The best one is then trained on
all of them. Persons 8, 9 and 10 are only used by training/evaluate.py. J and Z are left out: they need movement.
"""

import json
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from torch import nn

ROOT = Path(__file__).resolve().parents[1]
LETTERS = "ABCDEFGHIKLMNOPQRSTUVWXY"
PEOPLE = range(1, 8)
SEEDS = (1, 2, 3)
STEPS = 4000
BONES = [(0, 1), (1, 2), (2, 3), (3, 4), (0, 5), (5, 6), (6, 7), (7, 8), (0, 9), (9, 10), (10, 11), (11, 12)]
BONES += [(0, 13), (13, 14), (14, 15), (15, 16), (0, 17), (17, 18), (18, 19), (19, 20)]
TIPS = [4, 8, 12, 16, 20]

# How often a training example comes from the first photo collection, and the widths of the two hidden layers.
SETUPS = {
    "first photos only": {"first": 1.0, "width": (96, 64)},
    "new people only": {"first": 0.0, "width": (96, 64)},
    "both": {"first": 0.3, "width": (96, 64)},
    "both, larger network": {"first": 0.3, "width": (192, 96)},
}


def features(p):
    """Bone directions, and distances from fingertips to other points in palm lengths. src/letters.js does the same."""
    size = (p[:, 9] - p[:, 0]).norm(dim=1)[:, None, None].clamp(min=1e-6)
    q = (p - p[:, :1]) / size
    bones = torch.stack([F.normalize(q[:, j] - q[:, i], dim=1) for i, j in BONES], 1).flatten(1)
    tips = q[:, TIPS]
    gaps = [(tips[:, i] - tips[:, j]).norm(dim=1) for i in range(5) for j in range(i)]
    gaps += [(tips[:, i] - q[:, k]).norm(dim=1) for i in range(5) for k in (0, 5, 9, 13, 17)]
    return torch.cat([bones, torch.stack(gaps, 1)], 1)


def turned(p):
    """The same hands turned a little, stretched a little and with a little noise."""
    n = len(p)
    angle = torch.randn(n, 3) * torch.tensor([0.22, 0.28, 0.16])
    (cx, cy, cz), (sx, sy, sz) = angle.cos().T, angle.sin().T
    one, zero = torch.ones(n), torch.zeros(n)

    def matrix(*values):
        return torch.stack(values, 1).view(n, 3, 3)

    turn = matrix(one, zero, zero, zero, cx, -sx, zero, sx, cx)
    turn = turn @ matrix(cy, zero, sy, zero, one, zero, -sy, zero, cy)
    turn = turn @ matrix(cz, -sz, zero, sz, cz, zero, zero, zero, one)
    size = (p[:, 9] - p[:, 0]).norm(dim=1)[:, None, None]
    return (p * (1 + torch.randn(n, 1, 3) * 0.08)) @ turn.transpose(1, 2) + torch.randn_like(p) * size * 0.035


def network(inputs, width):
    first, second = width
    return nn.Sequential(
        *(nn.Linear(inputs, first), nn.ReLU(), nn.Dropout(0.3)),
        *(nn.Linear(first, second), nn.ReLU(), nn.Dropout(0.3)),
        nn.Linear(second, len(LETTERS)),
    )


def train(first, new, setup, seed):
    """first and new are (points, letters) of the two photo collections."""
    torch.manual_seed(seed)
    model = network(features(first[0][:1]).shape[1], setup["width"])
    best = torch.optim.AdamW(model.parameters(), 3e-3, weight_decay=1e-2)
    slower = torch.optim.lr_scheduler.CosineAnnealingLR(best, STEPS)
    count = round(128 * setup["first"])
    for _ in range(STEPS):
        a, b = torch.randint(len(first[0]), (count,)), torch.randint(len(new[0]), (128 - count,))
        points = torch.cat([first[0][a], new[0][b]])
        letters = torch.cat([first[1][a], new[1][b]])
        loss = F.cross_entropy(model(features(turned(points))), letters, label_smoothing=0.05)
        best.zero_grad()
        loss.backward()
        best.step()
        slower.step()
    return model.eval()


def first_photos(split):
    rows = json.loads((ROOT / "training/hands.json").read_text())
    rows = [r for r in rows if r["split"] == split and r["label"] in LETTERS]
    points = torch.tensor([r["w"] for r in rows]).float()
    points[[r["hand"] != "Right" for r in rows]] *= torch.tensor([-1.0, 1, 1])  # left hands are mirrored
    return points, torch.tensor([LETTERS.index(r["label"]) for r in rows])


def new_photos():
    with np.load(ROOT / "training/photos.npz") as saved:
        found = saved["found"]
        points = torch.from_numpy(saved["points"][found]).float() / 10000
        points[torch.from_numpy(~saved["right"][found])] *= torch.tensor([-1.0, 1, 1])
        return (
            points,
            torch.from_numpy(saved["letter"][found]).long(),
            torch.from_numpy(saved["person"][found]),
        )


def accuracy(model, points, letters):
    with torch.no_grad():
        return float((model(features(points)).argmax(1) == letters).float().mean())


def one_run(job):
    """Trains seven times, each time without one person. Returns the accuracy on that person and on older photos."""
    name, seed = job
    torch.set_num_threads(1)
    first, first_check = first_photos("train"), first_photos("valid")
    points, letters, person = new_photos()
    people, checks = [], []
    for left_out in PEOPLE:
        rest = (person != left_out) & (person <= max(PEOPLE))
        model = train(first, (points[rest], letters[rest]), SETUPS[name], seed)
        people.append(accuracy(model, points[person == left_out], letters[person == left_out]))
        checks.append(accuracy(model, *first_check))
    print(name, seed, [round(v, 3) for v in people], round(float(np.mean(checks)), 3), flush=True)
    return {"people": people, "first_photos": float(np.mean(checks))}


def compare():
    jobs = [(name, seed) for name in SETUPS for seed in SEEDS]
    with ProcessPoolExecutor(4, mp_context=get_context("spawn")) as pool:
        runs = list(pool.map(one_run, jobs))
    return {name: [run for job, run in zip(jobs, runs, strict=True) if job[0] == name] for name in SETUPS}


def overall(runs):
    """New people and the first collection count equally, because the page must work for both kinds of photo."""
    return float(np.mean([(np.mean(run["people"]) + run["first_photos"]) / 2 for run in runs]))


def main():
    first, first_check = first_photos("train"), first_photos("valid")
    points, letters, person = new_photos()
    results = compare()
    scores = {name: overall(runs) for name, runs in results.items()}
    chosen = max(scores, key=scores.get)
    used = person <= max(PEOPLE)
    model = train(first, (points[used], letters[used]), SETUPS[chosen], seed=1)

    layers = [layer for layer in model if isinstance(layer, nn.Linear)]
    with torch.no_grad():
        expected = model(features(first_check[0][:6])).softmax(1)
    info = {
        "letters": LETTERS,
        "layers": [
            {
                "w": [[round(v, 5) for v in row] for row in layer.weight.tolist()],
                "b": [round(v, 5) for v in layer.bias.tolist()],
            }
            for layer in layers
        ],
        "checks": [
            {"points": p.tolist(), "expected": [round(v, 5) for v in e.tolist()]}
            for p, e in zip(first_check[0][:6], expected, strict=True)
        ],
    }
    (ROOT / "model/letters.json").write_text(json.dumps(info))
    summary = {"chosen": chosen, "scores": scores, "runs": results}
    (ROOT / "training/comparison.json").write_text(json.dumps(summary, indent=1))
    print(chosen, scores)


if __name__ == "__main__":
    main()
