# NoteFlix – React + Firebase + Vercel (no build step)
React runs from a CDN, so there is nothing to build – Vercel just serves the files.

## 1. Firebase (console.firebase.google.com)
1. Create a project → **Build → Authentication → Sign-in method → Google → Enable**.
2. **Firestore Database → Create database** (production mode), then paste `firestore.rules` in the Rules tab → Publish.
3. **Project settings → Your apps → Web (</>)** → copy the config into `config.js`.
4. Put your owner Google email(s) in `config.js` **and** in `firestore.rules` (the rules are what actually enforce it).

## Upstash Blob (file storage)
console.upstash.com → Blob → create a bucket with **public** visibility → copy its token.

## 2. Vercel
Push this folder to GitHub → vercel.com → **Add New Project** → import it → Deploy (Framework: *Other*, no build command).
Or run `npx vercel` in this folder.

Before deploying, add these in Project → Settings → Environment Variables (redeploy if you add them later):
- `UPSTASH_BLOB_TOKEN` – the bucket token (never put it in config.js or GitHub)
- `FIREBASE_PROJECT_ID` – same as `projectId` in config.js
- `ADMIN_EMAILS` – your owner email(s), comma separated

## 3. Final step
Firebase → Authentication → Settings → **Authorized domains** → add your `*.vercel.app` domain (and custom domain). Without this, Google login fails.

## Using it
- Log in with an admin account → **⬆ Upload** → drop files or a whole folder. Sorting is read from the path/name
  (e.g. `pyq/1st-year/Math-1/2022-odd.pdf`, `Physics Unit 3.pdf`). Fix anything highlighted, then upload.
- **⚙ Customize** edits title, colours, sections, years and subjects live (stored in Firestore).

## What's stored per student (Firestore `users/{uid}`)
Name, email, photo, last login, bookmarks, recently opened files and their chosen colour grade / effects.
Students can only read/write their own record; admins can read all (Admin → Users).

## Admin settings
- **General** – title, footer, reset icon positions · **Look & effects** – default colour grade (or custom colours) and default effects
- **Sections** – categories, years, subjects · **Users** – who signed in · **Admins** (owner only) – add/remove admin emails
- **✎ Arrange** – drag the home icons where you want them.
