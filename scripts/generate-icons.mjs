// Genera los íconos PNG de la PWA a partir de public/icons/icon.svg
// Uso: npm run icons   (requiere sharp, incluido con Next.js)
import sharp from "sharp";
import { readFile } from "node:fs/promises";

const svg = await readFile(new URL("../public/icons/icon.svg", import.meta.url));
const out = (n) => new URL(`../public/icons/${n}`, import.meta.url).pathname;
for (const [size, name] of [[192, "icon-192.png"], [512, "icon-512.png"], [180, "apple-touch-icon.png"], [32, "favicon-32.png"]]) {
  await sharp(svg).resize(size, size).png().toFile(out(name));
}
// Maskable: ícono con margen de seguridad del 20 % sobre fondo sólido
const inner = await sharp(svg).resize(360, 360).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: "#FFD23F" } })
  .composite([{ input: inner, gravity: "center" }]).png().toFile(out("icon-maskable-512.png"));
console.log("Íconos generados en public/icons/");
