#!/usr/bin/env bash
# Hitų kova – install or update the game on your server.
#
#   sudo bash deploy.sh
#
# Run the same command for the first install and for every later update.
# It downloads ONLY the hitu-kova/ folder from GitHub (the rest of the repository,
# including keylogger.exe in its root, is never downloaded), copies the game into
# the folder the web server serves, and stamps a version on the CSS/JS links so
# browsers pick up the new files.
#
# Settings can be changed without editing the file, for example:
#   sudo BRANCH=main bash deploy.sh
#   sudo WEB=/var/www/kitas-katalogas bash deploy.sh

set -euo pipefail   # stop at the first error, treat unset variables as errors

REPO="${REPO:-https://github.com/juliuzzak/Summer-project-logger-.git}"
BRANCH="${BRANCH:-claude/wonderful-heisenberg-52a404}"
SRC="${SRC:-/opt/hitu-kova-src}"            # git working copy (only hitu-kova/ inside)
WEB="${WEB:-/var/www/muzikinis-zaidimas}"   # the folder Nginx serves (its "root")

need() {
  command -v "$1" >/dev/null 2>&1 || { echo "Missing program '$1'. Install it with: sudo apt install -y $2   (Oracle Linux: sudo dnf install -y $2)" >&2; exit 1; }
}
main() {
  need git git
  need rsync rsync

  if [ ! -d "$SRC/.git" ]; then
    echo "==> First install: downloading branch '$BRANCH' into $SRC"
    # --depth 1          only the newest commit, not the whole history
    # --filter=blob:none  file contents are downloaded only when they are checked out
    # --no-checkout       do not put any files on disk yet
    git clone --depth 1 --filter=blob:none --no-checkout --branch "$BRANCH" "$REPO" "$SRC"
    # "Sparse checkout": tell git to put only hitu-kova/ on disk. Written by hand
    # (instead of "git sparse-checkout set") so it works with old and new git versions.
    git -C "$SRC" config core.sparseCheckout true
    git -C "$SRC" config core.sparseCheckoutCone false
    printf '/hitu-kova/\n' > "$SRC/.git/info/sparse-checkout"
    git -C "$SRC" reset --hard HEAD
  else
    echo "==> Update: fetching the newest version of '$BRANCH'"
    git -C "$SRC" fetch --depth 1 origin "$BRANCH"
    git -C "$SRC" reset --hard FETCH_HEAD
  fi

  VER="$(git -C "$SRC" rev-parse --short HEAD)"
  echo "==> Version $VER: copying the game to $WEB"
  mkdir -p "$WEB"
  # -a keeps permissions and times, --delete removes files that no longer exist in the game.
  # index.html is left out here and written last (below), so it never points to files not yet copied.
  rsync -a --delete --exclude '/deploy/' --exclude '/README.md' --exclude '/index.html' "$SRC/hitu-kova/" "$WEB/"

  # Cache busting: css/style.css -> css/style.css?v=<version>, js/app.js -> js/app.js?v=<version> ...
  # The stamped page is written to a temporary file and then renamed: a rename is instant,
  # so a visitor gets either the old page or the new one, never a half-written file.
  sed -E "s#(href|src)=\"((css|js)/[A-Za-z0-9_.-]+\.(css|js))(\?v=[^\"]*)?\"#\1=\"\2?v=$VER\"#g" \
    "$SRC/hitu-kova/index.html" > "$WEB/.index.html.new"
  mv "$WEB/.index.html.new" "$WEB/index.html"

  # Folders 755 and files 644: everyone (including the web server user) may read, only root may change.
  find "$WEB" -type d -exec chmod 755 {} +
  find "$WEB" -type f -exec chmod 644 {} +

  echo "==> Done. Version $VER is live in $WEB"
  echo "    Check: curl -sI http://localhost/ -H 'Host: muzikinis-zaidimas.getlumos.com' | head -n 1"
}

# Bash reads a script piece by piece while it runs, and an update replaces this very file
# (git reset above). Bash reads the whole main() function before running it, and this last line
# is read in one go too, so the new file on disk cannot confuse the run that is in progress.
main "$@"; exit
