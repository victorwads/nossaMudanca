import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { materials } from "../packages/materials/src/index.ts";

// Run from the repo root with Node 24+ and ImageMagick; appinterface is read-only.
const source = resolve(process.argv[2] ?? "../appinterface");
const samples = JSON.parse(
  readFileSync(resolve(source, "src/furnitureGrainSamples.json"), "utf8"),
);
const output = "hosting/public/materials";
mkdirSync(`${output}/swatches`, { recursive: true });
function pixelMap(id, w, h, channels, pixel) {
  const bytes = Buffer.alloc(w * h * channels);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      bytes.set(pixel(x, y), (y * w + x) * channels);
    }
  execFileSync(
    "magick",
    [
      "-size",
      `${w}x${h}`,
      "-depth",
      "8",
      `${channels === 1 ? "gray" : "rgb"}:-`,
      "-strip",
      "-define",
      "webp:lossless=true",
      `${output}/${id}.webp`,
    ],
    { input: bytes },
  );
}
const noise = (x, y) => {
  let h = Math.imul(x + 1, 0x9e3779b1) ^ Math.imul(y + 1, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 0x100000000;
};
for (const id of ["bamboo", "wood"]) {
  const packed = Buffer.from(samples[id], "base64");
  pixelMap(id, 256, 64, 1, (x, y) => {
    const i = y * 256 + x;
    return [210 + 3 * (i % 2 ? packed[i >> 1] & 15 : packed[i >> 1] >> 4)];
  });
}
pixelMap("brushed-steel", 256, 128, 1, (x, y) => {
  const i = x >> 4;
  const t = (x % 16) / 16;
  return [
    233 +
      16 * (noise(i, y) * (1 - t) + noise((i + 1) % 16, y) * t) +
      4 * noise(x, y),
  ];
});
pixelMap("black-wood", 128, 128, 1, (x, y) => [237 + 15 * noise(x, y)]);
pixelMap("weave", 64, 64, 1, (x, y) => [
  212 +
    32 * Math.sin((x * Math.PI) / 4) * Math.sin((y * Math.PI) / 4) +
    10 * noise(x, y),
]);
pixelMap("cardboard", 128, 128, 1, (x, y) => [
  220 + 28 * noise(x, y) + 5 * Math.cos((2 * Math.PI * x) / 16),
]);
pixelMap("cardboard-roughness", 64, 64, 1, (x, y) => [220 + 34 * noise(x, y)]);
const bubbleXY = (x, y) => {
  const u = (((x + (y < 32 ? 0 : 16)) % 32) - 16) / 16;
  const v = ((y % 32) - 16) / 16;
  const relief = Math.max(0, 1 - (u * u + v * v) / 0.67);
  return [u * relief, v * relief, relief];
};
pixelMap("bubble-wrap", 64, 64, 1, (x, y) => [214 + 39 * bubbleXY(x, y)[2]]);
pixelMap("bubble-wrap-normal", 64, 64, 3, (x, y) => {
  const [u, v] = bubbleXY(x, y);
  const a = u * 1.5;
  const b = v * 1.5;
  const scale = 127 / Math.hypot(a, b, 1);
  return [128 + a * scale, 128 - b * scale, 128 + scale];
});
for (const { thumbnail, color, maps } of materials) {
  execFileSync(
    "magick",
    maps?.map
      ? [
          `hosting/public${maps.map}`,
          "-resize",
          "96x96!",
          "-fill",
          color,
          "-colorize",
          "70",
          "-strip",
          "-quality",
          "76",
          `hosting/public${thumbnail}`,
        ]
      : [
          "-size",
          "96x96",
          `gradient:${color}-#eeeeee`,
          "-strip",
          "-quality",
          "76",
          `hosting/public${thumbnail}`,
        ],
  );
}
