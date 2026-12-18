# Setup: Google Sheet sync (one-time, ~10 minutes)

This app works 100% offline without doing any of this. Do this whenever you
want results to sync to a Google Sheet automatically when you have internet.

## 1. Create the Google Sheet

1. Go to [sheets.google.com](https://sheets.google.com) and create a new blank sheet.
2. Name it something like "KUSC Match Stats".
3. You don't need to create any tabs — the script creates "Matches" and
   "Events" automatically the first time it runs.

## 2. Add the script

1. In the Sheet, go to **Extensions → Apps Script**.
2. Delete any placeholder code in the editor.
3. Open `apps_script/Code.gs` from this project, copy its entire contents,
   and paste it into the Apps Script editor.
4. At the top of the script, change this line:
   ```js
   var SECRET = 'PASTE_YOUR_SECRET_HERE';
   ```
   to any password-like string you make up, e.g. `'kusc-2026-xk91'`. Keep it
   secret — anyone with it could write to your sheet.
5. Click the **Save** (disk) icon.

## 3. Deploy it as a web app

1. Click **Deploy → New deployment**.
2. Click the gear icon next to "Select type" and choose **Web app**.
3. Fill in:
   - Description: anything, e.g. "Match stats sync"
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Click **Deploy**.
5. Google will ask you to authorize the script — click through the consent
   screens (it will warn the app is unverified; click **Advanced → Go to
   (your project name) → Allow**, since it's your own script).
6. Copy the **Web app URL** it gives you (ends in `/exec`).

## 4. Configure the app

1. Open `src/config.ts` in this project.
2. Paste the web app URL into `SCRIPT_URL` and the secret you chose into
   `SECRET`:
   ```ts
   export const SCRIPT_URL = 'https://script.google.com/macros/s/XXXX/exec';
   export const SECRET = 'kusc-2026-xk91';
   ```
3. Rebuild the app (see the main instructions for build commands).

That's it. Whenever the phone has internet, the app will silently push any
new or changed matches/events to the two tabs ("Matches" and "Events") in
your Sheet, upserting by id.

## 5. Getting an Excel file

At any point, open the Google Sheet and go to **File → Download → Microsoft
Excel (.xlsx)**. That downloads both tabs as a single `.xlsx` file.

## Redeploying the script after an edit

If you ever change `Code.gs` later, you need to redeploy for the change to
take effect: **Deploy → Manage deployments → pick the deployment → pencil
icon → Version: New version → Deploy**. The URL stays the same.
