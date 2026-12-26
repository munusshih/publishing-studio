import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

// AppKit enumerates active faces, including fonts activated outside Font Book.
// No paths, file contents or user-supplied arguments cross this boundary.
// Send each family name once across the size-limited process pipe.
const list = `
ObjC.import('AppKit');
var manager=$.NSFontManager.sharedFontManager;
var families=ObjC.deepUnwrap(manager.availableFontFamilies);
var rows=[];
families.forEach(function(family){
 if(family[0]==='.')return;
 var members=ObjC.deepUnwrap(manager.availableMembersOfFontFamily(family));
 if(members && members.length) rows.push([family,members.map(function(face){return [face[0],face[1]];})]);
});
JSON.stringify(rows);`;
let reading;
export function installedFonts() {
  return (reading ||= readCatalog().finally(() => {
    reading = undefined;
  }));
}
async function readCatalog() {
  const { stdout } = await promisify(execFile)(
    '/usr/bin/osascript',
    ['-l', 'JavaScript', '-e', list],
    { timeout: 20000, maxBuffer: 8 * 1024 * 1024 },
  );
  return JSON.parse(stdout).flatMap(([family, members]) =>
    members.map(([postscriptName, style]) => ({
      family,
      postscriptName,
      style,
    })),
  );
}
