import fs from 'node:fs';
import path from 'node:path';

export function fontNotices(root = process.cwd()) {
  const dir = path.join(root, 'src/fonts');
  return (
    fs
      .readdirSync(dir)
      .filter((name) => name.endsWith('-LICENSE.txt'))
      .sort()
      .map(
        (name) =>
          name + '\n\n' + fs.readFileSync(path.join(dir, name), 'utf8').trim(),
      )
      .join('\n\n') + '\n'
  );
}
