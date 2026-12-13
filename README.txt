VIRAAT PIRATE: THE ANOMALOUS REALM

Version 0.1.4 patch

Changes in this patch:
1. Every music challenge now uses the corresponding scene background and challenger sprite.
2. M1KAS_YUR1 appears during the bonus invitation and bonus challenge.
3. Skill messages are shown in a persistent skill log for the current song, so activating another skill no longer overwrites an earlier hint.
4. Audio loading, seeking to the configured clip start, and playback initialization have been made more robust.
5. If the browser blocks automatic playback, a Start audio fallback appears. This is only a start fallback, not a replay-clip feature.
6. The question timer runs independently of audio playback, including when the browser requires a manual audio start.
7. Existing song files, answer pools, scoring, retry behavior, skill limits, and wishes data are retained.

Deployment:
Upload the contents of this folder to the root of the GitHub repository, replacing the existing index.html, css/style.css, and js/app.js. Keep the assets/ and data/ folders as they are. Commit the changes, wait for GitHub Pages to deploy, then hard-refresh the game page (Ctrl+F5).

Notes:
- The audio clip ranges and all 35 audio paths were checked against the included files.
- Birthday wishes data is currently empty; add new messages to data/wishes.json when they arrive.
