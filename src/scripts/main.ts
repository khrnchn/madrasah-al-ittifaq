import { drawKhatam, fitCanvas } from './khatam';

const YELLOW = '#ffcc14';
const GREEN = '#17803a';
const BLACK = '#0b0b0a';
const QUARTER = Math.PI / 4;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 4);
const easeInOut = (t: number) => ((t = clamp(t)), t * t * (3 - 2 * t));

/* Hero: loose squares turn into a star-and-cross field, spreading from the big khatam */
{
  const canvas = document.querySelector<HTMLCanvasElement>('#hero-canvas')!;
  const star = document.querySelector<HTMLElement>('#hero-star')!;
  let view = fitCanvas(canvas);
  let cx = 0, cy = 0, half = 0, cell = 0;
  let visible = true, frame = 0;
  let pointer: [number, number] | null = null;
  let touch = 0;
  const start = performance.now();

  const measure = () => {
    view = fitCanvas(canvas);
    const c = canvas.getBoundingClientRect();
    const s = star.getBoundingClientRect();
    cx = s.left - c.left + s.width / 2;
    cy = s.top - c.top + s.height / 2;
    half = s.width / 2 / Math.SQRT2 / 1.12;
    cell = Math.max(64, Math.min(112, view.width / 13));
  };

  const draw = (now: number) => {
    frame = 0;
    const t = still ? 99 : (now - start) / 1000;
    const { ctx, width, height } = view;
    ctx.clearRect(0, 0, width, height);

    touch += ((pointer ? 1 : 0) - touch) * 0.08;
    // Star tips touch their neighbours only when half = cell / (2 * sqrt 2)
    const h = cell / (2 * Math.SQRT2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#d9a500';
    ctx.beginPath();
    for (let y = cy % cell - cell; y < height + cell; y += cell) {
      for (let x = cx % cell - cell; x < width + cell; x += cell) {
        const dist = Math.hypot(x - cx, y - cy);
        let angle = QUARTER * easeOut((t - 0.5 - dist / 700) / 1.3);
        if (pointer && !still) {
          const near = clamp(1 - Math.hypot(x - pointer[0], y - pointer[1]) / 230);
          angle += QUARTER * easeInOut(near) * touch;
        }
        ctx.rect(x - h, y - h, h * 2, h * 2);
        for (let i = 0; i < 5; i++) {
          const a = angle + QUARTER + (i * Math.PI) / 2;
          const px = x + h * Math.SQRT2 * Math.cos(a);
          const py = y + h * Math.SQRT2 * Math.sin(a);
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
      }
    }
    ctx.stroke();

    const turn = easeOut(t / 1.7);
    ctx.fillStyle = YELLOW;
    ctx.beginPath();
    for (const a of [0, QUARTER * turn]) {
      for (let i = 0; i < 4; i++) {
        const r = a + QUARTER + (i * Math.PI) / 2;
        const px = cx + half * 1.12 * Math.SQRT2 * Math.cos(r);
        const py = cy + half * 1.12 * Math.SQRT2 * Math.sin(r);
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath();
    }
    ctx.fill();
    drawKhatam(ctx, {
      ax: cx, ay: cy, bx: cx, by: cy, half,
      angle: QUARTER * turn, width: half * 0.17, bind: easeInOut((t - 0.9) / 0.6),
      a: GREEN, b: BLACK, ground: YELLOW,
    });

    if (visible && !still && (t < 5 || touch > 0.01 || pointer)) frame = requestAnimationFrame(draw);
  };
  const request = () => { if (!frame) frame = requestAnimationFrame(draw); };

  const hero = canvas.parentElement!;
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const c = canvas.getBoundingClientRect();
    pointer = [e.clientX - c.left, e.clientY - c.top];
    request();
  });
  hero.addEventListener('pointerleave', () => { pointer = null; request(); });
  new ResizeObserver(() => { measure(); request(); }).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) request(); }).observe(canvas);
  measure();
  request();
}

/* Scroll-driven scenes: the crest binding together, and the 30 juzuk ring */
{
  const section = document.querySelector<HTMLElement>('#tentang')!;
  const canvas = document.querySelector<HTMLCanvasElement>('#ikat-canvas')!;
  const crest = document.querySelector<HTMLImageElement>('#lambang')!;
  const ring = document.querySelector<SVGElement>('#juzuk')!;
  const petals = [...ring.querySelectorAll<SVGElement>('.petal')];
  const count = document.querySelector<HTMLElement>('#juzuk-count')!;
  let view = fitCanvas(canvas);
  let queued = false;

  const draw = () => {
    queued = false;
    const box = section.getBoundingClientRect();
    const p = still ? 1 : clamp(-box.top / (box.height - innerHeight));
    const { ctx, width, height } = view;
    const join = easeInOut(p / 0.42);
    const settle = easeInOut((p - 0.6) / 0.25);
    const small = Math.min(width * 0.112, height * 0.125, 82);
    const half = Math.min(width, height) * (0.155 + 0.085 * join) * (1 - settle) + small * settle;
    const gap = (1 - join) * half * 1.3;
    const cx = width / 2;
    const cy = height / 2;
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = 1 - easeInOut((p - 0.8) / 0.1);
    drawKhatam(ctx, {
      ax: cx - gap, ay: cy, bx: cx + gap, by: cy, half,
      angle: QUARTER * join, width: half * 0.23, bind: easeInOut((p - 0.4) / 0.12),
      a: '#3f9b46', b: YELLOW, ground: '#000',
    });
    ctx.globalAlpha = 1;
    // The star sits at (307, 225) in the 600x560 crest, with a half-width of 70
    const scale = small / 70;
    crest.style.width = `${600 * scale}px`;
    crest.style.transform = `translate(${cx - 307 * scale}px, ${cy - 225 * scale}px)`;
    crest.style.opacity = String(easeInOut((p - 0.78) / 0.1));

    const r = ring.getBoundingClientRect();
    const filled = still ? 30 : Math.round(30 * clamp((innerHeight * 0.9 - r.top) / (innerHeight * 0.6)));
    petals.forEach((el, i) => el.classList.toggle('on', i < filled));
    count.textContent = String(filled);
  };
  const request = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  addEventListener('scroll', request, { passive: true });
  new ResizeObserver(() => { view = fitCanvas(canvas); request(); }).observe(canvas);
  request();
}

/* Copy the account number */
document.querySelector<HTMLButtonElement>('#salin')!.addEventListener('click', async (e) => {
  const button = e.currentTarget as HTMLButtonElement;
  try {
    await navigator.clipboard.writeText(button.dataset.akaun!);
    button.textContent = 'Sudah disalin';
  } catch {
    button.textContent = 'Tekan lama nombor untuk salin';
  }
  setTimeout(() => (button.textContent = 'Salin nombor'), 2500);
});

/* WhatsApp message builder */
{
  const form = document.querySelector<HTMLFormElement>('#tanya')!;
  const preview = document.querySelector<HTMLElement>('#mesej')!;
  const compose = () => {
    const data = new FormData(form);
    const nama = String(data.get('nama')).trim();
    return `Assalamualaikum. ${nama ? `Saya ${nama}. ` : ''}${data.get('tujuan')}`;
  };
  const update = () => (preview.textContent = compose());
  form.addEventListener('input', update);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    window.open(`${form.action}?text=${encodeURIComponent(compose())}`, '_blank', 'noopener');
  });
  update();
}

document.querySelectorAll('.menu a').forEach((a) =>
  a.addEventListener('click', () => a.closest('details')!.removeAttribute('open')),
);
