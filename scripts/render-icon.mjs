// Renders src-tauri/icons/icon.svg to a 1024x1024 PNG (opaque, as iOS requires).
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync } from 'node:fs';
const svg = readFileSync('src-tauri/icons/icon.svg');
const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1024 }, background: '#0b0b0f' }).render().asPng();
writeFileSync('src-tauri/icons/icon.png', png);
console.log('icon.png written', png.length, 'bytes');
