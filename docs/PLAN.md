# Tabata: plan

What's being built, in order. Tick an item only when it is done and seen on screen (web + desktop + iPhone, light + dark).

## Owner inbox (every ask lands here first)

- [x] 2026-12-12 Exercise preview while training: a looping clip or picture of the exercise and a how-to in the
      routine's own language (the current exercise while working, the next one while resting).
- [x] 2026-12-12 Desktop: another app opens a routine with one link (`tabata://routine/<id>?start=1`), and a finished
      routine reports back (`doneUrl`), so the app that started it can tick it off.
- [x] 2026-12-12 Workout calendar and "open each morning": moved out of Tabata by the owner the same day. They belong
      in the planning app, which opens Tabata for the workout itself. Tabata stays a timer.
- [ ] 2026-12-13 Accounts, sync and Claude. Sign in, trainings synced on every device (web, Mac, iPhone, later iPad),
      fully editable trainings with pictures, share by link (private / link / public), and an MCP so Claude can
      sign in and add or edit trainings. Kept minimal. Broken into steps below.
- [ ] 2026-12-13 Workout calendar (re-ask: on 2026-12-12 it was moved out to the planning app; asked again today with
      sync). Owner chose 2026-12-13: Tabata keeps every finished workout, synced, with a simple month view; the
      planning app reads it through the MCP. Built in step 4 (`sessions`) and step 6.
- [ ] 2026-12-16 A real training app, with Tabata as its coach: a weekly morning program (face, neck, back, legs;
      kettlebell at home or the gym?), every exercise with a clip or GIF and a link to the original video, which
      you can pause; find more good trainings and build the program "as a coach". Sources so far: two reels
      (`~/Downloads/transcripts/bludov.era-DhBXSHsOnh5.md`, `truthfultraining-DhBrA_SiFGu.md`), posture-notes
      Part II (morning) + Part III (kettlebell days).
  - [ ] Exercise media the AFF notes way: a silent 480 px looping clip cut with ffmpeg, plus `source: { yt, t,
        credit }` that opens the original at that second; a GIF works too. Goes into the library `Exercise`.
  - [ ] The week as trainings in the library (draft in chat 2026-12-16, waiting on the owner's answers).
  - [ ] Research: more exercises with good free videos (legs, back, neck), checked against sources, like posture-notes.

- [ ] 2026-12-17 Coach answers and new asks (one message, split):
  - [ ] Program: 20–30 min every morning, hard. Goals: strong back, posture, neck, no slouch, no forward head; lean
        with a trained core. Adjustable kettlebell 14–40 lb, a gym in the building, plays tennis and snowboards; maybe a
        jump rope or a 30 min treadmill walk on some days.
  - [ ] Bring in the owner's past workouts as trainings: the Halo / Swing / Snatch / Goblet squat / Cross-body row
        circuit (`~/Documents/training.txt`, 40/20 × 5 × 3–4, 45–60 s between rounds) and others the owner names.
  - [ ] "Подборки тренировок" (by ear: collections of trainings) to group them.
  - [ ] The desktop app on the Mac doesn't show the new version: put the newest build on the Mac.
  - [ ] A gallery of my trainings and tracking how often I train, like Language Memory's home (streak, this week as
        seven circles, total days, best streak) and its phone and watch design (`language-memory/docs/DESIGN.md`).
  - [ ] Check: Joe Rogan's kettlebell advice; does gua sha help the face shape and jaw; jaw tension (clenching).
  - [ ] Works on the phone in the gym: check the whole flow at phone size.

- [ ] 2026-12-17 Owner's idea: one central app "Vekaev" instead of many (extend Language Memory: its design system,
      sign-in, sync, MCP, auto-update; a monorepo with a folder per sub-app; Tabata and Prelude inside). Asked "what do
      you think". Answered in chat; decision is in "Waiting on you" 5. Until decided, no Firebase work starts here.

- [x] 2026-12-17 Owner's brain research (artifact "Разогретый мозг: ресерч", 2026-12-13) read for what it says
      about sport; the week now has what it asks for: cardio with a raised pulse (Tue intervals, Thu incline walk,
      plus tennis or snowboarding as the third and the "open skill"), strength on three days (it asks for two), a
      light day. Not in the app, told in chat: train before the hard thinking, sleep, a walk without the phone.

## Build steps for "Accounts, sync and Claude"

Each step ships on its own and is checked on screen before the next.

1. [x] **Model without repeats.** (2026-12-13: repeats and run folding live, seen on web in light and dark; your full
   morning routine went from 33 lines to 22 with the same 17:46. Library types in `src/lib/library.ts`; their storage
   comes with step 2.) An *exercise* (title, how-to, pictures or a clip) lives once in your library. A
   *training* is a list of blocks; a block points to an exercise and says work / rest / how many times, plus a small
   note for this use ("left side", "week 3: 3 kg heavier"). "Nod hold 1/10 … 10/10" becomes one block × 10. Old
   routine links and files still open (converted on the fly).
2. **New home screen.** Big cards of trainings (cover picture, name, length, exercise count). Tap → a drawer from the
   right with the preview (blocks, total time, Start). Edit → the edit screen.
3. **Edit screen.** Name, cover, blocks (add from library or new, reorder by drag, repeat count, work/rest, note),
   duplicate a training, "make a variation" (copy that remembers its parent).
4. **Sign in + sync (Firebase, free plan).** Sign in with Google and email link now; Apple once there is a paid Apple developer account (Apple requires it for its sign-in). Firestore holds `users/{uid}`,
   `exercises`, `trainings`, `sessions` (finished workouts); offline first, syncs when online. Pictures: see "Waiting on you" 2. Without signing in the app works as today (local only); first sign-in uploads what's local.
5. **Sharing.** Each training: private / anyone with the link / public. A shared link opens a read-only preview with
   "Add to my trainings" (a copy that links back to the original).
6. **Claude (MCP).** A remote MCP server on the same site (`/mcp`), signed in with OAuth, so Claude on the Mac, the
   web and the iPhone app can reach it. Tools: list / get / create / update trainings and exercises, attach a
   picture by URL, share, list finished workouts. Changes go plan → preview → apply, like the Prelude MCP. Also a
   short `/llms.txt` with the data model.
7. **iPhone and background.** A browser tab on iPhone stops the sound when locked, so: the same app wrapped as a real
   iPhone app (Capacitor) with background audio for the cues, local notifications at each switch, screen kept on.
   Installed with the free-account flow (`/iphone`). Owner chose Capacitor 2026-12-13. The web version stays for any phone, foreground only.
8. **Kettlebell trainings.** Import the owner's kettlebell days (posture-notes strength days and any others the owner
   gives) as trainings through the MCP, to prove step 6 end to end.

## Waiting on you

1. Publish a new desktop release with previews and routine links (public download)? Recommended: yes, after a week
   of use on the owner's Mac.
2. Where pictures and GIFs live, with no card on file (owner, 2026-12-13: no Firebase Blaze, wants a free service,
   asked about Cloudflare). Recommended: Firebase free plan (Spark) for sign-in, data and sync; pictures in Vercel
   Blob (free on Hobby: 1 GB stored, 10 GB served a month, no overage charges) through the same Vercel site that
   hosts the MCP; a GIF is turned into a small looping video in the browser before upload.

4. Coach questions (2026-12-16): kettlebell weight(s) at home; minutes per morning; what matters most (neck pain,
   look, strength, legs); any pain now. Recommended defaults: 16 kg, 20 min, neck + back first.

5. Where trainings live (2026-12-17): inside Language Memory as the first module of a "Vekaev" app (it already has
   Google sign-in, per-account cloud, a remote MCP, iPhone + watch + widgets), with this web Tabata kept as the plain
   public timer? Recommended: yes; Prelude stays its own app for now. That replaces steps 4–7 above (no Firebase).

## Owner decides later

- iPad layout beyond the phone/desktop ones (side-by-side library and editor).
- Apple Watch, Live Activity on the lock screen.
