# 🧩 Little Learner

A local web app for practicing reading, typing and math. It is built for one or more kids aged 3–10.

- **Left half:** a paragraph is read aloud, then fades. The child types it letter by letter.
  - Each correct letter becomes solid.
  - A wrong letter flashes red with a "bonk" sound, and the faded correct letter shows again.
  - Each finished word is read aloud. Clicking any word reads it; holding a word spells it.
  - Capital letters and punctuation are taught according to the settings.
- **Math mode:** a configurable set of 10 questions, such as `2 + 3 = ?` or `2 + ? + 4 = 9`, with dot and number-line helpers.
- **Right half:** a jigsaw puzzle. Every finished word (or right answer) earns one piece to drag into place.
- **👗 Dress Up:** a dress-up game with 12 code-drawn dolls, each with her own face, body and signature outfit. Every item fits every doll. It opens each day once the child finishes one reading and one math session. Kids pick hair, dresses, tops and skirts, shoes, crowns, extras and places, recolor each item, try 🎲 Surprise me, and save looks to a gallery. Everything is free. Parents can hide the game, turn off the unlock rule or set a daily time limit for each child (⚙ Parents → 🎮 Games).
- **♟️ Chess:** a complete beginner course with Olive the owl, from "this is a square" to a first real game.
  - 39 numbered lessons in 6 units. Any lesson can be opened, and the big button continues where the child left off.
  - Children learn by moving pieces: arrows show the move, and Olive explains why. After every few lessons there is a practice. Missed questions come back, and Olive suggests which lesson to repeat.
  - Real games against four opponents (🐌 🐰 🦊 🐉), with hints, warnings before big mistakes and take-backs. An unfinished game is saved.
  - Everything is read aloud, with a mute button. It uses no AI and needs no API key.

Everything runs on your Mac: Node + SQLite, with no containers. Speech uses macOS's built-in `say` voices.

## Run it

```bash
./run.sh
```

The first run does all the setup:
- checks for Node.js 20.19+ (installs it with nvm or Homebrew if missing)
- installs packages
- creates `.env` and asks for your Anthropic API key (optional)
- builds the app, starts it, and opens your browser

Later runs just start the app. Stop it with **Ctrl+C**.

Other modes:
- `./run.sh --dev`: development mode with auto-reload
- `NO_OPEN=1 ./run.sh`: start without opening the browser
- `npm test`: run the tests

### On a phone or tablet
When the app starts, the terminal prints a 📱 link (e.g. `http://192.168.1.20:5173`) and a QR code. The phone must be on the **same Wi-Fi** as the Mac. The same QR code is under ⚙ Parents → 📱 Phone.

- **Speech:** it uses the Mac's voices and plays on the phone.
- **Typing:** on a phone, kids type on the app's own on-screen keyboard.
- **Puzzle:** use the 📖 Story / 🧩 Puzzle switch at the bottom.
- **Firewall:** the first time, macOS may ask whether "node" can accept incoming connections. Click **Allow**.
- **Turning it off:** set `LAN_ACCESS=False` in `.env` to make the app reachable only from the Mac.

## Settings in `.env`
| Setting | What it does |
|---|---|
| `ANTHROPIC_API_KEY` | Needed only for AI-written stories |
| `MODEL_CLAUDE_..._=True` | Which Claude model writes stories. Set exactly one to `True` (Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5). Add a `MODEL_...` line to try a model that isn't listed. |
| `LAN_ACCESS` | `True` lets phones on your Wi-Fi open the app |
| `PORT` | Defaults to 5173 |

Restart `./run.sh` after editing `.env`.

## First steps
1. Open http://localhost:5173 and click **Add a child** (name, age 3–10, avatar). Age sets sensible defaults.
2. Five starter stories are included. Use **➕ New story** to have Claude write one, or paste your own.
3. Click **⚙** (top right) for the parent area:
   - reading and voice settings
   - the math question mix
   - puzzle difficulty and your own photos
   - games: show or hide Dress Up, unlock it only after reading and math, and a daily time limit
   - chess: show or hide it, learning-first lock, daily time limit, voice and sounds, lesson order, practice length and pass mark, hints, opponent, starting lesson, results and reset
   - the text library
   - progress stats
   - a parent PIN

## Using a Siri voice
Choose **System voice** in the parent area's Reading tab. It uses the voice set in **System Settings → Accessibility → Spoken Content → System voice**. Pick a Siri voice there.

macOS does not expose Siri voices by name to `say -v`, so they can't appear in the voice list. Other installed English voices (Samantha, Daniel, etc.) are listed. Audio clips are cached in `data/tts-cache/`, so repeated words play instantly.

## AI stories
These need `ANTHROPIC_API_KEY` in `.env`. The model is chosen in `.env` (see above). Haiku 5.5 is the cheapest choice and plenty for short kids' paragraphs.

Story prompts take into account:
- age, sentence count, longest word length and topics
- sight words
- the child's name
- the words the child has missed recently (**🎯 Practice tricky words**)

## Data
Everything lives in `data/`:
- `app.db`: the SQLite database with profiles, texts, sessions, every keystroke result and finished puzzles, and chess progress
- `images/`: uploaded photos
- `tts-cache/`

Back up that folder to keep progress. Delete `data/app.db` to start over.
