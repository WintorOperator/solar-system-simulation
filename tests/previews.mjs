// Every preview that is online, and the website itself: does it start without an error, does it draw, does it name today's sources?
// Previews borrow maps and records from the real page, so any change there can break them. Run this after every merge.
// All:  node tests/previews.mjs        One of them:  node tests/previews.mjs sky-and-light        What there is:  node tests/previews.mjs --list
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, test } from './base.mjs';

const folder = path.join(ROOT, 'preview');
const is = name => fs.existsSync(path.join(folder, name, 'index.html'));
const names = fs.existsSync(folder) ? fs.readdirSync(folder).filter(is) : [];
const html = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
/** What the page names under "Where it all comes from". */
const credits = file =>
  [...(html(file).match(/Where it all comes from[\s\S]*?<\/ul>/)?.[0] ?? '').matchAll(/<li[^>]*>\s*<b>(.*?)<\/b>/g)].map(m => m[1].replace(/<[^>]+>/g, '').trim());

const pages = { website: '', ...(is('.') ? { preview: 'preview/' } : {}), ...Object.fromEntries(names.map(n => [n, `preview/${n}/`])) };
const parts = Object.entries(pages).map(([name, page]) => [
  name,
  {
    what: page ? `The preview at /${page}` : 'The website itself',
    sizes: ['1280x800', '412x892'],
    how: { page, draw: 'small', graphics: 'low' },
    async run({ page: p, ev, wait, say, visit, shot }) {
      say('it starts', await ev(() => !!solar.view), await p.textContent('#name'));
      for (const n of ['earth', 'saturn']) {
        await visit(n, {}, 1500);
        const dark = await ev(() => {
          // the middle of the picture, read back from the drawing
          const P = solar.picture;
          const gl = P.renderer.getContext();
          const [W, H] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
          const dots = new Uint8Array(40 * 40 * 4);
          P.draw(solar.stage.scene, 0);
          gl.readPixels((W >> 1) - 20, (H >> 1) - 20, 40, 40, gl.RGBA, gl.UNSIGNED_BYTE, dots);
          return Math.max(...dots.filter((_, i) => i % 4 < 3));
        });
        say(`${n} is on the picture`, dark > 30, `brightest dot in the middle ${dark} of 255`);
        await shot(`preview-${name}-${n}`);
      }
      await p.click('[data-open=about]');
      await wait(500);
      const about = await ev(() => {
        const a = document.querySelector('#about');
        return { open: a.getBoundingClientRect().width > 0, wide: a.scrollWidth - a.clientWidth };
      });
      say('About opens, and nothing sticks out', about.open && about.wide <= 0);
      const missing = credits('index.html').filter(c => !credits(`${page}index.html`).includes(c));
      say(
        'it names every source that the website names',
        credits('index.html').length > 30 && !missing.length,
        missing.length ? `missing: ${missing.join(', ')}. python build/sources.py --credits copies them` : `${credits('index.html').length} names`,
      );
    },
  },
]);
export default await test(import.meta.url, Object.fromEntries(parts));
