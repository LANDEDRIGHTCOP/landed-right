# Landed Right

*You've landed in the right place to find what you need, and get it all sorted.*

Part-time jobs, rooms to rent, buy & sell, free stuff and a resume maker for students and newcomers.
Launching in **Melbourne**. Live at https://landed-right.com

## How it works

- **Static site** in `src/`, bundled by `npm run build` into `dist/`, hosted on Netlify (`netlify.toml`).
- **Firebase** for accounts (email/password and Google), the database (Firestore) and photos (Storage).
- **Security rules** in `firestore.rules` and `storage.rules` decide who can read and write what:
  - Anyone can browse live listings.
  - Signed-in users with a verified email can post, see contact details and request free items.
  - Jobs and rooms start as *pending* and go live when an admin approves them on `#admin`.
  - Items and free stuff go live straight away. Anyone signed in can report a listing.
  - Admins are users with a document in the `admins` collection whose ID is their user ID.

## Firebase setup (one time)

1. In the [Firebase console](https://console.firebase.google.com), create a project.
2. **Authentication**: enable *Email/Password* and *Google*. Under *Settings > Authorized domains*, add `landed-right.com`.
3. **Firestore Database**: create it in production mode, location `australia-southeast2` (Melbourne).
4. **Storage**: upgrade to the Blaze plan (needed for Storage; set a budget alert), then create the bucket in the same location.
5. **Rules**: paste `firestore.rules` into *Firestore > Rules* and `storage.rules` into *Storage > Rules*, then publish both.
6. **Web app**: *Project settings > Your apps > Web*. Copy the `firebaseConfig` values into `src/firebase-config.js`.
7. **Admin**: sign up on the site, copy your user ID from *Authentication > Users*, and in Firestore create a
   document in the `admins` collection with that ID (any field, for example `role: "admin"`).

## Local development

```bash
npm install
npm run build
```

With the placeholder `demo-` config, the site connects to the Firebase emulators when opened on `localhost`:

```bash
npx firebase-tools@14 emulators:start --project demo-landed-right --only auth,firestore,storage
```

```bash
cd dist && python3 -m http.server 5173 --bind 127.0.0.1
```
