# UPSC Prelims Test Series (GitHub Pages Ready)

Clean, modular, bilingual (**English + Hindi**) UPSC Prelims MCQ Test Platform built so you can easily add new tests and future features without making one bulky file.

## Features Included
- **Hathohath Mode (Instant Feedback):** Click an option to see immediately if it is Right/Wrong with full bilingual explanation.
- **Exam Mode (Finish → Show Result):** Silent attempt mode with full scorecard and solution review only after clicking **Finish**.
- **Official UPSC Negative Marking:** `+2` for correct, `−2/3` (`−0.67`) for wrong, `0` for unattempted (easily editable in `js/config.js`).
- **Countdown Timer (Ulta Ginti):** Automatic timer (`1.2 min/question` → `48:00` for 40 questions), amber warning at 5 min, red pulse at 1 min, pause/resume, and auto-submit on `00:00`.
- **Bilingual Switcher:** Toggle **Both / EN / हिंदी** anytime during the test or result review.
- **Dark / Light Mode** + responsive mobile drawer Question Palette + `localStorage` auto-save/resume.
- **Keyboard Shortcuts:** `A/B/C/D` to pick an option, `← / →` to move between questions.

## Folder Structure (Modular & Scalable)
```text
├── index.html          # Home page listing all tests from data/tests.json
├── test.html           # Test runner shell
├── .nojekyll           # Required for smooth GitHub Pages asset loading
├── css/
│   ├── variables.css   # Colors, fonts, dark mode tokens
│   ├── layout.css      # Header, grid, responsive sidebar drawer
│   ├── components.css  # Buttons, option cards, pair tables, modal, toast
│   └── result.css      # Result scorecard, circular meter, review filters
├── js/
│   ├── config.js       # Central settings (marking, timer, feature flags)
│   ├── utils.js        # Score calculator, time formatting, theme & toast
│   ├── state.js        # State & localStorage auto-save/resume
│   ├── loader.js       # Loads data/tests.json & quiz JSON files
│   ├── timer.js        # Countdown timer engine
│   ├── renderer.js     # Renders normal & {en, hi} table questions
│   ├── palette.js      # Question palette & mobile drawer
│   ├── result.js       # Result dashboard & filterable review
│   └── app.js          # Main controller
└── data/
    ├── tests.json      # Registry of all tests
    └── day15.json      # Operation Prelims 2027 - Day 15 Test (40 Qs)
```

## How to Deploy on GitHub (`UPSC-Study/Test`)
1. Unzip this package and upload all files/folders directly to the root of your `main` branch (`github.com/UPSC-Study/Test`).
2. Go to **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**.
3. Open `https://upsc-study.github.io/Test/` — your live test portal is ready!

## How to Add a New Test (e.g., `day16.json`)
1. Put `day16.json` inside the `data/` folder.
2. Add one entry inside `data/tests.json`:
   ```json
   {
     "id": "operation_prelims_2027_day16",
     "file": "data/day16.json",
     "day": "Day 16",
     "title": "Your Day 16 Title",
     "subject": "Subject Name",
     "source": "Operation Prelims 2027",
     "questionsCount": 40,
     "durationMinutes": 48,
     "plan": "free"
   }
   ```
3. Commit and push — Day 16 automatically appears on your Home page!

## Direct Link to Any JSON File
You can also open any JSON file directly via URL:
- `test.html?test=operation_prelims_2027_day15&mode=exam`
- `test.html?test=operation_prelims_2027_day15&mode=instant`
- `test.html?file=day16.json&mode=exam` (works directly if `day16.json` is in the repo root!)
