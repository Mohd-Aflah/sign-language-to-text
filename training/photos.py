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
        base_options=mp.tasks.BaseOptions(
            model_asset_path=str(ROOT / "vendor/mediapipe/hand_landmarker.task")
        ),
        num_hands=1,
    )
    points = np.full((len(names), 21, 3), np.nan, np.float32)
    right = np.zeros(len(names), bool)
    with zipfile.ZipFile(archive) as photos, vision.HandLandmarker.create_from_options(options) as finder:
        for i, name in enumerate(names):
            photo = Image.open(io.BytesIO(photos.read(name)))
            pixels = np.ascontiguousarray(ImageOps.exif_transpose(photo).convert("RGB"))
            found = finder.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=pixels))
            if found.hand_world_landmarks:
                points[i] = [(p.x, p.y, p.z) for p in found.hand_world_landmarks[0]]
                right[i] = found.handedness[0][0].category_name == "Right"
    return points, right


def main():
    archive = download()
    with zipfile.ZipFile(archive) as photos:
        names = sorted(n for n in photos.namelist() if Path(n).parent.name in LETTERS and n.endswith(".jpg"))
    jobs = [(archive, names[i::WORKERS]) for i in range(WORKERS)]
    points = np.empty((len(names), 21, 3), np.float32)
    right = np.empty(len(names), bool)
    with ProcessPoolExecutor(WORKERS) as pool:
        for i, part in enumerate(pool.map(measure, jobs)):
            points[i::WORKERS], right[i::WORKERS] = part
    found = np.isfinite(points[:, 0, 0])
    print(f"hand found in {found.sum()} of {len(names)} photos")
    # File names look like P3_A_214.jpg: person, letter, number. Points are kept in tenths of a millimetre.
    people, letters = zip(*(Path(n).name.split("_")[:2] for n in names), strict=True)
    np.savez_compressed(
        ROOT / "training" / "photos.npz",
        person=np.array([int(p[1:]) for p in people], np.uint8),
        letter=np.array([LETTERS.index(letter) for letter in letters], np.uint8),
        points=np.round(np.nan_to_num(points) * 10000).astype(np.int16),
        right=right,
        found=found,
    )


if __name__ == "__main__":
    main()
