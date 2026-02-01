# 🗄️ Step 4: Create Database & Get Keys

You are doing great! Now we need to create the database and get the connection code.

## Part A: Create Database
1.  On the **Left Menu**, click **Build** to expand it.
2.  Click **Realtime Database**.
3.  Click the button **Create Database**.
4.  **Database Options**:
    *   Location: Leave as default (United States is fine). Click **Next**.
    *   **Security Rules**: Select **Start in Test mode**. (This is important!).
    *   Click **Enable**.

## Part B: Get Connection Code
1.  After the database is created, look at the top of the Left Menu again.
2.  Click the **Project Overview** (or the Gear ⚙️ icon next to it -> **Project settings**).
3.  Scroll down to the bottom where it says **"Your apps"**.
4.  Click the **Web Icon** (it looks like `</>`).
5.  **Register App**:
    *   App nickname: `POS Web`.
    *   Click **Register app**.
6.  **Copy the Code**:
    *   You will see a block of code with `firebaseConfig`.
    *   **COPY THAT ENTIRE BLOCK** and paste it here in the chat.

It will look like this:
```javascript
const firebaseConfig = {
  apiKey: "AIzaSy...",
  authDomain: "...",
  databaseURL: "...",
  // ...
};
```
I am waiting for this code!
