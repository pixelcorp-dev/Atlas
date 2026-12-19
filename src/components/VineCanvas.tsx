import { useEffect, useRef } from 'react';

export default function VineCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const wrap = canvas.parentElement;
    if (!wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const titleEl = wrap.querySelector('h1') as HTMLElement | null;

    let raf = 0;
    let startTime = 0;
    let vines: {
      points: { x: number; y: number }[];
      leaves: number[];
      tip: { x: number; y: number };
      dir: number;
    }[] = [];
    let totalWidth = 0;
    let offsetX = 0;
    let baselineY = 0;

    function measure() {
      const rect = wrap!.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas!.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas!.height = Math.max(1, Math.floor(rect.height * dpr));
      canvas!.style.width = rect.width + 'px';
      canvas!.style.height = rect.height + 'px';
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      const style = titleEl ? getComputedStyle(titleEl) : null;
      const fontSize = style ? parseFloat(style.fontSize) || 48 : 48;
      const fontFamily = style ? style.fontFamily : '"Playfair Display", serif';
      const fontWeight = style ? style.fontWeight : '700';

      ctx!.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
      const text = 'Verdant Voyage';
      const chars = text.split('');
      const positions: { char: string; x: number; width: number }[] = [];
      let x = 0;
      for (const ch of chars) {
        const w = ctx!.measureText(ch).width;
        positions.push({ char: ch, x, width: w });
        x += w;
      }
      totalWidth = x;
      offsetX = (rect.width - totalWidth) / 2;
      if (offsetX < 0) offsetX = 0;
      baselineY = rect.height * 0.78;

      vines = [];
      positions.forEach((p, i) => {
        if (p.char === ' ') return;
        const cx = p.x + p.width / 2 + offsetX;
        const len = fontSize * (0.9 + (i % 3) * 0.15);
        const dir = i % 2 === 0 ? 1 : -1;
        const points: { x: number; y: number }[] = [];
        const steps = 28;
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const wave = Math.sin(t * Math.PI * 1.6) * (fontSize * 0.18) * dir;
          const xx = cx + wave + dir * t * (fontSize * 0.08);
          const yy = baselineY - t * len;
          points.push({ x: xx, y: yy });
        }
        const leaves: number[] = [];
        for (let li = 1; li < 4; li++) leaves.push(Math.floor((steps / 4) * li));
        vines.push({ points, leaves, tip: points[points.length - 1], dir });
      });
    }

    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(wrap);

    startTime = performance.now();

    function draw(now: number) {
      const elapsed = (now - startTime) / 1000;
      const growDur = 2.2;
      const progress = Math.min(1, elapsed / growDur);

      const rect = wrap!.getBoundingClientRect();
      ctx!.clearRect(0, 0, rect.width, rect.height);

      const style = titleEl ? getComputedStyle(titleEl) : null;
      const fontSize = style ? parseFloat(style.fontSize) || 48 : 48;

      for (const v of vines) {
        const n = Math.max(2, Math.floor(v.points.length * progress));
        // stem
        ctx!.beginPath();
        ctx!.moveTo(v.points[0].x, v.points[0].y);
        for (let i = 1; i < n; i++) ctx!.lineTo(v.points[i].x, v.points[i].y);
        ctx!.strokeStyle = '#1c6df5';
        ctx!.lineWidth = Math.max(1.4, fontSize * 0.028);
        ctx!.lineCap = 'round';
        ctx!.stroke();

        // leaves
        for (const li of v.leaves) {
          if (li >= n) continue;
          const leafProgress = Math.min(1, (progress * v.points.length - li) / 6);
          if (leafProgress <= 0) continue;
          const pt = v.points[li];
          const prev = v.points[Math.max(0, li - 1)];
          const angle = Math.atan2(pt.y - prev.y, pt.x - prev.x);
          const leafSize = fontSize * 0.13 * leafProgress;
          ctx!.save();
          ctx!.translate(pt.x, pt.y);
          ctx!.rotate(angle + (v.dir > 0 ? 0.7 : -0.7));
          ctx!.fillStyle = '#1c6df5';
          ctx!.beginPath();
          ctx!.ellipse(0, 0, leafSize * 1.7, leafSize * 0.65, 0, 0, Math.PI * 2);
          ctx!.fill();
          ctx!.strokeStyle = '#0a0a0a';
          ctx!.lineWidth = 0.6;
          ctx!.stroke();
          ctx!.restore();
        }

        // rose at tip when near end
        if (progress > 0.82) {
          const rp = (progress - 0.82) / 0.18;
          const tip = v.tip;
          const r = fontSize * 0.11 * Math.min(1, rp);
          ctx!.beginPath();
          ctx!.arc(tip.x, tip.y, r, 0, Math.PI * 2);
          ctx!.fillStyle = '#f43f5e';
          ctx!.fill();
          ctx!.strokeStyle = '#0a0a0a';
          ctx!.lineWidth = 0.8;
          ctx!.stroke();
          ctx!.beginPath();
          ctx!.arc(tip.x, tip.y, r * 0.4, 0, Math.PI * 2);
          ctx!.fillStyle = '#FFE600';
          ctx!.fill();
        }
      }

      raf = requestAnimationFrame(draw);
    }

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none', zIndex: 0 }}
    />
  );
}
