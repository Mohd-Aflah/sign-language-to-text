# Reading the American Sign Language alphabet from 21 hand points with a network of 39,288 weights

Mohammed Aflah, 2026. Technical report, not peer reviewed.

## Abstract

This report describes a small neural network that reads 24 letters of the American Sign Language fingerspelling alphabet from one picture of a hand. An existing hand detector finds 21 points. The network sees only bone directions and fingertip distances computed from them, has 39,288 weights and runs in a web browser. The question is how well such a reader works for people it has never seen. It was trained on photos of seven volunteers and a small mixed collection, and tested once on 7,200 photos of three other volunteers. It read 92.0%, 100.0% and 98.7% of their letters correctly. An earlier version trained only on the mixed collection read 84.7%, 92.0% and 95.7%. On 64 photos of the mixed collection the new version reached 76.6%. Most mistakes come from one volunteer, whose M was always read as N and whose C was read as O in 69 of 100 photos. J and Z are left out because they need movement. Three test people are few, live video was not measured, and fingerspelling is only a small part of sign language.

## Introduction

Fingerspelling writes a word letter by letter with one hand. In American Sign Language it is used for names and for words without a sign of their own. It is a small part of the language. Whole signs, movement, the face and the grammar carry most of the meaning, and a reader of the alphabet does not understand any of them.

This project asks a narrow question. How well can a very small network read the still letters of the alphabet for a person it has never seen, when it gets only the points that a ready-made detector finds?

What is different here is the way of testing and the setting, not the algorithm:

- Results are given for each test person, and all photos of a person are either in training or in the test.
- The earlier version of the model is scored on the same photos, and so are two readers that need no training.
- Everything runs in the browser of the reader, and every number can be worked out again from the files in the repository with one command.

## Related work

Bragg and others describe the field of sign language processing and warn that work on it often ignores Deaf culture and the structure of the languages [1]. They also name fingerspelling as one part among many.

Pugeault and Bowden built a reader of the ASL alphabet that worked in real time with a depth camera [2]. They also left out J and Z. Shi and others collected fingerspelling from online videos and read whole letter sequences in natural signing [3, 4]. That task is much harder than the one here, because letters flow into each other and are seldom held still. The results of this report must not be compared with theirs.

The hand points come from MediaPipe Hands, which finds a palm and then 21 points with depth in one camera picture [5]. It is part of the MediaPipe framework [6].

## Data

| Item | First collection | Volunteers |
|---|---|---|
| Source | "Sign language" on Roboflow Universe, part of Roboflow 100 [7] | ASL-HG [8, 9] |
| Licence | CC BY 4.0 | CC BY 4.0 |
| People | Not recorded | 10 student volunteers in Dhaka, Bangladesh |
| Used for training | 427 hands | 16,800 photos of volunteers 1 to 7 |
| Used to choose settings | 120 hands | The same seven people, one left out at a time |
| Used for the test | 64 photos, a hand was found in 56 | 7,200 photos of volunteers 8, 9 and 10 |

ASL-HG has 100 photos for each person and letter. The numbers above leave out J, Z and the digits. The photos were taken with one phone model.

**From photo to points.** `training/photos.py` runs the hand detector on each photo and stores 21 points in tenths of a millimetre. The photos themselves are not in the repository. A hand was found in 23,980 of 24,000 photos. The 20 others are 3 of volunteer 3 and 17 of volunteer 8, all 17 with the letter H.

**Letters left out.** J and Z are drawn in the air. One picture cannot show that.

**What the labels mean.** The label is the letter that the person was asked to show. The description of the data set does not say how well the volunteers sign.

## Method

**Measurements.** Let p0 to p20 be the points, with p0 at the wrist and p9 at the knuckle of the middle finger. A left hand is mirrored first. All points are moved so that the wrist is at zero, and divided by the palm length |p9 - p0|. The network gets 95 numbers:

- the directions of the 20 bones, each as three numbers with length 1
- the 10 distances between the five fingertips
- the 25 distances from each fingertip to the wrist and to four knuckles (points 0, 5, 9, 13 and 17)

These numbers do not depend on the place or the size of the hand. They do depend on how it is turned, which matters: K and P, and also G and Q, differ mostly in direction.

**Network.** Two hidden layers with 192 and 96 units and ReLU, dropout of 0.3 after each [10], and 24 outputs. That makes 39,288 weights. The first version had 96 and 64 units and 16,984 weights.

**Training.** 4,000 steps with 128 hands each. 38 hands of each step come from the first collection and 90 from the volunteers. The loss is cross entropy with label smoothing of 0.05 [11]. The optimiser is AdamW [12] with a learning rate of 0.003 that falls along a cosine [13] and a weight decay of 0.01.

**Variation of the training hands.** Each hand is turned by random angles around three axes (standard deviations 0.22, 0.28 and 0.16 radians), stretched along each axis by a random factor (0.08), and each point is moved a little (0.035 palm lengths).

**From letters to text.** A letter is typed when the same letter had the highest score, and a score of at least 0.6, for 900 milliseconds. Gaps of up to 250 milliseconds are allowed. These values were set by hand and not tuned on data.

## Experiments

**Choice of the settings.** Four settings were compared with volunteers 1 to 7 only. Each was trained seven times without one person and scored on that person, and also scored on the 120 validation hands of the first collection. This was repeated with three random starts, so 84 networks were trained. The average of both scores decided. The chosen setting was then trained once on all seven people.

**Test.** The photos of volunteers 8, 9 and 10 and the test photos of the first collection were scored after the choice. The first version of the model was scored on the same photos. A photo without a hand counts as wrong. The measure is the share of photos with the right letter.

**Later analysis.** Three more things were worked out for this report from the stored points, after the test. Nothing was changed because of them.

- How often the right letter is among the first three.
- What happens when answers below a lowest score are held back.
- Two readers without training, on the same 95 numbers. One takes the closest of 24 typical hands, the other the closest of all 17,224 training hands. Closeness is the plain Euclidean distance. The numbers were not scaled or weighted for these readers.

## Results

**New people**

| Hands | Photos | First version | This version | Right letter in the first three |
|---|---|---|---|---|
| Volunteer 8 | 2,400 | 84.7% | 92.0% | 99.1% |
| Volunteer 9 | 2,400 | 92.0% | 100.0% | 100.0% |
| Volunteer 10 | 2,400 | 95.7% | 98.7% | 100.0% |
| First collection | 64 | 71.9% | 76.6% | not counted |

The 100 photos of one letter by one person look much alike, so they are closer to one example than to 100. Counted that way there are 72 pairs of a person and a letter. The new version reads at least 90% of the photos correctly in 68 of them, the first version in 62.

![The grid of answers for volunteer 8, as the site shows it](pictures/accuracy.png)

**Mistakes.** The new version is wrong for 224 of the 7,200 photos:

| Person | Shown | Answer | Photos |
|---|---|---|---|
| Volunteer 8 | M | N | 100 |
| Volunteer 8 | C | O | 69 |
| Volunteer 8 | H | No hand found | 17 |
| Volunteer 8 | H | A, C, G, M, P or Y, once each | 6 |
| Volunteer 10 | T | S | 24 |
| Volunteer 10 | X | G | 8 |

**Lowest score**

| Lowest score | Photos answered | Of these right | Wrong answers |
|---|---|---|---|
| none | 99.8% | 97.1% | 207 |
| 30% | 99.8% | 97.1% | 206 |
| 40% | 99.7% | 97.1% | 206 |
| 50% | 98.7% | 97.6% | 172 |
| 60% | 97.2% | 98.3% | 117 |
| 70% | 95.7% | 98.7% | 90 |
| 80% | 92.8% | 98.9% | 71 |
| 90% | 87.6% | 99.8% | 13 |
| 95% | 79.9% | 100.0% | 2 |

The last share is rounded: 5,751 of 5,753 answers are right.

**Readers without training**

| Reader | Volunteer 8 | Volunteer 9 | Volunteer 10 |
|---|---|---|---|
| Closest typical hand | 62.8% | 77.8% | 71.8% |
| Closest training hand | 67.6% | 89.8% | 84.5% |
| This version | 92.0% | 100.0% | 98.7% |

**Choice of the settings**

| Setting | Person left out | First collection | Average |
|---|---|---|---|
| First photos only | 94.7% | 88.1% | 91.4% |
| New people only | 95.8% | 78.2% | 87.0% |
| Both | 96.7% | 85.5% | 91.1% |
| Both, larger network | 96.9% | 86.4% | 91.7% |

## Discussion

The new version is better than the first for each of the three people, by 7.3, 8.0 and 3.0 points. The first version got many of its mistakes from letters that differ in one finger, such as U, V and R, or X and T. These are gone or rare now. The gain on the first collection is three photos out of 64, which is too small to say much.

The remaining mistakes are not spread out. 169 of the 224 are two letters of one person. For a user this means that the reader either works for a letter or fails almost every time, and an average hides that. The M and the N of that person differ only in how many fingers lie over the thumb, and the thumb is hidden in the picture. The detector must guess it, so the difference may already be lost in the points. This was not examined.

The difference between people is larger than the difference between settings. The best two settings are 0.3 points apart, while the test people are up to 8 points apart. More people would tell more than more tuning.

The simple readers are clearly worse, so the network adds something beyond the measurements. They were not tuned, and a better distance would probably narrow the gap.

A higher lowest score helps. At 90% only 13 answers of 6,308 are wrong. These are photos of hands held still, however, and in live video the scores may behave differently.

## Limits

- Three test people. No confidence interval is given, because photos of one person are not independent examples.
- All ten volunteers are students from one city, photographed with one phone model. Results for other people, ages and cameras can be lower. The first collection hints at this: only 76.6% there.
- The final model was trained once with one random start. How much the test result changes with another start was not measured.
- Live video, typing speed and the hold rule were not measured. No user took part in a test of the site.
- The later analysis uses the same test photos as the main result.
- A, E, M, N, S and T are all closed fists and are easily confused.
- J and Z, digits and two-handed signs are not read.
- Skin tone, age and disability were not examined.

## Ethics and safe use

This is a teaching project about the alphabet. It does not understand sign language, and it must not replace an interpreter in a hospital, a court, a school or anywhere else where a mistake matters.

No Deaf person took part in making it. The descriptions of the hand shapes were not checked by a Deaf teacher. People who want to sign should learn from Deaf people. The practice page checks a hand shape for a small model, which is not the same as signing well.

The camera picture and photos are read on the device of the user. The page has no server that could receive them, and it stores only settings and practice results in the browser. The photos used for training were shared for reuse by their authors, who report that the volunteers of ASL-HG agreed to take part [9]. This repository holds only hand points, no photos.

## Reproducing this work

With Node.js 22 or later:

1. `npm install`
2. `npm run measure` scores both models and both simple readers on the stored points, and writes `model/accuracy.json` and `model/examples.json`. It takes about ten seconds.
3. `npm test` checks the browser model against scores from PyTorch, works out the published results again and compares the tables of this report with them.

To train again, follow the chapter "Training it again" in [DOCUMENTATION.md](DOCUMENTATION.md). It needs Python and no graphics card. A new training can give slightly different numbers.

## References

1. D. Bragg, O. Koller, M. Bellard, L. Berke, P. Boudreault, A. Braffort, N. Caselli, M. Huenerfauth, H. Kacorri, T. Verhoef, C. Vogler, M. R. Morris. Sign Language Recognition, Generation, and Translation: An Interdisciplinary Perspective. 2019. https://arxiv.org/abs/1908.08597
2. N. Pugeault, R. Bowden. Spelling it out: Real-time ASL fingerspelling recognition. IEEE International Conference on Computer Vision Workshops, 1114-1119, 2011. https://doi.org/10.1109/ICCVW.2011.6130290
3. B. Shi, A. Martinez Del Rio, J. Keane, J. Michaux, D. Brentari, G. Shakhnarovich, K. Livescu. American Sign Language fingerspelling recognition in the wild. 2018. https://arxiv.org/abs/1810.11438
4. B. Shi, A. Martinez Del Rio, J. Keane, D. Brentari, G. Shakhnarovich, K. Livescu. Fingerspelling recognition in the wild with iterative visual attention. 2019. https://arxiv.org/abs/1908.10546
5. F. Zhang, V. Bazarevsky, A. Vakunov, A. Tkachenka, G. Sung, C.-L. Chang, M. Grundmann. MediaPipe Hands: On-device Real-time Hand Tracking. 2020. https://arxiv.org/abs/2006.10214
6. C. Lugaresi et al. MediaPipe: A Framework for Building Perception Pipelines. 2019. https://arxiv.org/abs/1906.08172
7. F. Ciaglia, F. S. Zuppichini, P. Guerrie, M. McQuade, J. Solawetz. Roboflow 100: A Rich, Multi-Domain Object Detection Benchmark. 2022. https://arxiv.org/abs/2211.13523
8. M. F. I. Pranto et al. ASL-HG: American Sign Language Hand Gesture Image Dataset. Mendeley Data, version 1, 2025. https://doi.org/10.17632/j4y5w2c8w9.1
9. M. F. I. Pranto et al. A comprehensive image dataset of American Sign Language hand gestures. Data in Brief, 2026. https://doi.org/10.1016/j.dib.2026.112492
10. N. Srivastava, G. Hinton, A. Krizhevsky, I. Sutskever, R. Salakhutdinov. Dropout: A Simple Way to Prevent Neural Networks from Overfitting. Journal of Machine Learning Research 15, 1929-1958, 2014. https://jmlr.org/papers/v15/srivastava14a.html
11. C. Szegedy, V. Vanhoucke, S. Ioffe, J. Shlens, Z. Wojna. Rethinking the Inception Architecture for Computer Vision. 2015. https://arxiv.org/abs/1512.00567
12. I. Loshchilov, F. Hutter. Decoupled Weight Decay Regularization. 2017. https://arxiv.org/abs/1711.05101
13. I. Loshchilov, F. Hutter. SGDR: Stochastic Gradient Descent with Warm Restarts. 2016. https://arxiv.org/abs/1608.03983
