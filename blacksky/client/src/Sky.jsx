import { useEffect, useRef } from 'react';
// Toxic sky: meteors and rising embers
export default function Sky() {
  const ref = useRef();
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = ref.current, g = c.getContext('2d'); let id;
    const size = () => { c.width = innerWidth; c.height = innerHeight; }; size(); addEventListener('resize', size);
    const embers = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), v: .0005 + Math.random() * .002, r: Math.random() * 2.2 }));
    const meteors = Array.from({ length: 4 }, (_, i) => ({ x: Math.random(), y: -i * .4 }));
    const draw = () => {
      const { width: w, height: h } = c; g.clearRect(0, 0, w, h);
      for (const e of embers) { e.y -= e.v; if (e.y < 0) { e.y = 1; e.x = Math.random(); }
        g.fillStyle = `rgba(${40 + e.r * 60},255,20,${e.y})`; g.fillRect(e.x * w, e.y * h, e.r, e.r); }
      for (const m of meteors) { m.x -= .003; m.y += .005; if (m.y > 1.1) { m.y = -.3; m.x = .3 + Math.random(); }
        const x = m.x * w, y = m.y * h, t = g.createLinearGradient(x, y, x + 120, y - 200);
        t.addColorStop(0, '#c8ff7a'); t.addColorStop(1, 'transparent');
        g.strokeStyle = t; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 120, y - 200); g.stroke(); }
      id = requestAnimationFrame(draw);
    }; draw();
    return () => { cancelAnimationFrame(id); removeEventListener('resize', size); };
  }, []);
  return <canvas ref={ref} className="sky" aria-hidden="true" />;
}
