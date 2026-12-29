"""Train the letter classifier on hand points. Copyright (c) 2026 Mohammed Aflah. MIT Licence.

python training/train.py
Reads training/hands.json (21 points per photo) and writes model/letters.json. J and Z are left out because they need movement.
"""

import json
from pathlib import Path
import numpy as np, torch
from torch import nn
import torch.nn.functional as F

ROOT, LETTERS = Path(__file__).resolve().parents[1], "ABCDEFGHIKLMNOPQRSTUVWXY"
torch.manual_seed(7)
np.random.seed(7)
torch.set_num_threads(2)
BONES = [
    (0, 1),
    (1, 2),
    (2, 3),
    (3, 4),
    (0, 5),
    (5, 6),
    (6, 7),
    (7, 8),
    (0, 9),
    (9, 10),
    (10, 11),
    (11, 12),
    (0, 13),
    (13, 14),
    (14, 15),
    (15, 16),
    (0, 17),
    (17, 18),
    (18, 19),
    (19, 20),
]
TIPS = [4, 8, 12, 16, 20]


def features(p):
    """p: n x 21 x 3. Bone directions, and distances between fingertips and knuckles in palm lengths. src/letters.js does the same."""
    size = (p[:, 9] - p[:, 0]).norm(dim=1)[:, None, None].clamp(min=1e-6)
    q = (p - p[:, :1]) / size
    b = torch.stack([F.normalize(q[:, j] - q[:, i], dim=1) for i, j in BONES], 1).flatten(1)
    t = q[:, TIPS]
    d = [(t[:, i] - t[:, j]).norm(dim=1) for i in range(5) for j in range(i)] + [
        (t[:, i] - q[:, k]).norm(dim=1) for i in range(5) for k in (0, 5, 9, 13, 17)
    ]
    return torch.cat([b, torch.stack(d, 1)], 1)


def augment(p):
    n = len(p)
    a = torch.randn(n, 3) * torch.tensor([0.22, 0.28, 0.16])
    c, s = a.cos(), a.sin()
    o, z = torch.ones(n), torch.zeros(n)
    rot = lambda *r: torch.stack(r, 1).view(n, 3, 3)
    R = (
        rot(o, z, z, z, c[:, 0], -s[:, 0], z, s[:, 0], c[:, 0])
        @ rot(c[:, 1], z, s[:, 1], z, o, z, -s[:, 1], z, c[:, 1])
        @ rot(c[:, 2], -s[:, 2], z, s[:, 2], c[:, 2], z, z, z, o)
    )
    size = (p[:, 9] - p[:, 0]).norm(dim=1)[:, None, None]
    return (p * (1 + torch.randn(n, 1, 3) * 0.08)) @ R.transpose(1, 2) + torch.randn_like(p) * size * 0.035


def net(size):
    return nn.Sequential(
        nn.Linear(size, 96),
        nn.ReLU(),
        nn.Dropout(0.3),
        nn.Linear(96, 64),
        nn.ReLU(),
        nn.Dropout(0.3),
        nn.Linear(64, len(LETTERS)),
    )


def train(x, y, epochs=500):
    m = net(features(x[:1]).shape[1])
    opt = torch.optim.AdamW(m.parameters(), 3e-3, weight_decay=1e-2)
    sch = torch.optim.lr_scheduler.CosineAnnealingLR(opt, epochs)
    for _ in range(epochs):
        m.train()
        for i in torch.randperm(len(x)).split(128):
            loss = F.cross_entropy(m(features(augment(x[i]))), y[i], label_smoothing=0.05)
            opt.zero_grad()
            loss.backward()
            opt.step()
        sch.step()
    return m.eval()


rows = [r for r in json.loads((ROOT / "training/hands.json").read_text()) if r["label"] in LETTERS]


def part(split):
    r = [q for q in rows if q["split"] == split]
    p = torch.tensor([q["w"] for q in r]).float()
    p[[q["hand"] != "Right" for q in r]] *= torch.tensor([-1.0, 1, 1])
    return p, torch.tensor([LETTERS.index(q["label"]) for q in r])  # left hands are mirrored


(xt, yt), (xv, yv), (xs, ys) = map(part, ("train", "valid", "test"))
m = train(xt, yt)
acc = lambda x, y: float((m(features(x)).argmax(1) == y).float().mean())
with torch.no_grad():
    va, ta = acc(xv, yv), acc(xs, ys)
    p = m(features(xs)).softmax(1)
    g = p.argmax(1)
    wrong = [LETTERS[a] + " read as " + LETTERS[b] for a, b in zip(ys, g) if a != b]
    vw = [LETTERS[a] + LETTERS[b] for a, b in zip(yv, m(features(xv)).argmax(1)) if a != b]
print("photos", len(yt), len(yv), len(ys), "validation", round(va, 3), "test", round(ta, 3), wrong, vw)
info = dict(
    letters=LETTERS,
    layers=[
        dict(
            w=[[round(v, 5) for v in r] for r in l.weight.tolist()], b=[round(v, 5) for v in l.bias.tolist()]
        )
        for l in m
        if isinstance(l, nn.Linear)
    ],
    validation=va,
    test=ta,
    photos=[len(yt), len(yv), len(ys)],
    checks=[
        dict(points=xs[i].tolist(), letter=LETTERS[ys[i]], expected=[round(v, 5) for v in p[i].tolist()])
        for i in range(6)
    ],
    wrong=wrong,
)
(ROOT / "model").mkdir(exist_ok=True)
(ROOT / "model/letters.json").write_text(json.dumps(info))
