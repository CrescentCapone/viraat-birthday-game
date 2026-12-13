# Viraat Pirate: The Anomalous Realm — playable prototype

## Upload to the existing repository
Upload/replace these items at the repository root:
- `index.html`
- `css/style.css`
- `js/app.js`
- `data/songs.json`
- `data/wishes.json`
- `data/story.json`

Keep the existing `assets/` folder and its contents.

## Prototype features
- Title screen and View Wishes button
- Birthday wishes grid, four cards per page
- Five scene/challenge flow
- Random title-or-artist question per clip; shuffled four-option MCQ
- 20-second main timer and 10-second bonus timer
- Clip timestamp seeking and stopping
- Timeout advances without revealing the answer
- Unique-song scoring across retries
- Per-song skill-use persistence across retries
- Challenge thresholds: 3/5 for first four, 4/5 for Dhruvik
- Optional 10-song bonus round
- Rank thresholds: C 16 only, B 17–20, A 21–24, S 25–35

## Asset paths expected
- `assets/Illustrations/TitleCard.webp`
- `assets/Illustrations/BirthdayWishesBG.webp`
- `assets/Illustrations/Results_Endcard.webp`
- `assets/Backgrounds/Scene1bg.png` through `Scene5bg.png`
- `assets/Characters/MitsukiHimeka.webp`, `R-unknown.webp`, `TsukimiEiko.webp`, `pigdestroyer.webp`, `Dhruvik_Normal.webp`
- M4A paths as specified in `data/songs.json`

## Please note before public release
The story dialogue is temporary scaffolding because the final story has not yet been supplied. `wishes.json` is intentionally empty until the actual submitted birthday messages are provided. The song bank is based on the saved quiz-bank artifact; it has two source uncertainties: Song03 was listed with both Song03.m4a and Song02.m4a in the original source row, and Song17 is normalised to `Song17.m4a` to match the visible repository filename. Review the quiz bank and clip starts after listening.

The supplied rank bands overlap in the original instructions: C was specified as 16/35, B as 17–20/35, A as 21–24/35, S as 25–35/35. This app implements the non-overlapping interpretation C=16 only, B=17–20, A=21–24, S=25–35. If a final score is below 16, it shows no rank.

For best results, test through a local web server (not by double-clicking index.html), because browsers restrict fetch() from local files. GitHub Pages is a static host and supports this project structure.
