# Changelog

All notable changes to this project are written down here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). No version has been tagged or released yet, so the earlier entries are grouped by the date of their commits.

## [Unreleased]

### Fixed

- In Practice the last recorded hand of an example stayed on the stage, under the words "The camera is off". The stage is now wiped when there is no hand to rest on

### Added

- Tests that run the demo and the practice examples through the real stage, and tests for the turned hand and for what the detector gives (`test/stage.test.js`)
- Tests for the hold rule, the bar, the saved settings and the 95 numbers of a hand (`test/typing.test.js`)
- Tests for how practice draws the next letter and word (`test/asking.test.js`)
- Tests that the page has every element the code looks up, and that the button for recorded hands reaches every recorded hand (`test/page.test.js`)
- Tests that compare the numbers in the sentences of `README.md` and `docs/PAPER.md` with the saved results and the stored hands (`test/texts.test.js`)
- `CHANGELOG.md`, `CONTRIBUTING.md` and `SECURITY.md`

## 2026-12-31

### Added

- Reading a photo of a hand
- A guide to the letters, with drawn hands that can be turned
- Practice with letters and short words
- An accuracy page with all measured results and a grid of mistakes
- `training/measure.mjs`, which works out every table from the stored hand points without Python
- Documentation pages inside the site, and a research paper, `docs/PAPER.md`
- Tests for the camera messages, for practice and for the saved results

### Changed

- The code of the page is one file for each view
- Background calls are marked clearly, and every table has its headings

## 2026-12-29

### Added

- Hand points of ten volunteers (`training/photos.npz`). Seven are used for training and three are kept for the test
- A comparison of four training settings (`training/comparison.json`)
- The new letter model, with its results on the three new people. The first model is kept in `training/previous.json`
- Tests on every push
- The project's own address, signs.aflah.xyz

### Changed

- The code was formatted with Prettier

### Fixed

- The camera starts without freezing the page
- Letters are sorted explicitly when the guide is drawn

## 2026-12-28

### Added

- Sign language alphabet to text, with a camera and a guide: the letter model, the page, the training code and the hand detector
