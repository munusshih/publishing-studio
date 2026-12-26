import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

// AppKit enumerates active faces, including fonts activated outside Font Book.
// No paths, file contents or user-supplied arguments cross this boundary.
const list = `
ObjC.import('AppKit');
var manager=$.NSFontManager.sharedFontManager;
var families=ObjC.deepUnwrap(manager.availableFontFamilies);
var rows=[];
families.forEach(function(family){
 if(family[0]==='.')return;
 var members=ObjC.deepUnwrap(manager.availableMembersOfFontFamily(family));
 (members||[]).forEach(function(face){
  rows.push({family:family,postscriptName:face[0],style:face[1]});
 });
});
JSON.stringify(rows);`;
export async function installedFonts() {
  const { stdout } = await promisify(execFile)(
    '/usr/bin/osascript',
    ['-l', 'JavaScript', '-e', list],
    { timeout: 20000, maxBuffer: 8 * 1024 * 1024 },
  );
  return JSON.parse(stdout);
}
