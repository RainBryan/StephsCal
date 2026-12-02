/**
 * A sample wallpaper (a dusk sky over hills) as a picture, for the Appearance
 * page's live preview and the dev previews, so
 * liquid glass has something to bend, just like a real wallpaper. 1920×1080.
 */
const W = 1920;
const H = 1080;

const hill = (color: string, opacity: number, pts: Array<[number, number]>) =>
  `<polygon fill="${color}" fill-opacity="${opacity}" points="${[...pts, [100, 100], [0, 100]].map(([x, y]) => `${(x / 100) * W},${(y / 100) * H}`).join(" ")}"/>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3f6b"/><stop offset="0.42" stop-color="#6a5a9a"/><stop offset="0.72" stop-color="#d98fa0"/><stop offset="1" stop-color="#f3c19a"/></linearGradient>
<radialGradient id="glow" cx="0.72" cy="0.3" r="0.5" gradientTransform="translate(0.72 0.3) scale(1 0.75) translate(-0.72 -0.3)"><stop offset="0" stop-color="#ffd6aa" stop-opacity="0.55"/><stop offset="0.7" stop-color="#ffd6aa" stop-opacity="0"/></radialGradient>
<radialGradient id="cool" cx="0.15" cy="0.2" r="0.42" gradientTransform="translate(0.15 0.2) scale(1 0.8) translate(-0.15 -0.2)"><stop offset="0" stop-color="#96b4ff" stop-opacity="0.35"/><stop offset="0.7" stop-color="#96b4ff" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<rect width="${W}" height="${H}" fill="url(#glow)"/>
<rect width="${W}" height="${H}" fill="url(#cool)"/>
${hill("#7b5f93", 0.75, [[0, 78], [12, 70], [24, 74], [38, 62], [52, 70], [66, 60], [80, 68], [92, 63], [100, 66]])}
${hill("#56456f", 0.9, [[0, 86], [14, 80], [30, 84], [44, 76], [60, 83], [74, 77], [88, 82], [100, 78]])}
${hill("#3b3152", 1, [[0, 93], [18, 89], [36, 92], [54, 87], [72, 91], [90, 88], [100, 90]])}
</svg>`;

export const SAMPLE_WALLPAPER = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
