# 🔥 Firebase Setup Guide

To use your POS system from anywhere (Internet Access), you need to set up a free database using Google Firebase.

## Step 1: Create a Project
1.  Go to [Firebase Console](https://console.firebase.google.com/).
2.  Click **"Add project"**.
3.  Enter a name (e.g., `FaisalDairyPOS`) and click **Continue**.
4.  Disable "Google Analytics" (not needed) and click **Create Project**.
5.  Wait for it to finish and click **Continue**.

## Step 2: Create Database
1.  In the left menu, click **Build** -> **Realtime Database**.
2.  Click **Create Database**.
3.  Choose a location (e.g., `Singapore` or `US`) -> **Next**.
4.  Select **Start in Test Mode** (important for now) -> **Enable**.
    *   *Note: This allows easy access. We can secure it later.*

## Step 3: Get Configuration Keys
1.  In the left menu, click the **Project Overview** (Gear Icon ⚙️) -> **Project settings**.
2.  Scroll down to "Your apps" section.
3.  Click the **Web** icon (`</>`).
4.  Enter a nickname (e.g., `WebPOS`) -> Click **Register app**.
5.  You will see a code block with `const firebaseConfig = { ... }`.

### ⚠️ ACTION REQUIRED
**Copy the `firebaseConfig` section and paste it in the chat.**

It looks like this:
```javascript
const firebaseConfig = {
  apiKey: "AIzaSyB...",
  authDomain: "...",
  databaseURL: "https://...",
  projectId: "...",
  storageBucket: "...",
  messagingSenderId: "...",
  appId: "..."
};
```
I need this information to connect your app to the cloud.

## Step 4: Hosting (Optional but Recommended)
Once the database is connected, we can upload your files to Netlify or Vercel so you don't need your laptop running. But let's get the database working first.
