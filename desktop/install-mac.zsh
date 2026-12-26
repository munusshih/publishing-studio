#!/bin/zsh
# Install a per-user launcher. Project data stays in the original Mac workspace.
set -eu
here="${0:A:h}"
if (( $# != 1 )) || [[ ! -f "$1/Open Studio.command" || ! -f "$1/desk.json" ]]; then
  echo 'Usage: zsh desktop/install-mac.zsh "/path/to/built/workspace"' >&2
  exit 1
fi
workspace="${1:A}"
dest="$HOME/Applications/Social.app"
if [[ -e "$dest" || -L "$dest" ]]; then
  echo "An app already exists at $dest. Move it aside before reinstalling." >&2
  exit 1
fi
mkdir -p "$HOME/Applications"
stage=$(mktemp -d "$HOME/Applications/.social-build.XXXXXXXX")
trap 'rm -rf "$stage"' EXIT
app="$stage/Social.app"
/usr/bin/osacompile -o "$app" - <<'APPLESCRIPT'
on run
  try
    set workspace to read (path to resource "workspace.txt") as «class utf8»
    set launcher to workspace & "/Open Studio.command"
    do shell script "/bin/zsh -f " & quoted form of launcher
  on error reason
    activate
    display alert "Social couldn’t open" message reason as warning
  end try
end run
APPLESCRIPT
printf '%s' "$workspace" > "$app/Contents/Resources/workspace.txt"
# Use the existing Social mark and omit the generic script app's unused privacy prompts.
plist="$app/Contents/Info.plist"
rm -f "$app/Contents/Resources/Assets.car"
/usr/bin/plutil -remove CFBundleIconName "$plist" 2>/dev/null || true
for field in AppleEvents AppleMusic Calendars Camera Contacts HomeKit Microphone PhotoLibrary Reminders Siri SystemAdministration; do
  /usr/bin/plutil -remove "NS${field}UsageDescription" "$plist" 2>/dev/null || true
done
cp "$here/Social.icns" "$app/Contents/Resources/applet.icns"
/usr/bin/plutil -replace CFBundleIdentifier -string work.coassembly.social "$plist"
/usr/bin/plutil -replace NSDocumentsFolderUsageDescription -string 'Social opens your project files and saves edits in your existing workspace.' "$plist"
/usr/bin/codesign --force --sign - "$app"
mv "$app" "$dest"
echo "Installed $dest"
