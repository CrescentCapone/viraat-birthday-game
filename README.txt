VIRAAT BIRTHDAY GAME — v0.1.3 PATCH

Replace these three files in the repository, keeping the folder paths:
- index.html
- js/app.js
- css/style.css

Fixes:
1. Removes the Replay Clip button and its JavaScript handler.
2. Adds Dhruvik's character sprite to the final challenge quiz screen.
3. Makes the question timer start independently of audio playback.
4. Adds a per-question token so delayed audio events from an earlier question cannot interfere with the next question.
5. Resets audio event handlers and timers cleanly between questions.

No song files, song data, story data, scoring rules, skill limits, or retry rules are changed.

After uploading, wait for the GitHub Pages deployment to finish, then hard-refresh the game (Ctrl+Shift+R).
