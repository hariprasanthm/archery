# ArcheryVerse — How to Run & Deploy

This guide takes you from the zip file to a running archery learning app. Pick the option that fits:

| Option | Best for | Works when your computer is off? | Difficulty |
|---|---|---|---|
| **A. Run on your computer** | Trying it out, daily use at home | No | ⭐ Easy |
| **B. Use it on your phone (same Wi-Fi)** | Phone at home | No | ⭐ Easy |
| **C. Use it anywhere with ngrok** | Phone anywhere, install as an app, push notifications | No | ⭐⭐ Medium |
| **D. Cloud hosting (Render + MongoDB Atlas)** | Always-on, share with friends | **Yes** | ⭐⭐⭐ Advanced |
| **E. Docker** | Your own server / VPS | Yes | ⭐⭐⭐ Advanced |

---

## Before you start

Install **Node.js 20 or newer** (the "LTS" version) from **https://nodejs.org**. That's the only thing you need to install.

> 💾 The first start downloads a database engine (~600 MB, one time only). Use a good connection.

---

## A. Run on your computer

1. **Unzip** the file somewhere easy, e.g. `Documents\ArcheryVerse`.
2. Start it:
   - **Windows:** double-click **`start-windows.bat`**.
   - **macOS / Linux:** open a terminal in the folder and run `bash start-mac-linux.sh`.
3. The first time, it installs and builds everything automatically (a few minutes). Then your browser opens **http://localhost:4000**.
4. Click **Create an account** and start your first lesson.

**Keep the window open** while you use the app; closing it stops the app. Next time, just double-click the start file again — your progress is saved.

<details>
<summary>Prefer typing commands?</summary>

```bash
npm run setup     # first time only: install, create config, build
npm start         # run → http://localhost:4000
```
</details>

### Where is my data?

Everything (accounts, progress, streaks) is stored in **`server/.data/`**. **To back up**, stop the app and copy that folder somewhere safe. To move to a new computer, copy it into the same place in the new install.

---

## B. Use it on your phone (same Wi-Fi)

1. Start the app on your computer (option A).
2. Find your computer's local address:
   - **Windows:** open Command Prompt, run `ipconfig`, and look for **IPv4 Address** under *Wi-Fi* (e.g. `192.168.1.25`).
   - **macOS:** System Settings → Wi-Fi → Details → IP address.
3. On your phone (connected to the **same Wi-Fi**), open **`http://<that address>:4000`**, e.g. `http://192.168.1.25:4000`.
4. If Windows asks whether to allow Node.js through the firewall, choose **Allow** (private networks).

Limits: works only on that Wi-Fi; "install to home screen" and push notifications need HTTPS (options C/D).

---

## C. Use it anywhere with ngrok (free)

ngrok gives your computer a secure public **https://** address, so your phone works on mobile data too — and you can install it as an app.

1. Create a free account at **https://ngrok.com** and install ngrok.
2. Connect it once (copy the command from your ngrok dashboard):
   ```bash
   ngrok config add-authtoken <YOUR_TOKEN>
   ```
3. In the ngrok dashboard → **Domains**, claim your **free static domain** (e.g. `my-archery.ngrok-free.app`) so the address never changes.
4. Start ArcheryVerse (option A), then in a second terminal:
   ```bash
   ngrok http --url=my-archery.ngrok-free.app 4000
   ```
5. Open **https://my-archery.ngrok-free.app** on any device. (The free plan shows a one-time "You are about to visit" page — click *Visit Site*.)
6. On your phone: browser menu → **Add to Home screen** to install it like an app. Turn on push notifications in **Profile & Settings**.

⚠️ This makes the app reachable from the internet — anyone with the address can create an account. Keep the address private, and your computer must stay on for it to work.

---

## D. Cloud hosting — always on (Render + MongoDB Atlas)

### 1. Free database — MongoDB Atlas
1. Sign up at **https://www.mongodb.com/atlas** → create a **free (M0) cluster**.
2. **Database Access** → add a database user with a strong password.
3. **Network Access** → *Allow access from anywhere* (`0.0.0.0/0`) so the host can connect.
4. **Connect → Drivers** → copy the connection string, e.g.
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/archeryverse`

### 2. Put the code on GitHub
Create a **private** repository and upload this folder (GitHub Desktop is the easiest way).

### 3. Web service — Render
1. Sign up at **https://render.com** → **New → Web Service** → connect your repository.
2. Settings:
   - **Runtime:** Node
   - **Build command:** `npm ci --include=dev && npm run build --workspace client`
   - **Start command:** `npm start`
3. **Environment variables:**

   | Key | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `MONGODB_URI` | your Atlas connection string |
   | `JWT_SECRET` | a long random string (64+ characters — e.g. from a password generator) |
   | `HTTPS_ONLY` | `true` |
   | `CLIENT_ORIGIN` | your Render address, e.g. `https://archeryverse.onrender.com` |
   | `MONGOMS_DISABLE_POSTINSTALL` | `1` |
   | `ADMIN_EMAILS` | your email (optional — lets you trigger official-data sync) |

4. **Create Web Service**. After the build, open your `https://….onrender.com` address.

**Free-tier note:** Render's free plan sleeps after ~15 minutes without visitors (first visit then takes ~30–60 s), and daily reminders don't run while it sleeps. A paid "Starter" instance stays awake. Other hosts that run Node apps (Railway, Fly.io, a VPS) work the same way: build command, start command, and the environment variables above.

**Moving your existing progress to Atlas** (optional): with the app running locally, install the MongoDB Database Tools and run
`mongodump --uri "mongodb://127.0.0.1:27027/archeryverse" --out backup` then
`mongorestore --uri "<your Atlas string>" backup`.

---

## E. Docker (your own server)

```bash
export JWT_SECRET="$(openssl rand -hex 48)"
docker compose up -d --build
```
The app runs on port **4000** with MongoDB 7 in a separate container (data kept in a Docker volume). Put it behind a reverse proxy with HTTPS (e.g. Caddy or Nginx) and set `HTTPS_ONLY=true`.

---

## Configuration reference (`server/.env`)

| Setting | What it does |
|---|---|
| `PORT` | Port to run on (default `4000`). |
| `MONGODB_URI` | Empty = built-in database saved in `server/.data`. Set it to use MongoDB Atlas or your own MongoDB. |
| `JWT_SECRET` | Secret that signs logins. **Must be long and random** — `npm run setup` creates one for you. Changing it signs everyone out. |
| `HTTPS_ONLY` | `true` only when served over https (cloud, ngrok-only). Leave `false` for Wi-Fi use via `http://`. |
| `ADMIN_EMAILS` | Emails that become admins **when they register** (can trigger the official-data sync). |
| `AI_PROVIDER` / `ANTHROPIC_API_KEY` / `AI_MODEL` | AI mentor. `local` = offline library answers (free). `anthropic` + an API key from **console.anthropic.com** = full AI answers (billed to that account). |
| `SYNC_ENABLED` / `SYNC_CRON` | Daily synchronisation with official World Archery sources (default 03:15 UTC). |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Push-notification keys. Leave empty to auto-generate (stored in `server/.data`). Set them on cloud hosts so push keeps working after redeploys. |

After changing `server/.env`, restart the app.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `node is not recognized` | Install Node.js from nodejs.org, then reopen the window. |
| Stuck on "Downloading MongoDB" | First start only — wait for the ~600 MB download. Check your internet connection. |
| `EADDRINUSE: port 4000` | The app is already running (check other windows), or set `PORT=4001` in `server/.env`. |
| Phone can't open the Wi-Fi address | Same Wi-Fi? Allow Node.js through the firewall; guest networks often block devices from seeing each other. |
| Blank page on phone over `http://` | Make sure `HTTPS_ONLY=false` in `server/.env`, then restart. |
| Forgot password | No email is set up. Ask the person running the app to create a new account for you, or use option D with your own database tools. |
| Mentor says "offline library mode" | Expected without an API key — see `AI_PROVIDER` above. |

---

*Rules content in ArcheryVerse is educational, not an official ruling — confirm competition-critical rules in the current official World Archery rulebook and national federation circulars. Health and fitness content is general information, not medical advice.*
