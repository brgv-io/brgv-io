// node apps/web/scripts/link-preview.cjs
// Draws brgv.io's link preview as brand design/brand-kit/build.js draws link-preview-1200x630.png, with one change: the
// role line is the CV's, "Product engineer. Thinking in systems; building with agents." It reads the kit's logo and
// tokens (brand design beside brgv-io in ~/labs, or BRAND_KIT=<its brand-kit folder>) and writes app/opengraph-image.png and app/twitter-image.png.
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const kit = process.env.BRAND_KIT || path.join(__dirname, '../../../../brand design/brand-kit'), app = path.join(__dirname, '../app');
if (!fs.existsSync(path.join(kit, 'tokens', 'brgv.css'))) throw new Error('No brand kit at ' + kit + '. Clone brand design beside brgv-io, or set BRAND_KIT.');
const fileUrl = (...p) => 'file://' + encodeURI(path.join(kit, ...p));
function browser() {
  const c = [process.env.CHROME], pw = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  if (fs.existsSync(pw)) for (const d of fs.readdirSync(pw).sort().reverse()) if (/headless_shell/.test(d)) for (const s of fs.readdirSync(path.join(pw, d))) c.push(path.join(pw, d, s, 'headless_shell'));
  c.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  return c.find(p => p && fs.existsSync(p));
}
const pageHead = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="${fileUrl('tokens', 'brgv.css')}"><style>body{margin:0;background:#000;color:#fff;overflow:hidden}</style>`;
const ROLE = ['Product engineer.', 'Thinking in systems;', 'building with agents.'];
const mainLogo = w => `<img src="${fileUrl('logo', 'brgv-main.svg')}" alt="" style="flex:none;width:${w}px;height:auto;aspect-ratio:1024/675.6">`;
const role = (big, small, align = 'left') => `<div style="text-align:${align}"><p style="margin:0;font:var(--display);font-size:${big}px;line-height:1.2;white-space:nowrap">${ROLE[0]}</p>`
  + `<p style="margin:${Math.round(big * .3)}px 0 0;font:var(--title);font-size:${small}px;line-height:1.35;color:var(--text-muted);white-space:nowrap">${ROLE.slice(1).join('<br>')}</p></div>`;
const centred = (w, h, inner) => `${pageHead}<body><div style="width:${w}px;height:${h}px;display:flex;flex-direction:column;align-items:center;justify-content:center">${inner}</div>`;
const banner = (logoW, big, small, gap) => `<div style="display:flex;align-items:center;gap:${gap}px">${mainLogo(logoW) + role(big, small)}</div>`;
let out; const page = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'brgv-preview-')), 'p.html');
fs.writeFileSync(page, centred(1200, 630, banner(540, 46, 30, 64)));
execFileSync(browser(), ['--headless', '--hide-scrollbars', '--force-device-scale-factor=1', '--force-color-profile=srgb', '--force-prefers-reduced-motion', '--virtual-time-budget=15000',
  '--default-background-color=000000ff', '--window-size=1200,630', '--screenshot=' + (out = path.join(app, 'opengraph-image.png')), 'file://' + page], { stdio: 'ignore' });
fs.copyFileSync(out, path.join(app, 'twitter-image.png'));
console.log('wrote app/opengraph-image.png and app/twitter-image.png');
