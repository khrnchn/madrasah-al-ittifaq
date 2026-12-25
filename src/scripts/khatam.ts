type Point = [number, number];

export type Khatam = {
  ax: number; ay: number;
  bx: number; by: number;
  half: number;
  angle: number;
  width: number;
  // 0 = square B simply lies over square A, 1 = the two are fully woven
  bind: number;
  a: string; b: string; ground: string;
};

const square = (x: number, y: number, half: number, angle: number): Point[] =>
  [0, 1, 2, 3].map((i) => {
    const t = angle + Math.PI / 4 + (i * Math.PI) / 2;
    return [x + half * Math.SQRT2 * Math.cos(t), y + half * Math.SQRT2 * Math.sin(t)];
  });

const trace = (ctx: CanvasRenderingContext2D, pts: Point[]) => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
};

export function drawKhatam(ctx: CanvasRenderingContext2D, k: Khatam) {
  const A = square(k.ax, k.ay, k.half, 0);
  const B = square(k.bx, k.by, k.half, k.angle);
  const ribbon = (pts: Point[], color: string) => {
    ctx.lineJoin = 'miter';
    trace(ctx, pts);
    ctx.strokeStyle = k.ground;
    ctx.lineWidth = k.width * 1.5;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = k.width;
    ctx.stroke();
  };
  ribbon(A, k.a);
  ribbon(B, k.b);
  if (k.bind <= 0) return;

  const crossings: Point[] = [];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const [p, p2, q, q2] = [A[i], A[(i + 1) % 4], B[j], B[(j + 1) % 4]];
      const r = [p2[0] - p[0], p2[1] - p[1]];
      const s = [q2[0] - q[0], q2[1] - q[1]];
      const d = r[0] * s[1] - r[1] * s[0];
      if (Math.abs(d) < 1e-6) continue;
      const t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / d;
      const u = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / d;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) crossings.push([p[0] + t * r[0], p[1] + t * r[1]]);
    }
  }
  const mx = (k.ax + k.bx) / 2;
  const my = (k.ay + k.by) / 2;
  crossings.sort((m, n) => Math.atan2(m[1] - my, m[0] - mx) - Math.atan2(n[1] - my, n[0] - mx));

  // Bringing A back over B at every other crossing is what makes the weave.
  ctx.save();
  ctx.beginPath();
  crossings.forEach(([x, y], i) => {
    if (i % 2) return;
    ctx.moveTo(x, y);
    ctx.arc(x, y, k.width * 1.75 * k.bind, 0, Math.PI * 2);
  });
  ctx.clip();
  ribbon(A, k.a);
  ctx.restore();
}

export function fitCanvas(canvas: HTMLCanvasElement) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const { width, height } = canvas.getBoundingClientRect();
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}
