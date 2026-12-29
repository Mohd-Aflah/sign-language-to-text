"""Measures hand points in the ASL-HG photos. Copyright (c) 2026 Mohammed Aflah. MIT Licence.

Downloads the photos (1.2 GB, CC BY 4.0, https://doi.org/10.17632/j4y5w2c8w9.1) and saves the points only.
"""

import io
import urllib.request
import zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import mediapipe as mp
import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "training" / "data"
SOURCE = "https://data.mendeley.com/public-api/zip/j4y5w2c8w9/download/1"
LETTERS = "ABCDEFGHIKLMNOPQRSTUVWXY"  # J and Z need movement
WORKERS = 4


def download():
    """Leaves the archive of raw photos in training/data."""
    raw = DATA / "raw.zip"
    if raw.exists():
        return raw
    DATA.mkdir(exist_ok=True)
    whole = DATA / "whole.zip"
    request = urllib.request.Request(SOURCE, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, timeout=60) as reply, whole.open("wb") as file:
        while block := reply.read(1 << 20):
            file.write(block)
    with zipfile.ZipFile(whole) as outer:
        name = next(n for n in outer.namelist() if n.endswith("Raw_Images.zip"))
        with outer.open(name) as source, raw.open("wb") as file:
            while block := source.read(1 << 20):
                file.write(block)
    whole.unlink()
    return raw


def measure(job):
    """Points for some of the photos: 21 by 3 numbers in metres, or NaN where no hand was found."""
    archive, names = job
    vision = mp.tasks.vision
    options = vision.HandLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=str(ROOT / "vendor/mediapipe/hand_landmarker.task")),
        num_hands=1,
    )
    points = np.full((len(names), 21, 3), np.nan, np.float32)
    right = np.zeros(len(names), bool)
    taken = []
    with zipfile.ZipFile(archive) as photos, vision.HandLandmarker.create_from_options(options) as finder:
        for i, name in enumerate(names):
            photo = Image.open(io.BytesIO(photos.read(name)))
            taken.append(f"{photo.size} {photo.getexif().get(306, '')} {photos.getinfo(name).date_time}")
            pixels = np.ascontiguousarray(ImageOps.exif_transpose(photo).convert("RGB"))
            found = finder.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=pixels))
            if found.hand_world_landmarks:
                points[i] = [(p.x, p.y, p.z) for p in found.hand_world_landmarks[0]]
                right[i] = found.handedness[0][0].category_name == "Right"
    return points, right, taken


def main():
    archive = download()
    with zipfile.ZipFile(archive) as photos:
        names = sorted(n for n in photos.namelist() if n.lower().endswith((".jpg", ".jpeg", ".png")))
    print(len(names), "photos, such as", names[:3], names[-3:])
    names = [n for n in names if Path(n).parent.name.upper() in LETTERS]
    jobs = [(archive, names[i::WORKERS]) for i in range(WORKERS)]
    with ProcessPoolExecutor(WORKERS) as pool:
        parts = list(pool.map(measure, jobs))
    points = np.empty((len(names), 21, 3), np.float32)
    right = np.empty(len(names), bool)
    taken = np.empty(len(names), object)
    for i, part in enumerate(parts):
        points[i::WORKERS], right[i::WORKERS], taken[i::WORKERS] = part
    found = np.isfinite(points[:, 0, 0])
    print(f"hand found in {found.sum()} of {len(names)}")
    np.savez_compressed(ROOT / "training" / "photos.npz", names=np.array(names), points=points, right=right)
    (ROOT / "training" / "photos.txt").write_text("\n".join(f"{n}\t{t}" for n, t in zip(names, taken, strict=True)))


if __name__ == "__main__":
    main()
