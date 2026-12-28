# Password recovery

- `/forgot-password` requests an email through Firebase Authentication. The inbox screen gives the same message for known and unknown addresses.
- `/reset-password` receives Firebase email links. It checks the one-time code before showing the form. Reopening the original email link is necessary after a refresh, since the app removes the code from the address bar and keeps it in memory only.
- `/login` is the destination after a successful reset. The reset form does not start a session.

## Connecting the email link

Firebase sends users to its hosted form by default. After deploying the routes, set **Authentication → Templates → Customize action URL** to the app’s full HTTPS address ending in `/reset-password`. The setting is shared by all account email templates. The app forwards other recognized email actions to the project's Firebase-hosted handler. [Firebase email action handlers](https://firebase.google.com/docs/auth/custom-email-handler)

The Hosting rules in `firebase.json` serve deep links and set the referrer and cache policies for the reset page. A deployment alone does not change the Firebase email templates.

## Local verification

Run `npm run check` for validation, link parsing and drawing checks. Use an isolated Firebase Auth emulator or local test double for interactive recovery tests. The development settings point to the live project. Never paste real email links into tests, logs or screenshots.
