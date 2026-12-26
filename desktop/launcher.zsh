#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
url="http://localhost:4175DESK_PATH"
ready() {
  [[ "$(/usr/bin/curl --noproxy '*' -sf --max-time 2 "${url}ready")" == '{"ready":true}' ]]
}
if ! ready; then
  if ! command -v node >/dev/null; then
    echo "Social requires Node.js. Install Node 22 or newer and try again."
    exit 1
  fi
  /usr/bin/nohup node ./server.mjs 4175 > "${TMPDIR:-/tmp}/social-desk.log" 2>&1 </dev/null &!
  pid=$!
  # iCloud may need a moment to download the server after a restart.
  for i in {1..160}; do
    ready && break
    kill -0 "$pid" 2>/dev/null || break
    /bin/sleep 0.2
  done
fi
if ready; then
  /usr/bin/open "$url"
else
  echo "Social couldn’t start. Make sure the workspace is downloaded and port 4175 is available."
  exit 1
fi
