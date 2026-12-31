import Color from "../src/util/Color";
import { getBackgroundColorFromAncestry, getBestFocusColor } from "../src/FocusColorUtils";

let failures = 0;
type RGBA = [number, number, number, number];
const css = ([r, g, b, a]: RGBA) => `rgba(${r}, ${g}, ${b}, ${a})`;
// index 0 is the focused element itself, which is skipped
const compute = (layers: string[]) =>
  getBackgroundColorFromAncestry({
    elements: [],
    styles: ["rgb(1, 2, 3)", ...layers].map((backgroundColor) => ({ backgroundColor }) as any),
  });
// Reference: paint the layers bottom to top on an opaque white canvas, like a browser does
function paint(layers: RGBA[]) {
  let out = [255, 255, 255];
  for (const [r, g, b, a] of [...layers].reverse()) out = [r, g, b].map((c, i) => c * a + out[i] * (1 - a));
  return out;
}
function check(name: string, layers: RGBA[], verbose = true) {
  const c = compute(layers.map(css));
  const want = paint(layers);
  const ok = [c.red, c.green, c.blue].every((v, i) => Math.abs(v - want[i]) < 0.5) && Math.abs(c.alpha - 1) < 1e-9;
  if (!ok) failures++;
  if (verbose) {
    const f = (v: number[]) => v.map((x) => x.toFixed(1)).join(",");
    console.log(ok ? "ok  " : "FAIL", name, "got", f([c.red, c.green, c.blue]), "want", f(want),
      "ring", getBestFocusColor(c), "want", getBestFocusColor(new Color(want[0], want[1], want[2], 1)));
  }
  return ok;
}
const clear: RGBA = [0, 0, 0, 0];
check("opaque parent", [[255, 0, 0, 1]]);
check("no backgrounds", [clear, clear, clear]);
check("translucent red, transparent ancestors", [[255, 0, 0, 0.5], clear, clear, clear]);
check("translucent red on opaque white body", [[255, 0, 0, 0.8], clear, [255, 255, 255, 1]]);
check("translucent blue on opaque dark body", [[0, 0, 255, 0.6], [20, 20, 20, 1], [255, 255, 255, 1]]);
check("two translucent layers", [[0, 0, 0, 0.5], [255, 0, 0, 0.5]]);

let seed = 7;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
let bad = 0;
for (let i = 0; i < 20000; i++) {
  const layers = Array.from({ length: 1 + Math.floor(rnd() * 6) }, (): RGBA => {
    const a = [0, 1, Math.round(rnd() * 94) / 100][Math.floor(rnd() * 3)];
    return a === 0 ? clear : [Math.floor(rnd() * 256), Math.floor(rnd() * 256), Math.floor(rnd() * 256), a];
  });
  if (!check("random", layers, false)) bad++;
}
console.log(`RESULT random stacks mismatching reference: ${bad}/20000, total failures ${failures}`);
process.exit(failures ? 1 : 0);
