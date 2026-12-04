# GCETTS Cricket 1st Year: Viewer app + Controller app

By Ulhas Mondal

One codebase, two Android APKs, one live Firebase database.

| | **Cricket Live** (viewer) | **Cricket Controller** |
|---|---|---|
| Logo | Colourful bat and stumps | Black broken stumps |
| Who uses it | Everyone | The scorer only (email + password) |
| Shows | Match list + **Score tab** (ground, batters with photos, bowler, this over, run rate) | Everything: Score, Scorecard, Balls, new match, edit teams, delete, photos |
| Can enter balls | No | Yes |
| PDF | Match score PDF | Match score PDF + individual player PDF |
| Live updates | Receives every ball instantly | Saves after every delivery (also wicket, undo, player change, end innings) |

If the controller loses signal, scoring continues and syncs automatically when it returns.

---

## STEP 1: Firebase (about 10 minutes, free Spark plan)

1. Go to https://console.firebase.google.com and click **Add project**. Analytics can stay off.
2. **Build > Firestore Database > Create database.** Choose production mode and a nearby region.
3. **Build > Authentication > Get started > Email/Password > Enable > Save.**
4. Still in Authentication, open **Users > Add user** and create the controller login (for example `scorer@yourcollege.com` plus a strong password). **Copy the User UID** shown in the table.
5. **Firestore Database > Rules.** Paste the whole of `firestore.rules`, replace `PASTE_CONTROLLER_UID_HERE` in BOTH places with the UID, then **Publish**. (Two controllers: `['uid1','uid2']`.)
6. Click the gear **Project settings > Your apps > Web (`</>`)**, register an app (any name), and copy the `firebaseConfig` values.
7. Open `src/firebase-config.js` and paste in `apiKey`, `authDomain`, `projectId` and `appId`.

## STEP 2: Put the project on GitHub

1. Create an empty repository on https://github.com/new (no README).
2. Unzip this project, open a terminal in the folder and run:

```bash
git init
git add .
git commit -m "Cricket scorer"
git branch -M main
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

## STEP 3: Get the two APKs

1. On GitHub open the **Actions** tab > **Build APKs**. It starts by itself after the push (about 5 to 8 minutes).
2. When it is green, open the run and scroll to **Artifacts**. Download `apk-viewer` and `apk-controller`. Each is a zip with the APK inside.
3. For permanent download links, run `git tag v1.0.0 && git push --tags`. The APKs then appear under **Releases**. Share the viewer link with students and keep the controller APK private.

If a run fails (red), open it, click the failed step and read the log.

## STEP 4: Install and first use

1. Copy the APK to the phone. Allow "Install unknown apps" when asked.
2. **Controller app:** sign in with the email and password from Step 1.4. Tap **New match**, enter teams and players, then score.
3. **Photos:** Scorecard tab > **Player photo**: choose the player > Upload photo. It appears on every viewer phone.
4. **Viewer app:** open it and tap the live match. It updates by itself.
5. Test with two phones before match day. Score a ball on the controller and check it appears on the viewer within a second or two.

## Test in a browser first (optional, needs Node 20+)

```bash
npm install
npm run preview:viewer       # or preview:controller
```

## How it works

- Firestore collection `matches`: one document per match with teams, players and every delivery.
- Firestore collection `photos`: one small document per match with 96 px player photos.
- Only the UID(s) in `firestore.rules` can write. Viewers can only read.
- PDFs inside the Android app open the share sheet (Save to Files, Drive, WhatsApp), because Android WebView cannot download them directly.

## Website for iPhone, iPad and PC

The viewer app also runs as a website (Score, Scorecard, Balls, live updates, Score PDF), built and published automatically by `.github/workflows/deploy-web.yml`.

1. Repo must be **Public** (GitHub Pages is free only for public repos).
2. GitHub repo > **Settings > Pages > Build and deployment > Source: GitHub Actions**.
3. Push (or run **Actions > Deploy website > Run workflow**). When green, the link is `https://<your-username>.github.io/<repo-name>/`.
4. Share that link. iPhone: Safari > Share > **Add to Home Screen** gives an app-style icon with your logo. Android Chrome: menu > **Install app**. PC: just open the link.

The home page also shows a **Download Android app (APK)** button (hidden on iPhone/iPad). The deploy workflow builds the viewer APK and publishes it next to the site as `Cricket-viewer.apk`, so the button always gives the latest version. The first deploy takes about 6 to 8 minutes because it builds the APK.

The website has no login and no editing, the same as the viewer app. The controller stays Android-only.

## Saved teams (controller)

When you tap **Start match** (or **Save changes**) the app saves each team's name and player list. Next time, in **New match**, pick the team chip under the team name, or just type the same name, and the players fill in by themselves. Edit the list first and it is saved again. Remove a saved team from the **Saved teams** card on the home screen. Teams are stored in Firestore (`teams`), so they stay when you update or reinstall the app and are shared by every controller login. Add the `teams` block from `firestore.rules` in the Firebase console and Publish.

## Customising

- Branding text: header in `src/app.js` (search `GCETTS`), footer in `src/index.html`, splash text in `tools/make_icons.py`. Launcher names (GCETTS Cricket / GCETTS Scorer) and package IDs: `scripts/build.mjs`.
- Viewer tabs: `VIEWER_TABS` at the top of `src/app.js`. Now `['score','card','balls']` (Score, Scorecard with player photos, ball-by-ball); remove any you do not want viewers to see. Viewers never get photo upload or the player PDF.
- More scorers: Firebase Authentication > Add user for each, then add every UID to both lists in `firestore.rules` and Publish. One shared login also works on any number of phones.
- Logos: replace the files in `assets/`, run `pip install pillow && python3 tools/make_icons.py`, and commit the updated `icons/` folder.
- Players are matched to photos by their position in the team list, so do not reorder players after uploading photos.
- The Firestore free quota is 50k reads a day. Very large audiences may need the Blaze plan.
- The APKs are debug-signed, which is fine for sideloading. Play Store needs a release keystore.

## Logo licence note

The two source logos in `assets/` are watermarked stock images (PngTree and Alamy). Buy or replace them with licensed versions before publishing the apps widely.
