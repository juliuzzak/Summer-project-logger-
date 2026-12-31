# Putting Hitų kova on muzikinis-zaidimas.getlumous.com

On your own website the game plays the songs from YouTube **inside the game**. Nobody has to open YouTube.
(On claude.ai that is impossible: the claude.ai page sandbox blocks other sites' players.)

You need:

- A server, with SSH access and `sudo`: the free Oracle VM that runs kainuseklys, or a new free one ([Appendix D](#appendix-d-a-new-free-oracle-vm) shows how to create it).
- Access to the DNS settings of getlumous.com: the place where `kainuseklys` is set up.
- About 20–30 minutes.

Every command below is followed by what it does and what to look for in its output.
Commands that start with `sudo` run as the administrator (root); everything else runs as your normal user.

---

## 0. The big picture (read this once)

```
 phone / laptop / TV browser
   │
   │ 1. "Where is muzikinis-zaidimas.getlumous.com?"  ──►  DNS answers: "at <your server's IP>"
   │
   │ 2. Request to that IP, with the header  Host: muzikinis-zaidimas.getlumous.com
   │    ──►  Nginx on your server reads the Host name, picks this site's "server block"
   │         and sends the game: ~200 KB of files, ~60 KB after compression
   │
   │ 3. The game runs inside the browser. The songs stream straight from YouTube
   ▼    (Google's servers) to the player's device. They never pass through your server.

 Kova telefonais (the big screen + up to 6 phones):
   │ 4. Every screen keeps one connection open to  /api/…  ──►  Nginx hands it to the small
   ▼    "rooms server" on the same machine (127.0.0.1:8787), which passes answers and scores between them
```

Four things follow from this picture:

- **Your existing free VM is enough.**
  - The game is static files plus one small program, the rooms server for **Kova telefonais** (Python, about 21 MB of memory, measured). No database.
  - Nginx needs a few MB of memory to serve the files.
  - A party of 50 people downloads about 3 MB from your server in total. After that, their browsers keep the files.
- **Why the phone battle needs a program on the server.** Browsers cannot reach each other directly, so the TV and the phones all talk to one meeting point:
  - Each screen asks "anything new?" again and again. The server holds the question until something happens (4 seconds at most) and then answers. This is called *long polling*. A dead connection is noticed within seconds, because an answer is always due.
  - A phone sends its answer as an ordinary short request.
  - Rooms live only in memory. Nothing is written to disk. When the program is restarted, the big screen asks for its old room back and the phones follow, so a game survives a restart of a few seconds.
- **One server can host many sites.** This is called *virtual hosting*: Nginx tells the sites apart by the `Host` name in each request.
  - kainuseklys.getlumous.com keeps working untouched, because you only **add** a new file and never edit its config.
- **The address must be a real website (http/https).** YouTube's player refuses to work without knowing which site embeds it. Step 4 makes sure the browser tells it.

---

## 1. Look at the server first (these commands only read, they change nothing)

```bash
cat /etc/os-release
sudo ss -ltnp
free -h
df -h /
ls /etc/nginx/sites-enabled/ /etc/nginx/conf.d/ 2>/dev/null
```

- **`cat /etc/os-release`** prints which Linux this is.
  - `ID=ubuntu` (or `debian`): follow this guide exactly as written.
  - `ID="ol"` (Oracle Linux): use the right-hand column of the table below.
- **`sudo ss -ltnp`**: `ss` is "socket statistics". `-l` shows only listening sockets, `-t` only TCP, `-n` prints numbers (`:80` instead of `http`), and `-p` names the program (that part needs sudo).
  Look at the lines ending in `:80` and `:443`. The name inside `users:(("…"))` is **the program that answers web requests**, and it decides your path:

  | You see on :80 / :443 | Meaning | Follow |
  |---|---|---|
  | `nginx` | Nginx serves the websites | steps 2–6 |
  | `apache2` or `httpd` | Apache serves them | steps 2–3, then [Appendix A](#appendix-a-the-server-runs-apache), then 5–6 |
  | `docker-proxy` | the websites run in Docker containers; see which with `sudo docker ps` | steps 2–3, then [Appendix B](#appendix-b-the-websites-run-in-docker) |
  | `caddy` | Caddy serves them | steps 2–3, then [Appendix C](#appendix-c-caddy-or-any-other-web-server) |
  | nothing | no web server yet | `sudo apt install -y nginx`, then steps 2–6 |

- **`free -h`** shows memory (`-h` = human-readable sizes). Look at the `available` column: even 100 MB is plenty for this site.
- **`df -h /`** shows free disk space on the main disk. The game takes less than 1 MB.
- **`ls …`** lists the site configs Nginx loads. The kainuseklys config is probably there. `2>/dev/null` hides the "no such directory" error for whichever of the two folders does not exist.
  To see which domain each file answers for: `grep -R server_name /etc/nginx/sites-enabled/ /etc/nginx/conf.d/`

| | Ubuntu / Debian | Oracle Linux (commands not tested by me) |
|---|---|---|
| Install programs | `sudo apt install -y …` | `sudo dnf install -y …` |
| Where an Nginx site file goes | `/etc/nginx/sites-available/` + a link in `sites-enabled/` | `/etc/nginx/conf.d/<name>.conf` |
| Firewall inside the VM | iptables (Oracle's Ubuntu images) | firewalld |
| certbot | `sudo apt install -y certbot python3-certbot-nginx` | `sudo dnf install -y oracle-epel-release-el9` (`-el8` on version 8), then `sudo dnf install -y certbot python3-certbot-nginx` |

---

## 2. DNS: point the new name at the server

DNS is the internet's phone book.
- An **A record** maps a name to an IPv4 address.
- A **CNAME record** says "this name is an alias of that other name".

First find out where kainuseklys points. Run this on your own computer or on the server:

```bash
dig +short kainuseklys.getlumous.com
```

- `dig` asks DNS. `+short` prints only the answer, without the technical details around it.
- On Windows use `nslookup kainuseklys.getlumous.com`.
- If Ubuntu says `dig: command not found`, install it with `sudo apt install -y dnsutils`.
- The printed address is your server's public IP. The exception is when the site sits behind Cloudflare (see below).

To double-check the IP on the server itself:

```bash
curl -4 -s https://ifconfig.me; echo
```

- This asks an outside service "which address did my request come from?". `-4` means use IPv4 and `-s` means silent (no progress bar).
- `; echo` prints a line break so your prompt starts on a new line.
- Why not `ip addr`? On Oracle Cloud the VM's network card only has a private address (10.0.0.x). The public IP lives on Oracle's network edge, which forwards traffic to the VM (this is called 1:1 NAT). The Oracle console shows the public IP on the instance page too.

Now, in the DNS panel of getlumous.com (wherever the `kainuseklys` record is), add:

| Type | Name | Value | TTL |
|---|---|---|---|
| A | `muzikinis-zaidimas` | the same IP as kainuseklys | Auto (or 300) |

- Most panels want only `muzikinis-zaidimas` in the Name field and add `.getlumous.com` themselves. If you type the full name, some panels create `muzikinis-zaidimas.getlumous.com.getlumous.com`.
- Alternative: a **CNAME** `muzikinis-zaidimas` → `kainuseklys.getlumous.com`. If the IP ever changes, you then update only one record.
- **Cloudflare**: if the kainuseklys record has an orange cloud ("Proxied"), `dig` shows Cloudflare's addresses (104.x / 172.x), not yours.
  - Take the IP from the kainuseklys record's edit dialog instead.
  - Set the new record to **DNS only** (grey cloud), at least until HTTPS (step 5) works.

Check (usually works within minutes, sometimes up to an hour):

```bash
dig +short muzikinis-zaidimas.getlumous.com
```

The same IP printed back means the record is live. Empty output means it hasn't spread yet, or there is a typo in the name.
You do not have to wait: steps 3 and 4 work without DNS. Only step 5 needs it.

---

## 3. Download the game onto the server

```bash
sudo apt update
sudo apt install -y git rsync python3
cd ~
curl -fsSLO https://raw.githubusercontent.com/juliuzzak/Summer-project-logger-/refs/heads/claude/wonderful-heisenberg-52a404/hitu-kova/deploy/deploy.sh
less deploy.sh
sudo bash deploy.sh
```

- **`sudo apt update`** refreshes the list of available packages. It installs nothing.
- **`sudo apt install -y git rsync python3`** installs three tools:
  - `git` downloads the code from GitHub.
  - `rsync` copies folders efficiently: it copies only what changed and removes files that no longer exist.
  - `python3` runs the rooms server. Ubuntu comes with it, so apt will most likely say "already the newest version".
  - `-y` answers "yes" to the confirmation question. If they are already installed, apt just says so.
- **`cd ~`** goes to your home folder (`~` is short for it).
- **`curl -fsSLO <url>`** downloads the install script:
  - `-f` fails on an HTTP error, instead of saving the error page as if it were the script.
  - `-s` is silent and `-S` still shows real errors.
  - `-L` follows redirects.
  - `-O` saves the file under its own name, `deploy.sh`.
- **`less deploy.sh`** shows the script so you can read it (arrow keys scroll, `q` quits).
  Make this a habit: never run a downloaded script with `sudo` without looking at it first. It will run with full power over the machine.
- **`sudo bash deploy.sh`** runs it.
  At the end you should see `Rooms server is running (port 8787, only this machine).` and `==> Done. Version abc1234 is live in /var/www/muzikinis-zaidimas`.

What the script did:

1. Downloaded **only the `hitu-kova/` folder** of the repository into `/opt/hitu-kova-src`.
   - It used a *sparse checkout* (only chosen folders appear on disk) together with a *partial clone* (file contents are downloaded only for those folders).
   - The rest of the repository, including the 11.9 MB `.exe` in its root, never touches the server.
2. Copied the game into **`/var/www/muzikinis-zaidimas`**. This is the folder visitors get. The `deploy/` and `server/` folders and the READMEs are left out, so nobody can download the server program or your setup files from the website.
3. **Stamped a version on the CSS/JS links** in `index.html`. For example, `js/app.js` becomes `js/app.js?v=abc1234`, where `abc1234` is the git commit.
   Browsers keep CSS/JS for a week (fast repeat visits). A new stamp is a new address, so after an update they fetch the new files at once.
4. Set **permissions**: folders `755`, files `644`.
   - The digits are owner / group / everyone else.
   - Each digit is a sum: 4 = read, 2 = write, 1 = enter a folder (or execute a file). So 7 = all three, 5 = read + enter, 4 = read only.
   - The web server (user `www-data`) can read everything; only root can change anything.
5. Installed the **rooms server** as a *systemd service* and started it. [Step 4b](#4b-the-rooms-server-for-kova-telefonais) explains it.

From now on the copy in `/opt` is the one to use, so you can delete the downloaded one: `rm ~/deploy.sh`.

---

## 4. Tell Nginx about the new site

```bash
sudo cp /opt/hitu-kova-src/hitu-kova/deploy/nginx-muzikinis-zaidimas.conf /etc/nginx/sites-available/muzikinis-zaidimas.getlumous.com
sudo ln -s /etc/nginx/sites-available/muzikinis-zaidimas.getlumous.com /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

On Oracle Linux, the first two lines are replaced by a single one:
`sudo cp /opt/hitu-kova-src/hitu-kova/deploy/nginx-muzikinis-zaidimas.conf /etc/nginx/conf.d/muzikinis-zaidimas.getlumous.com.conf`

- **`cp`** puts the site's config into `sites-available`. That folder only *stores* configs.
- **`ln -s`** creates a *symbolic link* (a shortcut) in `sites-enabled`. Nginx loads only what is in `sites-enabled`.
  To switch a site off later, delete the link; the real file stays.
- **`nginx -t`** checks every config file **without** applying anything. You want to see two lines: `syntax is ok` and `test is successful`.
  If there is a mistake, the message names the file and line number, and nothing has changed yet.
- **`systemctl reload nginx`** applies the new config gracefully:
  - Nginx starts new worker processes with the new config, while the old ones finish the requests they are serving. Nobody gets disconnected.
  - If the new config were broken, Nginx keeps running the old one. kainuseklys cannot go down from this step.
  - This is why you use `reload` and not `restart`.

Test it right away. This works even before DNS is ready:

```bash
curl -sI -H 'Host: muzikinis-zaidimas.getlumous.com' http://127.0.0.1/
```

- `-I` asks only for the headers (the response without the page). `127.0.0.1` means "this same machine".
- `-H 'Host: …'` pretends to be a browser that asked for the new name. That's exactly how Nginx tells the sites apart, which is why this test works before DNS does.
- Expected lines: `HTTP/1.1 200 OK`, `Cache-Control: no-cache`, `Referrer-Policy: strict-origin-when-cross-origin`.
  If you get a 404 or kainuseklys-looking headers, see [Troubleshooting](#troubleshooting).

The same trick checks the road to the rooms server, through Nginx:

```bash
curl -s -H 'Host: muzikinis-zaidimas.getlumous.com' http://127.0.0.1/api/ping; echo
```

`{"ok": true, "max": 6, "api": 2}` means Nginx passed the request on and the program answered. `max` is the most phones in one room, `api` the version of the messages the server understands.

What the config file does (it is short and commented, so reading it is worthwhile):

| Setting | Why |
|---|---|
| `root /var/www/muzikinis-zaidimas` | the folder to serve |
| `Referrer-Policy: strict-origin-when-cross-origin` | The browser tells YouTube which site embeds the player (only the address `https://muzikinis-zaidimas.getlumous.com/`, never the full page path). Without it YouTube refuses with **error 153**. |
| `gzip on` | Compresses text files. Measured with 1553 songs: the whole game goes from 994 KB to 330 KB (without pictures and fonts), and the song list `data.js` from 375 KB to 137 KB. This matters most on phones. |
| `index.html`: `no-cache` | The browser asks "is the page still the same?" on every visit. If it is, the answer is a tiny "304 Not Modified" (about 300 bytes). |
| CSS/JS: 7 days, images: 30 days | Repeat visits load these from the browser cache: 0 bytes over the network (measured). |
| hidden files (`.git` …) denied, `/.well-known/acme-challenge/` allowed | safety; the allowed folder is for Let's Encrypt in step 5 |
| `location /api/` → `proxy_pass http://127.0.0.1:8787` | Hands the phone-battle addresses to the rooms server. This is a *reverse proxy*: browsers talk only to Nginx, and Nginx talks to the program on their behalf. |
| `proxy_buffering off` | By default Nginx may collect a program's answer in a buffer before sending it on. Off: every answer goes through at once. |
| `proxy_read_timeout 1h` | How long Nginx waits for the program's answer. The program answers within 5 s, so the usual 60 s would do too. The long limit does no harm. |
| `client_max_body_size 8k` | The game's messages are tiny. Anything bigger is refused before it reaches the program. |

---

## 4b. The rooms server for Kova telefonais

`deploy.sh` has already installed and started it. This step explains what that means and how to look after it.

A **systemd service** is a program the system itself looks after:
- systemd starts it at boot, restarts it if it crashes, and collects everything it prints into a log;
- the service is described in one text file, `/etc/systemd/system/hitu-kova-rooms.service`. It is a copy of `deploy/hitu-kova-rooms.service` and is commented, so it is worth reading.

```bash
systemctl status hitu-kova-rooms
curl -s http://127.0.0.1:8787/api/ping; echo
journalctl -u hitu-kova-rooms -n 30
```

- **`systemctl status hitu-kova-rooms`** shows whether it runs.
  - Look for `Active: active (running)`, and for `enabled` on the `Loaded:` line, which means it starts at every boot.
  - The newest log lines are shown below. If the output opens in a pager, `q` closes it.
- **`curl … :8787/api/ping`** asks the program directly, skipping Nginx. The same `{"ok": true, "max": 6, "api": 2}` as above means it answers.
  - If the program answers here but not through Nginx, the problem is in Nginx's config, not in the program.
- **`journalctl -u hitu-kova-rooms -n 30`** prints the last 30 lines of its log. `-u` means "only this unit". Add `-f` to keep watching new lines (Ctrl+C stops).

| Other commands | What they do |
|---|---|
| `sudo systemctl restart hitu-kova-rooms` | Stops and starts it. Rooms live in memory, but every big screen brings its own room back in a few seconds, so games go on. |
| `sudo systemctl stop hitu-kova-rooms`, `… start …` | Stop or start it by hand. A stop lasts until the next boot or the next deploy.sh run. |
| `sudo systemctl disable --now hitu-kova-rooms` | Stops it and keeps it from starting at boot. The **Kova telefonais** card then disappears from the game; the rest keeps working. deploy.sh switches it on again at the next update. |
| `sudo systemctl daemon-reload` | Makes systemd re-read service files after one was edited. deploy.sh does this for you when the file changed. |

How it is locked in (the `[Service]` lines of the file):
- `DynamicUser=yes`: systemd invents a throw-away user just for this program. It has no home, no password and no rights to your files.
- `ProtectSystem=strict`, `ProtectHome=yes`, `PrivateTmp=yes`: the whole disk is read-only for it, home folders are invisible, and it gets its own empty `/tmp`.
- `CapabilityBoundingSet=` (empty): none of root's special powers, even by accident. Port 8787 is above 1024, so opening it needs none.
- `--host 127.0.0.1`: it listens on this machine only. From the internet it can be reached only through Nginx's `/api/`, so **no firewall port needs to be opened** for it.
- `MemoryMax=128M`: even a bug can't eat the VM's memory.
- `systemd-analyze security hitu-kova-rooms` grades all of this from 0 (locked) to 10 (open). Measured: **3.0 OK**. A service with no such lines gets 9.4 UNSAFE.

How deploy.sh handles updates:
- It restarts the server **only when `rooms.py` changed**. Every room has to reconnect after a restart, so it should not happen on every update.
- To notice a change, it keeps a **SHA-256 fingerprint** of the file in `/var/lib/hitu-kova/rooms.sha256`.
  - `sha256sum file` reads the whole file and prints a 64-character code. Change even one letter of the file and the code is completely different.
  - Try it: `sha256sum /opt/hitu-kova-src/hitu-kova/server/rooms.py`, and compare with `sudo cat /var/lib/hitu-kova/rooms.sha256`.
- Still, don't update in the middle of a party: the screens that are open keep the old version of the game until they are reloaded, and an old page may not understand a new server.

---

## 5. HTTPS (the padlock)

Without HTTPS, browsers mark the page "Not secure", and "Add to Home Screen" works less well. kainuseklys probably already has a certificate, so certbot is likely installed:

```bash
sudo certbot certificates
```

- If this lists the kainuseklys certificate, certbot is installed and set up. Go on.
- If it says `command not found`: `sudo apt install -y certbot python3-certbot-nginx`

```bash
sudo certbot --nginx -d muzikinis-zaidimas.getlumous.com
```

How it works:
- Let's Encrypt (a free certificate authority) says: "prove you control this name".
- certbot puts a temporary secret answer at `http://muzikinis-zaidimas.getlumous.com/.well-known/acme-challenge/…`.
- Let's Encrypt's servers fetch it **over the internet**. That's why DNS (step 2) must work and port 80 must be open. It already is, if kainuseklys opens over plain `http://`.
- certbot then adds `listen 443 ssl` and the certificate paths to our config file, plus a redirect from `http://` to `https://`.
- If it asks whether to redirect, choose redirect.

Before this step, `https://muzikinis-zaidimas…` may show a certificate warning (the server answered with kainuseklys's certificate). That's expected and goes away now.

Certificates last 90 days, and certbot installed a timer that renews them automatically. To check:

```bash
sudo certbot renew --dry-run
systemctl list-timers | grep -i certbot
```

- `--dry-run` simulates a renewal of every certificate and changes nothing. The goal is `Congratulations, all simulated renewals succeeded`.
- The second command shows when the automatic renewal runs next. With a snap-installed certbot, the timer is named `snap.certbot.renew.timer`.

> After certbot has edited `/etc/nginx/sites-available/muzikinis-zaidimas.getlumous.com`, **do not copy the repository's version over it again**: that would delete the HTTPS lines.
> `deploy.sh` never touches Nginx config, so updates are safe.

Optional (HTTP/2: on the first visit the files arrive over one connection instead of several):
- `nginx -v` shows the version.
- Below 1.25.1, change certbot's `listen 443 ssl;` line to `listen 443 ssl http2;`.
- From 1.25.1, add a line `http2 on;` inside the server block instead.
- Then `sudo nginx -t && sudo systemctl reload nginx`.
- HTTP/2 is switched on per port, so kainuseklys gets it too. That's normally harmless.
- The gain is small, because repeat visits come from the cache anyway. Skipping it is fine.

---

## 6. Check it

On your phone, open **https://muzikinis-zaidimas.getlumous.com**:

- The first card on the home screen should be **Klausyk ir spėk** (listen and guess). It appears only when YouTube's player has loaded, so seeing it is already a good sign.
- Open it, choose **Trumpiausias klipas**: the first clip should start within a second or two.
- On iPhone, the first video may need one tap. The game shows the video (blurred, so it does not give the answer away) and asks you to press ▶ on it. After that, it works for the whole session.
- **Add to Home Screen** makes it open full-screen like an app, with its own icon (from `manifest.webmanifest` and `img/`).
  - iPhone: Share → Add to Home Screen.
  - Android Chrome: ⋮ → Add to Home screen / Install.
- TV: open the address in the TV's browser, or cast a Chrome tab. The remote's arrow keys move between buttons and OK presses.
- **Kova telefonais**: on the computer or TV choose **Kova telefonais**. A QR code and a 4-letter room code appear, with the games to choose from next to them.
  - Scan the QR code with the phone's camera. Or open the site on the phone, press **Prisijungti prie kambario** and type the code.
  - The phones do not have to be on the same Wi-Fi: they reach the server through the internet, like any website.
  - The card is shown only when `/api/ping` answers. If it is missing, see [Troubleshooting](#troubleshooting).

From any computer:

```bash
curl -sI https://muzikinis-zaidimas.getlumous.com/ | grep -iE '^(HTTP|cache-control|referrer-policy)'
curl -s -H 'Accept-Encoding: gzip' -o /dev/null -w 'compressed: %{size_download} bytes\n' https://muzikinis-zaidimas.getlumous.com/js/modes.js
```

- `grep -iE '^(…)'` keeps only lines that start with one of those words. `-i` ignores upper/lower case and `-E` allows the `( | )` "or" syntax.
- `-H 'Accept-Encoding: gzip'` says "I understand compressed answers", as every browser does. `-o /dev/null` throws the file away and `-w` prints how many bytes arrived.
- Expected: `200`, `no-cache`, `strict-origin-when-cross-origin`, and about 28 000 bytes. Without compression the same file is about 92 000.

---

## Updating the game later

```bash
sudo bash /opt/hitu-kova-src/hitu-kova/deploy/deploy.sh
```

- It downloads the newest commit of the branch, copies the game and stamps the new version.
- **No Nginx reload is needed**: Nginx reads the files from disk on every request. Only *config* changes need `reload`.
- Players get the new version the next time they open or refresh the page. In an open room it is enough to refresh the big screen: the phones notice the new version and refresh themselves.
- The rooms server is restarted only if its program changed ([step 4b](#4b-the-rooms-server-for-kova-telefonais)). The rooms come back by themselves, but the big screen still runs the old version, so update between games and then reload the page there.
- deploy.sh never copies the Nginx config for you, because that would undo certbot's HTTPS lines. To see whether the repository's version gained something yours lacks:

  ```bash
  diff /opt/hitu-kova-src/hitu-kova/deploy/nginx-muzikinis-zaidimas.conf /etc/nginx/sites-available/muzikinis-zaidimas.getlumous.com
  ```

  - `diff A B` prints only the lines that differ. `<` marks lines only in A (the repository), `>` lines only in B (yours, including certbot's).
  - If you set the site up **before** Kova telefonais existed, a whole `location /api/ { … }` block shows up with `<`.
    Copy that block into your file, next to `location / { … }`, then `sudo nginx -t && sudo systemctl reload nginx`.
- The update replaces `deploy.sh` itself while it runs. That's safe: the script is wrapped in a function, and bash reads a whole function before running it.

Other versions:

```bash
sudo BRANCH=main bash /opt/hitu-kova-src/hitu-kova/deploy/deploy.sh      # after this branch is merged into main
sudo BRANCH=1a2b3c4d5e6f... bash /opt/hitu-kova-src/hitu-kova/deploy/deploy.sh   # go back to an older commit (full hash from GitHub's commit list)
```

- `NAME=value command` sets a variable for that one command only. The script reads `BRANCH` and falls back to its default branch when it is not set.
- `sudo` passes such variables on to the command.
- Going back works for any version that contains this script (from commit `b281f3f`, 19 Dec 2026, onwards).
  An older version does not have `deploy/`, so the script disappears from `/opt` as well.
  To come forward again, download it once more with the `curl` command from step 3 and run that copy.

---

## Appendix A: the server runs Apache

Do steps 2–3 as written, then:

```bash
sudo a2enmod headers expires deflate proxy proxy_http
sudo cp /opt/hitu-kova-src/hitu-kova/deploy/apache-muzikinis-zaidimas.conf /etc/apache2/sites-available/muzikinis-zaidimas.getlumous.com.conf
sudo a2ensite muzikinis-zaidimas.getlumous.com
sudo apache2ctl configtest
sudo systemctl reload apache2
sudo apt install -y python3-certbot-apache      # if certbot has no Apache plugin yet
sudo certbot --apache -d muzikinis-zaidimas.getlumous.com
```

- `a2enmod` switches on five Apache modules:
  - `headers` sets the Referrer-Policy.
  - `expires` sets the caching times.
  - `deflate` does the compression.
  - `proxy` and `proxy_http` pass `/api/` on to the rooms server (the `ProxyPass` lines in the file).
    `flushpackets=on` there is Apache's version of Nginx's `proxy_buffering off`: send every answer on at once.
- `a2ensite` creates the `sites-enabled` link for you. It's the same idea as `ln -s` in step 4.
- `configtest` is Apache's version of `nginx -t`. You want `Syntax OK`.

Same checks as step 4 (`curl -sI -H 'Host: …' http://127.0.0.1/`).

Tested with Apache 2.4.58: headers, compression, caching, `304` revisits, hidden files and the Let's Encrypt path all behave like the Nginx version. A whole 4-phone game through Apache's `/api/` passed too.
[Step 4b](#4b-the-rooms-server-for-kova-telefonais) (the rooms server) is the same as for Nginx.

One trap I hit while testing, so you don't have to:
- Ubuntu's Apache has a global `Alias /icons/ /usr/share/apache2/icons/`. It catches every `/icons/…` address on every site.
- That's why the game's pictures live in `img/` and not `icons/`.

---

## Appendix B: the websites run in Docker

If `docker-proxy` owns ports 80/443, a proxy container receives the web traffic. Common ones are Nginx Proxy Manager, Traefik and nginx-proxy.
Run the game as one more small container, then tell the proxy about the new name. Do steps 2–3 first, so the files exist in `/var/www/muzikinis-zaidimas`.

```bash
sed '/listen \[::\]/d' /opt/hitu-kova-src/hitu-kova/deploy/nginx-muzikinis-zaidimas.conf | sudo tee /opt/muzikinis-nginx.conf >/dev/null
sudo docker run -d --name muzikinis-zaidimas --restart unless-stopped \
  -p 127.0.0.1:8081:80 \
  -v /var/www/muzikinis-zaidimas:/var/www/muzikinis-zaidimas:ro \
  -v /opt/muzikinis-nginx.conf:/etc/nginx/conf.d/default.conf:ro \
  nginx:alpine
curl -sI http://127.0.0.1:8081/ | head -n 1
```

- **`sed '/listen \[::\]/d'`** prints the config without the IPv6 `listen` line, because containers often have no IPv6.
  `| sudo tee file` writes the result as root. A plain `sudo sed … > file` would not work: the `>` redirection is done by *your* shell, as your normal user, before sudo even starts.
- **`docker run`**:
  - `-d` runs it in the background.
  - `--name` gives it a name.
  - `--restart unless-stopped` starts it again after a reboot.
- **`-p 127.0.0.1:8081:80`** makes the container's port 80 reachable as port 8081, **on this machine only**. It's not opened to the internet.
- **`-v host:container:ro`** shows a host folder or file inside the container, read-only.
  - `deploy.sh` keeps updating the folder and the container serves the new files immediately.
  - After editing `/opt/muzikinis-nginx.conf`, run `sudo docker restart muzikinis-zaidimas`.
- `curl … | head -n 1` should print `HTTP/1.1 200 OK`.

Then add the name to your proxy:

- **Nginx Proxy Manager** (web UI):
  - Add a *Proxy Host*. Domain: `muzikinis-zaidimas.getlumous.com`. Forward: hostname `muzikinis-zaidimas`, port `80`.
  - On the SSL tab, request a Let's Encrypt certificate.
- **Caddy** (the kainuseklys server: Caddy runs from Docker Compose in `~/kainos`, with its config mounted from `~/kainos/deploy/Caddyfile`). Start the game container on Caddy's network right away by adding `--network kainos_default \` to the `docker run` above. Then:

  ```bash
  sudo cp ~/kainos/deploy/Caddyfile ~/kainos/deploy/Caddyfile.bak
  printf '\nmuzikinis-zaidimas.getlumous.com {\n\treverse_proxy muzikinis-zaidimas:80\n}\n' | sudo tee -a ~/kainos/deploy/Caddyfile >/dev/null
  sudo docker exec caddy tail -n 4 /etc/caddy/Caddyfile
  sudo docker exec caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
  sudo docker exec caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
  ```

  - `cp … .bak` keeps a copy. To undo everything: copy it back, then run the reload line again.
  - `printf` writes the new site block. `\n` is a line break and `\t` a tab. `sudo tee -a` *appends* it to the end of the file as root.
  - **Why append, and why check:** Docker mounted that one file into the container. Appending changes the same file, so Caddy sees it at once. `sed -i` and some editors (vim, for example) save a *new* file under the old name instead. A one-file mount keeps showing the old file then (tested), until `sudo docker restart caddy`. The `tail` line shows what Caddy really sees.
  - `caddy validate` checks the config without applying it. `caddy reload` applies it **without stopping** kainuseklys. If the new config were wrong, Caddy would keep the old one.
  - Caddy then gets the HTTPS certificate for the new name by itself (DNS must already point here). `sudo docker logs caddy 2>&1 | grep -i muzikinis | tail -n 3` should show `certificate obtained successfully`.
  - Redeploying kainuseklys does not disturb the game, and the other way round. Tested: `docker compose up -d`, `up -d --force-recreate`, and `down` followed by `up -d`. `down` prints `Resource is still in use` for the network, because the game container is still attached to it; that is harmless.
- **Other proxies**: forward the name to `http://muzikinis-zaidimas:80`.

A proxy container reaches ours by its name only when both are on the same Docker network:
- `sudo docker inspect -f '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}' <proxy-container>` prints the proxy's network.
- `sudo docker network connect <that-network> muzikinis-zaidimas` joins ours to it.
- `127.0.0.1:8081` would not work from inside the proxy container, because there `127.0.0.1` is the proxy container itself.

The container part was tested (official `nginx:alpine` image: page, compression, caching, icons, manifest). The proxy part depends on your setup.

**Kova telefonais in Docker.** Inside the container, `127.0.0.1` is the container itself, so the config's `proxy_pass http://127.0.0.1:8787` can't reach the rooms server on the host. Run the rooms server as a second container that **shares the game container's network**; then `127.0.0.1` is the same place for both, and the config works unchanged:

```bash
sudo docker run -d --name muzikinis-rooms --restart unless-stopped \
  --network container:muzikinis-zaidimas \
  --user 65534:65534 --read-only --cap-drop ALL --security-opt no-new-privileges --memory 128m \
  -v /opt/hitu-kova-src/hitu-kova/server:/srv:ro \
  python:3-alpine python3 -I /srv/rooms.py --host 127.0.0.1 --port 8787
curl -s http://127.0.0.1:8081/api/ping; echo
```

- `--network container:muzikinis-zaidimas` joins the network of the game container started above.
- `--user 65534:65534` runs it as the user "nobody". `--read-only` makes the container's own files unchangeable, `--cap-drop ALL` removes all special powers, `no-new-privileges` keeps it that way, and `--memory 128m` caps its memory.
- `-v …/server:/srv:ro` shows the **folder**, not the single file. When deploy.sh updates `rooms.py`, git writes a brand-new file, and a single-file mount would keep showing the old one.
- `python3 -I` is Python's isolated mode: it ignores Python settings from the environment and the user's folders.
- `curl` should print `{"ok": true, "max": 6, "api": 2}`.
- **Updates stay one command.** When this container exists, deploy.sh restarts it whenever `rooms.py` changed, and switches off the unused copy of the rooms service on the host.
  - On the first install deploy.sh starts that host copy, because the container does not exist yet. Run deploy.sh once more after creating the containers, or switch the copy off yourself: `sudo systemctl disable --now hitu-kova-rooms`.
- After `docker restart muzikinis-zaidimas`, restart `muzikinis-rooms` too: it is attached to that container's network, which a restart recreates. A reboot is different: Docker brings both back in the right order (tested).
- Memory, measured: the game container about 5 MB, the rooms container about 15 MB.
- **Tested** in December 2026 behind Caddy 2.8.4 in Docker, set up like the kainuseklys server: a whole game with a big screen and 4 phones, Laiko juosta over 2 phones, a Docker restart, and deploy.sh updates.

### A password for the whole site (Caddy)

This keeps strangers and search engines out. Every visitor, phones included, types a username and password once. Search engines get only `401 Unauthorized`, so there is nothing for them to index.

**1. Make a password hash:**

```bash
sudo docker exec -it caddy caddy hash-password
```

- `docker exec -it` runs a command inside the Caddy container. `-i` keeps your keyboard connected and `-t` gives it a terminal, so it can ask for the password. What you type is not shown, and that is normal.
- It prints a line starting with `$2a$14$`. This is a *bcrypt hash*: a one-way fingerprint of the password.
  - Caddy can check a password against it, but nobody can turn it back into the password.
  - bcrypt is slow on purpose (about a second; `14` is the cost), so guessing millions of passwords would take forever. Caddy remembers successful checks, so after the first login the game is as fast as before.
- Don't use `--plaintext 'password'` instead: everything typed on the command line is saved in `~/.bash_history`.

**2. Put a site block with the password into the Caddyfile.** Fill in the username, and paste the hash between the last pair of single quotes:

```bash
sudo cp ~/kainos/deploy/Caddyfile.bak ~/kainos/deploy/Caddyfile
printf '\nmuzikinis-zaidimas.getlumous.com {\n\theader X-Robots-Tag "noindex, nofollow"\n\tbasic_auth {\n\t\t%s %s\n\t}\n\treverse_proxy muzikinis-zaidimas:80\n}\n' 'USERNAME' 'PASTE_THE_HASH_HERE' | sudo tee -a ~/kainos/deploy/Caddyfile >/dev/null
sudo docker exec caddy tail -n 8 /etc/caddy/Caddyfile
sudo docker exec caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo docker exec caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
```

- The `cp` line removes the game's earlier block by putting back the copy made just before it was added. `cp` overwrites the same file, so Caddy sees the change (tested). Skip this line if the game's block was never added.
- `%s` are placeholders: printf fills them with the next arguments, in order (the username, then the hash).
- The hash must be in **single** quotes. It contains `$`, and inside double quotes the shell would read `$2a…` as variables and destroy the hash.
- `header X-Robots-Tag "noindex, nofollow"` tells search engines not to index anything, not even the login page.
- `basic_auth` asks for the username and password. They travel encrypted, because Caddy uses HTTPS (plain `http://` is redirected to it).

**3. Check from your computer:**

- `curl -sI https://muzikinis-zaidimas.getlumous.com/ | head -n 1` should print `HTTP/2 401`.
- `curl -sI -u USERNAME https://muzikinis-zaidimas.getlumous.com/ | head -n 1` asks for the password and should print `HTTP/2 200`. Leaving the password out of the command keeps it out of your history.

Good to know:
- **Phones in Kova telefonais** ask for the username and password once too, after scanning the QR code. Tell your friends the password, or save it in the phone's browser.
- **"Add to Home Screen"**: browsers fetch the app's manifest (its name and icon) *without* the login, unless the page allows it. `index.html` has `crossorigin="use-credentials"` on the manifest link for this. Tested: without it the manifest got `401`, with it `200`. An app started from the home screen may ask for the password again.
- `index.html` also has `<meta name="robots" content="noindex, nofollow">`, a second lock in case the password is ever removed.
- **Change the password:** make a new hash, then repeat step 2.
- **Remove the password:** repeat step 2 with the plain block from above (only the `reverse_proxy` line inside).
- **Tested** behind Caddy 2.8.4: no password → `401`, a wrong one → `401`, the right one → the game. Kova telefonais with 4 phones and Laiko juosta over 2 phones, with live updates, all behind the password. The other site on the same Caddy stayed open.

## Appendix C: Caddy or any other web server

Whatever serves the site, the game needs only five things:
1. Serve the folder `/var/www/muzikinis-zaidimas` for the name.
2. Send `Referrer-Policy: strict-origin-when-cross-origin`, or at least do not send a stricter one.
3. Compress text files.
4. `index.html` no-cache, CSS/JS cacheable.
5. For Kova telefonais: pass `/api/…` to `http://127.0.0.1:8787` **without buffering**, and do not compress it.

For Caddy (not tested by me), add this to the Caddyfile and run `sudo systemctl reload caddy`. Caddy gets the HTTPS certificate by itself.

```
muzikinis-zaidimas.getlumous.com {
	root * /var/www/muzikinis-zaidimas
	@api path /api/*
	reverse_proxy @api 127.0.0.1:8787
	@static not path /api/*
	encode @static gzip
	header Referrer-Policy "strict-origin-when-cross-origin"
	@page path / /index.html
	header @page Cache-Control "no-cache"
	@assets path *.css *.js
	header @assets Cache-Control "max-age=604800"
	file_server
}
```

## Appendix D: a new free Oracle VM

Use this only if you want the game on a machine of its own. You don't have to: the game needs very little (Nginx and a 21 MB Python program), so the VM that runs kainuseklys is usually enough. Check it there first:

```bash
free -h
uptime
nproc
```

- **`free -h`**: the `available` column is the memory still free for new programs. 100 MB is plenty for this game.
- **`uptime`** ends with three *load averages*, for the last 1, 5 and 15 minutes: how many tasks were running or waiting for the CPU, on average.
- **`nproc`** prints the number of CPUs. A load average well below it means the machine is mostly idle.

A second machine still has real advantages: the game cannot slow kainuseklys down, and if one VM breaks or is stopped, the other site keeps working.

### D1. What is free (checked in December 2026)

| Resource | Always Free amount |
|---|---|
| AMD VM, shape `VM.Standard.E2.1.Micro` | up to 2 VMs with 1 GB of memory each. Enough for this game. |
| Arm VM, shape `VM.Standard.A1.Flex` | 2 OCPUs and 12 GB of memory **in total** for all your Arm VMs (1,500 OCPU hours and 9,000 GB hours a month). In mid-2026 Oracle halved this from 4 OCPUs and 24 GB without announcing it. |
| Disk | 200 GB in total. Every VM's boot disk takes about 47–50 GB of it. |
| Region | only your *home region*, the one chosen when the account was created |

- **See what kainuseklys already uses:** ☰ menu → **Compute** → **Instances**, then the **Shape** column.
  - An Arm VM with 2 OCPUs and 12 GB means the Arm allowance is used up, so take a Micro.
  - A Micro means you can still create the second Micro, or an Arm VM.
- **Idle VMs can be stopped.** Oracle may stop an Always Free VM that has been idle for 7 days.
  - "Idle" means that 95 % of the time it used less than 20 % of its CPU. For Arm VMs, network and memory use are counted too.
  - A game server waits between parties, so this can happen to it. A busier machine like the kainuseklys VM is safer.
  - Oracle sends an email first. A stopped VM keeps its files and can be started again: Instances → the VM → **Start**.
  - Accounts upgraded to *Pay As You Go* are reported to be exempt, but Oracle's documentation does not say so. Such an account needs a payment card, and anything above the free amounts is charged.
- These rules change (the Arm cut came without notice). Oracle's [Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm) page has the current ones.

### D2. Create the VM in the Oracle console

1. **Sign in.** On oracle.com, press the person icon at the top right → **Sign in to Cloud**, or open https://cloud.oracle.com directly.
   - First comes the **Cloud Account Name**: the *tenancy*, the name you chose when signing up. Oracle's welcome email has it.
   - Then your user name and password.
2. ☰ (top left) → **Compute** → **Instances** → **Create instance**.
   - The region at the top right must be your home region. Always Free VMs exist only there.
3. **Name:** `muzikinis-zaidimas`. **Placement:** keep the default.
4. **Image and shape:**
   - **Change image** → **Ubuntu** → **Canonical Ubuntu 24.04**. This guide is written for Ubuntu.
   - **Change shape**, then one of:
     - **Specialty and previous generation** → `VM.Standard.E2.1.Micro`;
     - **Ampere** → `VM.Standard.A1.Flex` with 1 OCPU and 6 GB of memory. That leaves the rest of the Arm allowance for another VM. If the console then says the image does not fit the shape, choose Ubuntu 24.04 again: it offers the Arm (`aarch64`) build.
   - The shape must carry the label **Always Free-eligible**. Without it, the VM costs money.
5. **Networking:**
   - Choose the virtual cloud network (*VCN*) and the **public** subnet that kainuseklys uses, or let the console create new ones.
   - **Automatically assign public IPv4 address** must be on.
   - If you reuse kainuseklys's network, its firewall rules for ports 80 and 443 probably exist already (step 1 of D4).
6. **Add SSH keys:**
   - **Generate a key pair for me** → **Download private key**.
   - Keep that file safe and private: whoever has it can log in to the VM, and Oracle keeps no copy. Lose it and you can't log in.
   - If you already have a key, for example the one for kainuseklys, choose **Upload public key files (.pub)** or **Paste public keys** instead. Only the *public* half ever leaves your computer.
7. **Boot volume:** keep the default size.
8. **Create.**
   - The state turns from *Provisioning* to **Running** in a minute or two.
   - Copy the **Public IP address** from the instance page.

**Out of host capacity** means Oracle has no free Arm hardware left there right now. It is common, and it is not your mistake. Try another availability domain (under *Placement*), a smaller shape, the Micro shape, or try again later.

### D3. Log in with SSH

On your own computer (Terminal on macOS or Linux, PowerShell on Windows):

```bash
chmod 600 ~/Downloads/ssh-key-*.key
ssh -i ~/Downloads/ssh-key-*.key ubuntu@PUBLIC_IP
```

- **`chmod 600`** lets only you read and write the key file.
  - The three digits are owner / group / everyone else; 6 = read + write, 0 = nothing.
  - `ssh` refuses a private key that other users could read.
  - Skip this line on Windows. If ssh there complains about the key's permissions, move the key into `C:\Users\<you>\.ssh`.
- **`ssh -i <key> ubuntu@PUBLIC_IP`** logs in as the user `ubuntu`. That is the default user on Oracle's Ubuntu images; on Oracle Linux it is `opc`.
  - `-i` (*identity*) proves who you are with the key instead of a password.
  - `ssh-key-*.key`: the `*` matches the date in the downloaded file's name. If you downloaded several keys, type the full name.
- The first time, ssh asks `Are you sure you want to continue connecting (yes/no)?`. Type `yes`.
  - ssh saves the server's fingerprint in `~/.ssh/known_hosts` and warns you loudly if it ever changes. That protects you from a machine pretending to be your server.

Then, on the VM:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx
```

- **`apt update`** refreshes the list of available packages. **`apt upgrade -y`** installs the updates, security fixes included.
  - `&&` runs the second command only if the first one succeeded.
  - On a Micro VM this takes several minutes: it has 1 GB of memory and a small CPU.
- **`apt install -y nginx`** installs the web server. It starts at once and at every boot.

### D4. Open ports 80 and 443

On the kainuseklys server these ports are already open if kainuseklys works over http and https. Check from your computer: `curl -sI http://kainuseklys.getlumous.com | head -n 1`.

A fresh Oracle VM blocks web traffic **twice**, and both layers must be opened:

1. **Oracle's cloud firewall** (in the web console):
   - Go to Networking → Virtual cloud networks → your VCN → the subnet → Security Lists → Default Security List → **Add Ingress Rules**.
     Shortcut: on the VM's page, click the name of its subnet. The console's menus move around now and then; the names stay the same.
   - Set Source CIDR `0.0.0.0/0` (everyone), IP protocol TCP, destination port `80`. Add the same again for `443`.
2. **The firewall inside the VM.** Oracle's Ubuntu images block everything except SSH:

   ```bash
   sudo iptables -L INPUT -n --line-numbers
   ```

   This lists the rules in order, with numbers. iptables checks them **from top to bottom, and the first matching rule wins**.
   Find the line `REJECT … reject-with icmp-host-prohibited` and remember its number, here called N. The new rules must go **above** it:

   ```bash
   sudo iptables -I INPUT N -p tcp --dport 80 -m state --state NEW -j ACCEPT
   sudo iptables -I INPUT N -p tcp --dport 443 -m state --state NEW -j ACCEPT
   sudo netfilter-persistent save
   ```

   - `-I INPUT N` inserts the rule at position N and pushes REJECT down. (`-A` would *append* after REJECT, where it would never be reached.)
   - `-p tcp --dport 80` matches TCP traffic to port 80.
   - `--state NEW` matches new connections. Replies on existing connections are already allowed by an earlier rule.
   - `-j ACCEPT` lets it through.
   - `netfilter-persistent save` writes the rules to `/etc/iptables/rules.v4`, so they survive a reboot.

   On Oracle Linux the firewall is firewalld instead: `sudo firewall-cmd --permanent --add-service=http --add-service=https && sudo firewall-cmd --reload`.

### D5. Go on with the normal steps

- **Step 1** now shows `nginx` on `:80`.
- **Step 2 (DNS):** the A record gets **this VM's public IP**, not kainuseklys's. No CNAME to kainuseklys either: that would send visitors to the old VM.
- **Steps 3, 4 and 4b** as written.
- **Step 5:** certbot is not installed yet on a new VM. Install it with `sudo apt install -y certbot python3-certbot-nginx`, then go on as written.
- **Step 6** as written.

If the public IP ever changes (for example when the VM is deleted and created again), only the DNS A record needs the new address.

---

## Troubleshooting

| What you see | What it tells you | Fix |
|---|---|---|
| `nginx -t`: `socket() [::]:80 failed (97: Address family not supported by protocol)` | This Linux has IPv6 switched off completely | Delete the `listen [::]:80;` line from the site file. This happened in my test machine. |
| `nginx -t`: `could not build server_names_hash, you should increase server_names_hash_bucket_size` | The site name is longer than Nginx's default slot size | In `/etc/nginx/nginx.conf`, inside `http { … }`, add or uncomment `server_names_hash_bucket_size 64;` |
| `nginx -t`: `duplicate listen options for [::]:443` (after certbot) | Two sites both say `ipv6only=on` | Remove `ipv6only=on` from the newer `listen [::]:443 …` line |
| The new name shows kainuseklys or "Welcome to nginx!" | The request reached Nginx, but no server block claimed the name | Check the link (`ls -l /etc/nginx/sites-enabled/`) and the spelling of `server_name`, then `sudo nginx -t && sudo systemctl reload nginx`. `sudo nginx -T` prints the full config Nginx is actually using. |
| Works on the server with `127.0.0.1`, but not from outside (`curl: (7) Failed to connect`, or the browser times out) | Something between the internet and Nginx blocks it | DNS (`dig +short …`), then the firewalls ([Appendix D4](#d4-open-ports-80-and-443)) |
| certbot: `DNS problem: NXDOMAIN` | The name does not exist in DNS yet | Step 2; wait, then `dig +short …` |
| certbot: `Timeout during connect (likely firewall problem)` | Let's Encrypt could not reach port 80 | [Appendix D4](#d4-open-ports-80-and-443). With Cloudflare: make the record "DNS only". |
| `403 Forbidden` for everything | Nginx cannot read the files | `namei -l /var/www/muzikinis-zaidimas/index.html` shows permissions of every folder on the way. Re-run deploy.sh. Oracle Linux (SELinux): `sudo restorecon -Rv /var/www/muzikinis-zaidimas` |
| Players still see the old version after an update | Their browser kept the old page | Refresh (on a computer Ctrl+F5). Check the stamp: `grep -o 'v=[0-9a-f]*' /var/www/muzikinis-zaidimas/index.html \| sort -u` should show the new commit. |
| No **Klausyk ir spėk** card on the home screen | YouTube's player script did not load | An ad blocker or a network that blocks youtube.com; the page was opened as a file or with `?yt=0`. The browser console (F12) tells which. |
| The game says YouTube refused with error 153 | YouTube got no Referer | Something strips it: a privacy extension, or another proxy/CDN layer setting `Referrer-Policy: no-referrer`. `curl -sI` must show our header. |
| Ads before a song | The video's owner shows ads; you can't switch that off in an embed | The game shows the player with "wait or skip"; the clip starts after the ad. YouTube Premium accounts see no ads. |
| A song never plays | The video was deleted or its owner forbids embedding (YouTube errors 100/101/150) | The game tries the song's next video, then swaps in another song, and remembers the dead video. Fix it as below. |
| No **Kova telefonais** card on the home screen | At start the game asks `/api/ping` and hides the card when nobody answers | `curl -s https://muzikinis-zaidimas.getlumous.com/api/ping` must print `{"ok": true, "max": 6, "api": 2}`. **502 Bad Gateway** = Nginx works but the rooms server does not answer: [step 4b](#4b-the-rooms-server-for-kova-telefonais) (`systemctl status`, `journalctl`). **404** = your site file has no `location /api/` block (set up before it existed): copy it in, see [Updating](#updating-the-game-later). |
| The game says the rooms server is old (**Kambarių serveris dar senos versijos**) | The page is new, but the rooms program still runs its old code | `sudo docker restart muzikinis-rooms` (container), or `sudo systemctl restart hitu-kova-rooms` (service). The first command stops and starts the container, so Python reads the new `rooms.py`. |
| **Silpnas ryšys – jungiamasi…** shows up again and again | That screen's questions to the server get no answer in time | Usually weak Wi-Fi: move the phone closer or switch it to mobile data. If every screen shows it at once, look at the server: `curl -s https://muzikinis-zaidimas.getlumous.com/api/ping`. |
| The big screen shows a new code | The rooms server restarted and the old room could not be brought back (the big screen was closed at that time) | Join again with the new code. `journalctl -u hitu-kova-rooms --since '1 hour ago'` shows why it restarted. |
| A phone says the room is full (`kambarys pilnas`) | At most 6 phones per room | By design: `MAX_PLAYERS` in `server/rooms.py`. |
| `systemctl status`: `failed`, or `activating (auto-restart)` over and over | The program stops right after starting | `journalctl -u hitu-kova-rooms -n 30` shows its last words. `Address already in use` = another program already uses port 8787: `sudo ss -ltnp \| grep 8787` names it. |

The logs help with all of the above: `sudo tail -f /var/log/nginx/error.log` for the website, `journalctl -u hitu-kova-rooms -f` for the rooms server. `tail -f` keeps printing new lines as they arrive; stop it with Ctrl+C.

---

## YouTube inside the game: how it works

- The game uses YouTube's official **IFrame Player API** and creates **one** small player, reused for the whole game.
  - It's not recreated every round, so it's fast.
  - Replaying the same song only jumps back in time instead of loading the video again, which could also bring another ad.
- **While you guess, the video is kept off-screen** (the picture would give the answer away). After the round, **▶ Žiūrėti ir klausyti** shows it in the corner. On phones it's full width at the bottom.
- The music streams from Google to each device. Your server only sends the ~60 KB game.
- Clips start inside the song, not at the intro: at the second set for that song (`ys`), otherwise somewhere between 0:35 and 1:15. In quick rounds the start moves by a few seconds each time.
- If YouTube shows an ad, needs a tap (iPhone), or a video is dead, the game notices and tells the players what to do. The timer and the answer buttons wait until the song really plays.

**Fixing a wrong or dead video:**

- **In the game (this browser only):**
  - Open **Dainų sąrašas** (song list) → **▶ Klausyti** on the song → **Kitas įrašas** in the player bar.
  - Paste a YouTube link. Add `&t=65` (or `?t=1m5s`) to start the clips at 1:05.
  - **Atkurti numatytą** restores the default.
- **For everyone:** in `js/data.js`, edit the song's `yt:['ID1','ID2']`. The ID is the 11 characters after `v=` in a YouTube link; the first ID is used first and the others are back-ups. Optionally set `ys:65` as the clip start in seconds. Then commit and run `deploy.sh`.

**A fair warning about YouTube's rules:**
- YouTube's terms for embedded players expect the player to be shown, at least 200×200 px.
- Playing it hidden, which is the whole point of a guessing game, goes against that.
- For a private game among friends that's your call. Don't turn it into a public product in this form: a public version should show the video while it plays.

---

## Where everything is

| What | Where |
|---|---|
| Files visitors get | `/var/www/muzikinis-zaidimas` |
| Git copy (only `hitu-kova/`) | `/opt/hitu-kova-src` |
| Nginx site config | `/etc/nginx/sites-available/muzikinis-zaidimas.getlumous.com` (+ link in `sites-enabled/`) |
| Certificate | `/etc/letsencrypt/live/muzikinis-zaidimas.getlumous.com/` |
| Logs | `/var/log/nginx/access.log`, `/var/log/nginx/error.log` |
| Rooms server service | `/etc/systemd/system/hitu-kova-rooms.service` (fingerprint of the running `rooms.py`: `/var/lib/hitu-kova/rooms.sha256`) |
| Rooms server log | `journalctl -u hitu-kova-rooms` (kept by systemd's journal, not in a file of its own) |

Removing the site completely:

```bash
sudo rm /etc/nginx/sites-enabled/muzikinis-zaidimas.getlumous.com
sudo nginx -t && sudo systemctl reload nginx
sudo certbot delete --cert-name muzikinis-zaidimas.getlumous.com
sudo systemctl disable --now hitu-kova-rooms
sudo rm /etc/systemd/system/hitu-kova-rooms.service && sudo systemctl daemon-reload
sudo rm -rf /var/www/muzikinis-zaidimas /opt/hitu-kova-src /var/lib/hitu-kova
```

`disable --now` stops the rooms server and removes it from the boot list. `daemon-reload` makes systemd forget the deleted file.

`rm -rf` deletes folders with everything inside: `-r` means recursive (folders too) and `-f` means force (no questions). There is no undo, so read the paths twice before pressing Enter.

---

## What was tested, and what was not

| Part | How |
|---|---|
| **Tested** | Nginx 1.24 (Ubuntu 24.04) with this exact config. |
| | Headers, compression sizes, caching, and repeat visits (304 for the page, 0 bytes for CSS/JS). |
| | Hidden files blocked, the Let's Encrypt path open, and 404s. |
| | The game played in a browser through Nginx under the real name: all YouTube modes, on phone and desktop sizes. |
| | `deploy.sh`: first install, update (new, removed and changed files), and that only `hitu-kova/` is downloaded from GitHub. |
| | Apache 2.4.58 and the Docker `nginx:alpine` variant: the same checks. |
| | Kova telefonais behind this Nginx config and behind the Apache one: a whole game with a big screen and 4 phones through `/api/`, with live updates, speed scoring, a phone reloading mid-game and a full room. |
| | deploy.sh leaves the program out of the website: `/server/rooms.py` and `/deploy/deploy.sh` give 404. |
| | The service file: `systemd-analyze verify` (no errors) and `systemd-analyze security` (3.0 OK), with systemd 255 as on Ubuntu 24.04. |
| | Docker + Caddy 2.8.4, set up like the kainuseklys server (a Docker Compose project; the Caddyfile mounted as one file; the game and rooms containers on its network): the site added by appending to the Caddyfile, `caddy validate` and `caddy reload` without downtime, HTTPS (with Caddy's local test certificates), the HTTP → HTTPS redirect, headers and compression through Caddy. Kova telefonais with 4 phones and Laiko juosta over 2 phones through Caddy, with live updates. A Docker restart (like a reboot) brought all four containers back. Redeploying the other site (`compose up -d`, `--force-recreate`, `down` + `up`) did not disturb the game. deploy.sh downloaded from GitHub: the first install, then updates (the rooms container restarted only when `rooms.py` changed). |
| **Not tested** | Real DNS and certbot (they need your domain). Caddy's real Let's Encrypt certificate (same reason). |
| | The rooms service really running under systemd. My build machine has no running systemd, so there deploy.sh printed "No systemd here". On your server it prints whether the service runs, and step 4b shows how to check. |
| | The Oracle Linux commands, Caddy, and the Docker rooms container. |
| | **Real YouTube playback.** YouTube is not reachable from the machine I built this on. The player was tested against a fake YouTube API that behaves like the real one: playing, buffering, errors, ads, the iPhone tap. The first real check happens on your server, in step 6. |
