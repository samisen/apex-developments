/**
 * Changes the codes used on this computer: the one visitors type to see the
 * site before launch, or the local admin panel's.
 *
 *   npm run password            the site's access code
 *   npm run password -- admin   the local admin panel's
 *
 * It asks without showing what is typed and writes it to .env, which git
 * ignores. The published site has its own two, set in Cloudflare:
 * SITE_PASSWORD and ADMIN_PASSWORD (see README).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../.env', import.meta.url);
const MIN = 8;

/** Reads one line from the terminal, showing nothing. */
function ask(question) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    let text = '';
    stdin.setRawMode(true);
    stdout.write(question);
    stdin.setEncoding('utf8');
    stdin.resume();
    const read = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\u0003') {
          stdout.write('\nNothing was changed.\n');
          process.exit(1);
        } else if (ch === '\r' || ch === '\n') {
          stdin.off('data', read);
          stdin.setRawMode(false);
          stdin.pause();
          stdout.write('\n');
          return resolve(text.trim());
        } else if (ch === '\u007f' || ch === '\b') text = [...text].slice(0, -1).join('');
        else if (ch >= ' ') text += ch;
      }
    };
    stdin.on('data', read);
  });
}

const stop = (why) => {
  console.log(`${why} Nothing was changed.`);
  process.exit(1);
};

if (!process.stdin.isTTY) stop('Run this in a terminal, so the password can be typed.');
const name = process.argv[2] === 'admin' ? 'ADMIN_PASSWORD' : 'SITE_PASSWORD';
const password = await ask(`New ${name} (not shown while you type): `);
if (password.length < MIN) stop(`Use at least ${MIN} characters.`);
if (/["'#\s]/.test(password)) stop('Leave out spaces, quotes and #.');
if ((await ask('The same again: ')) !== password) stop('The two were not the same.');

const before = existsSync(FILE) ? readFileSync(FILE, 'utf8') : '';
const others = before.split('\n').filter((l) => l.trim() && !l.startsWith(`${name}=`));
writeFileSync(FILE, `${[...others, `${name}=${password}`].join('\n')}\n`, { mode: 0o600 });
console.log('Done. It works the next time the site is started or built.');
