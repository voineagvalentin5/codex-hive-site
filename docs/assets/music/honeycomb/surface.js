// One surface function for steps 8 to 10. Units: hex size 1, star plane z = 0, y up.
export const H = 13;                    // half the gap between the two stars
export const TORUS = { R: 19, r: 10.5 }, HORN = { R: 15.6, r: 15 };
const TIP = 3, NOTCH = Math.sqrt(3), W = Math.PI / 6;
const lerp = (a, b, t) => a + (b - a) * t, cl = t => Math.max(0, Math.min(1, t)), sm = t => (t = cl(t), t * t * (3 - 2 * t));
export { lerp, cl, sm };
// Fractional star ring of any point: 1 on ring 1, 12 on the rim.
export function ringOf(rho, th) {
  let a = ((th % (2 * W)) + 2 * W) % (2 * W); if (a > W) a = 2 * W - a;
  const px = rho * Math.cos(a), py = rho * Math.sin(a), b = py / (NOTCH * Math.sin(W));
  return (px - b * NOTCH * Math.cos(W)) / TIP + b;
}
// s: { part 0..1, sink 0..1, close 0..1, horn 0..1 }. (x, y) = where the cell sits on screen when flat.
export function P(x, y, second, s) {
  const rho = Math.hypot(x, y) || 1e-6, th = Math.atan2(y, x), k = ringOf(rho, th), sg = second ? -1 : 1;
  const zf = H * (1 - Math.exp(-rho / 7));
  const rA = rho, zA = lerp(H * s.part, zf, s.sink) * sg;           // one flat star, two parted stars, then funnel
  const R = lerp(TORUS.R, HORN.R, s.horn), r = lerp(TORUS.r, HORN.r, s.horn), ph = Math.PI * k / 12;
  const w = sm(s.close * 1.5 - 0.5 * (1 - cl(k / 12)));             // the rims lead, the centre follows
  const rr = lerp(rA, R - r * Math.cos(ph), w), z = lerp(zA, sg * r * Math.sin(ph), w);
  return [rr * Math.cos(th), rr * Math.sin(th), z];
}
// Instance matrix columns: the surface's own x and y directions, so tiles stretch with it and never gap.
export function frame(x, y, second, s, lift) {
  const e = 0.05, a = P(x + e, y, second, s), b = P(x - e, y, second, s), c = P(x, y + e, second, s), d = P(x, y - e, second, s), p = P(x, y, second, s);
  const X = [0, 1, 2].map(i => (a[i] - b[i]) / (2 * e)), Y = [0, 1, 2].map(i => (c[i] - d[i]) / (2 * e));
  let n = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]];
  const l = Math.hypot(...n) || 1, sg = second ? -1 : 1; n = n.map(v => v / l * sg);
  return { p: p.map((v, i) => v + n[i] * lift), X, Y, n };
}
