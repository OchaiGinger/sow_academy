"use client";

import { useEffect, useRef } from "react";

export function ResultConfetti({ termId }: { termId: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const context = ctx;

    const width = (canvas.width = window.innerWidth);
    const height = (canvas.height = window.innerHeight);

    const particles = Array.from({ length: 140 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height - height,
      vx: (Math.random() - 0.5) * 14,
      vy: Math.random() * 10 + 2,
      color: `hsl(${Math.random() * 360}, 100%, 55%)`,
      size: Math.random() * 7 + 2,
      rotation: Math.random() * 360,
      vr: (Math.random() - 0.5) * 14,
    }));

    let animId: number;

    function animate() {
      context.clearRect(0, 0, width, height);
      let alive = false;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.3;
        p.rotation += p.vr;
        if (p.y < height + 20) alive = true;
        context.save();
        context.translate(p.x, p.y);
        context.rotate((p.rotation * Math.PI) / 180);
        context.fillStyle = p.color;
        context.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        context.restore();
      }
      if (alive) animId = requestAnimationFrame(animate);
    }

    animate();

    const pdfBase =
      typeof process !== "undefined" && process.env.NEXT_PUBLIC_PDF_URL
        ? process.env.NEXT_PUBLIC_PDF_URL.replace(/\/$/, "")
        : window.location.origin;

    const redirectTimer = setTimeout(() => {
      cancelAnimationFrame(animId);
      window.location.href = `${pdfBase}/api/student/results/${encodeURIComponent(
        termId,
      )}/pdf`;
    }, 3500);

    return () => {
      cancelAnimationFrame(animId);
      clearTimeout(redirectTimer);
    };
  }, [termId]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-[10000] pointer-events-none"
      aria-hidden="true"
    />
  );
}
