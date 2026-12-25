import { drawKhatam, fitCanvas } from './khatam';

const YELLOW = '#ffcc14';
const QUARTER = Math.PI / 4;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const easeInOut = (t: number) => ((t = clamp(t)), t * t * (3 - 2 * t));

/* Hero scene is loaded separately so the text never waits for three.js */
{
  const canvas = document.querySelector<HTMLCanvasElement>('#hero-canvas')!;
  const { connection } = navigator as Navigator & { connection?: { saveData: boolean } };
  if (connection?.saveData) canvas.classList.add('fallback');
  else {
    import('./rehal')
      .then(({ mountRehal }) => mountRehal(canvas, still))
      .catch(() => canvas.classList.add('fallback'));
  }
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
    // 70 is the star's half-width inside the 600x560 crest, so this keeps the whole crest in view
    const small = 70 * Math.min((width * 0.94) / 600, (height * 0.92) / 560, 1.17);
    const half = Math.min(width, height) * (0.155 + 0.085 * join) * (1 - settle) + small * settle;
    const gap = (1 - join) * half * 1.3;
    const cx = width / 2;
    // The star sits above the middle of the crest, so it rises as the crest settles
    const cy = height / 2 - 55 * (small / 70) * settle;
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = 1 - easeInOut((p - 0.8) / 0.1);
    drawKhatam(ctx, {
      ax: cx - gap, ay: cy, bx: cx + gap, by: cy, half,
      angle: QUARTER * join, width: half * 0.23, bind: easeInOut((p - 0.4) / 0.12),
      a: '#3f9b46', b: YELLOW, ground: '#000',
    });
    ctx.globalAlpha = 1;
    // The star's centre is at (307, 225) in the crest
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
    button.textContent = 'Disalin';
  } catch {
    button.textContent = 'Gagal, salin sendiri';
  }
  setTimeout(() => (button.textContent = 'Salin'), 2500);
});

/* Full-screen QR for scanning from another phone */
{
  const dialog = document.querySelector<HTMLDialogElement>('#qr-penuh')!;
  const card = document.querySelector<HTMLElement>('#besarkan .duitnow-face')!.parentElement!;
  const copy = document.createElement('div');
  copy.className = 'duitnow';
  copy.innerHTML = card.innerHTML;
  dialog.prepend(copy);
  for (const id of ['#besarkan', '#besarkan-2']) {
    document.querySelector(id)!.addEventListener('click', () => dialog.showModal());
  }
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
}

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

/* The floating WhatsApp button steps aside while another WhatsApp action is on screen */
{
  const button = document.querySelector('.wa')!;
  const seen = new Set<Element>();
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
    button.classList.toggle('hide', seen.size > 0);
  });
  // On phones it would also sit on top of the hero buttons and the crest captions
  const phone = matchMedia('(max-width: 760px)').matches ? ', .actions, .steps' : '';
  document.querySelectorAll(`main a[href*="wa.me"], #tanya${phone}`).forEach((el) => observer.observe(el));
}

/* Nav: clear over the hero, then a compact bar whose marker follows the current section */
{
  const nav = document.querySelector<HTMLElement>('#nav')!;
  const hero = document.querySelector<HTMLElement>('#atas')!;
  const marker = nav.querySelector<HTMLElement>('.marker')!;
  const links = [...nav.querySelectorAll<HTMLAnchorElement>('.links a')];
  const menu = nav.querySelector<HTMLDetailsElement>('.menu')!;
  const sections = [...document.querySelectorAll<HTMLElement>('main > section')];
  const update = () => {
    nav.classList.toggle('bar', scrollY > hero.offsetHeight * 0.12);
    const current = sections.findLast((s) => s.getBoundingClientRect().top < innerHeight * 0.4);
    const active = links.find((l) => l.hash === `#${current?.id}`);
    links.forEach((l) => (l === active ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current')));
    marker.style.opacity = active ? '1' : '0';
    if (active) {
      marker.style.width = `${active.offsetWidth}px`;
      marker.style.transform = `translateX(${active.offsetLeft}px)`;
    }
  };
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  document.fonts.ready.then(update);
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => (menu.open = false)));
  document.addEventListener('click', (e) => { if (!menu.contains(e.target as Node)) menu.open = false; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') menu.open = false; });
}
