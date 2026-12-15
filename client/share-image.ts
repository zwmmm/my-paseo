import { renderMarkdown, type ShareMessage } from './share';

export const backgrounds = {
  aurora: ['#a6e5dc', '#cee6ff', '#bdb4fa'],
  sunset: ['#ffdda3', '#ffbfbd', '#dec7ff'],
  ocean: ['#96def7', '#89aaf5', '#475ec1'],
  plain: ['#f1f3f6', '#f1f3f6', '#f1f3f6'],
};

type ShareFonts = { sans: string; mono: string; content: number; code: number; base: number };
const width = 560;

const styles = `
  .poster {
    --paper:#fff; --ink:#20232e; --muted:#687083; --accent:#5845c0;
    --bubble:#efeffc; --tint:#f4f5fa; --rule:#dfe2ed;
    box-sizing:border-box; width:${width}px; padding:20px; text-align:left;
    color:var(--ink); font:var(--content)/1.55 var(--sans); overflow-wrap:anywhere; line-break:strict;
  }
  .poster.dark {
    --paper:#171921; --ink:#f2f3fa; --muted:#a7adc1; --accent:#beb3ff;
    --bubble:#323349; --tint:#242735; --rule:#383c4e;
  }
  .card { padding:22px 26px 0; background:var(--paper); border-radius:20px; box-shadow:0 5px 16px #1a204329 }
  .message + .message { margin-top:24px }
  .question { white-space:pre-wrap; width:fit-content; max-width:85%; margin-left:auto; padding:9px 14px; background:var(--bubble); border-radius:14px }
  .question + .answer { margin-top:14px }
  .author { color:var(--accent); font-size:var(--base); font-weight:700; margin-bottom:6px }
  .author svg { width:1.2cap; height:1.2cap; vertical-align:-.1cap; margin-right:6px }
  .md :where(p,h1,h2,h3,h4,h5,h6,ul,ol,blockquote,pre,table) { margin:0 }
  .md > * + *, .md blockquote > * + *, .md li > * + * { margin-top:.65em }
  .md :is(h1,h2,h3,h4,h5,h6) { line-height:1.35; font-weight:700 }
  .md h1 { font-size:1.55em } .md h2 { font-size:1.35em } .md h3 { font-size:1.18em }
  .md :is(h4,h5,h6) { font-size:1em }
  .md :is(ul,ol) { padding-left:1.6em }
  .md li + li, .md li > :is(ol,ul) { margin-top:.2em }
  .md li:has(> .task) { list-style:none }
  .md .task { display:inline-block; width:1.2em; margin-left:-1.4em; color:var(--accent) }
  .md li::marker { color:var(--accent); font-weight:600 }
  .md blockquote { border-left:3px solid var(--accent); padding:.5em .8em; background:var(--tint); border-radius:0 8px 8px 0 }
  .md .link { color:var(--accent); text-decoration:underline; text-underline-offset:2px }
  .md code { font:var(--code)/1.55 var(--mono); color:var(--accent); padding:.12em .35em; border-radius:5px; background:var(--tint) }
  .md pre { white-space:pre-wrap; tab-size:2; padding:12px 14px; background:var(--tint); border-radius:10px; font:var(--code)/1.55 var(--mono) }
  .md pre code { padding:0; color:inherit; background:none }
  .md table { border-collapse:collapse; width:100%; font-size:.93em }
  .md th, .md td { padding:.38em .6em; border:1px solid var(--rule); vertical-align:top }
  .md tr:not(:has(> :nth-child(5))) th { min-width:3em }
  .md th { background:var(--tint) } .md th:not([align]) { text-align:left }
  .signature { display:flex; align-items:center; gap:5px; border-top:1px solid var(--rule); margin-top:18px; padding:9px 0; font-size:var(--base); color:var(--muted); font-weight:600 }
  .signature i { width:6px; height:6px; border-radius:50% } .signature i:first-child { margin-left:auto }
`;

function poster(messages: ShareMessage[], background: keyof typeof backgrounds, dark: boolean, fonts: ShareFonts) {
  const root = document.createElement('div');
  root.className = dark ? 'poster dark' : 'poster';
  root.style.background = `linear-gradient(to bottom right,${backgrounds[background]})`;
  for (const [name, value] of Object.entries(fonts)) {
    root.style.setProperty('--' + name, typeof value === 'number' ? value + 'px' : value);
  }
  const style = document.createElement('style');
  style.textContent = styles;
  const card = document.createElement('div');
  card.className = 'card';
  root.append(style, card);
  for (const { role, text } of messages) {
    const row = document.createElement('div');
    if (role === 'user') {
      row.className = 'message question';
      row.textContent = text;
    } else {
      row.className = 'message answer';
      row.innerHTML = '<div class="author"><svg viewBox="0 0 16 16" fill="currentColor"><path d="M8 0Q9 7 16 8Q9 9 8 16Q7 9 0 8Q7 7 8 0Z"/></svg>AI</div>';
      const body = document.createElement('div');
      body.className = 'md';
      body.innerHTML = renderMarkdown(text);
      row.append(body);
    }
    card.append(row);
  }
  const signature = document.createElement('div');
  signature.className = 'signature';
  signature.textContent = 'Paseo';
  for (const color of backgrounds[background]) {
    const dot = document.createElement('i');
    dot.style.background = color;
    signature.append(dot);
  }
  card.append(signature);
  return root;
}

export async function renderShareImage(messages: ShareMessage[], background: keyof typeof backgrounds, dark: boolean, fonts: ShareFonts) {
  const root = poster(messages, background, dark, fonts);
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none';
  host.attachShadow({ mode: 'closed' }).append(root);
  document.body.append(host);
  let height: number;
  try {
    await document.fonts.ready;
    height = Math.ceil(root.getBoundingClientRect().height);
  } finally {
    host.remove();
  }
  if (height > 16000) return null;
  const scale = Math.min(2, 16000 / height, Math.sqrt(16000000 / (width * height)));
  const html = new XMLSerializer().serializeToString(root);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.floor(width * scale)}" height="${Math.floor(height * scale)}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none"><foreignObject width="100%" height="100%">${html}</foreignObject></svg>`;
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await image.decode();
  return image;
}
