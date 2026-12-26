#!/bin/zsh
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
url="http://localhost:4175DESK_PATH"
ready() { /usr/bin/curl -sf --max-time 4 -o /dev/null "${url}projects"; }
if ! ready; then
  if ! command -v node >/dev/null; then
    echo "Studio requires Node.js. Install Node 22 and open this file again."
    exit 1
  fi
  /usr/bin/nohup node ./server.mjs 4175 > "${TMPDIR:-/tmp}/social-desk.log" 2>&1 </dev/null &
  for i in {1..100}; do
    ready && break
    /bin/sleep 0.15
  done
fi
if ready; then
  /usr/bin/open "$url"
else
  echo "Could not open Studio. Check that this folder is downloaded and another desk is not already running."
  exit 1
fi
