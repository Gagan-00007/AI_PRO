"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";

export type OrbState = "idle" | "listening" | "thinking" | "speaking";

interface VoiceOrbProps {
  state: OrbState;
  audioLevel?: number; // 0..1
  size?: number;
  onClick?: () => void;
}

export function VoiceOrb({
  state,
  audioLevel = 0,
  size = 220,
  onClick,
}: VoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const levelRef = useRef(audioLevel);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    levelRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    let rafId = 0;
    let t = 0;

    const draw = () => {
      t += 0.03;
      const curState = stateRef.current;
      const lvl = Math.min(1, Math.max(0, levelRef.current));

      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const baseRadius = size * 0.28;
      const isDark = document.documentElement.classList.contains("dark");
      const strokeRgb = isDark ? "255, 255, 255" : "9, 9, 11";

      // Outer atmospheric rings
      const ringCount = 3;
      for (let r = 0; r < ringCount; r++) {
        const points = 96;
        const speed =
          curState === "thinking"
            ? 2.2
            : curState === "speaking"
            ? 1.7
            : curState === "listening"
            ? 1.2
            : 0.5;
        const amp =
          curState === "idle"
            ? 2.5
            : curState === "thinking"
            ? 6
            : 5 + lvl * 22;

        ctx.beginPath();
        for (let i = 0; i <= points; i++) {
          const angle = (i / points) * Math.PI * 2;
          const wave1 = Math.sin(angle * (3 + r) + t * speed + r * 1.4);
          const wave2 = Math.cos(angle * (5 - r) - t * speed * 0.8);
          const offset = (wave1 * 0.6 + wave2 * 0.4) * amp;
          const radius = baseRadius + r * 10 + offset;
          const x = cx + Math.cos(angle) * radius;
          const y = cy + Math.sin(angle) * radius;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        const alpha =
          curState === "idle" ? 0.22 - r * 0.05 : 0.6 - r * 0.16;
        ctx.strokeStyle = `rgba(${strokeRgb}, ${Math.max(0.06, alpha)})`;
        ctx.lineWidth = r === 0 ? 2 : 1.2;
        ctx.stroke();
      }

      // Inner solid/glow core
      const coreScale =
        curState === "speaking"
          ? 1 + Math.sin(t * 4) * 0.08 + lvl * 0.15
          : curState === "listening"
          ? 1 + lvl * 0.22
          : curState === "thinking"
          ? 0.92 + Math.sin(t * 5) * 0.08
          : 1 + Math.sin(t * 1.5) * 0.03;

      const coreRadius = baseRadius * 0.56 * coreScale;
      const grad = ctx.createRadialGradient(
        cx,
        cy,
        coreRadius * 0.1,
        cx,
        cy,
        coreRadius * 1.5
      );
      grad.addColorStop(0, `rgba(${strokeRgb}, 0.95)`);
      grad.addColorStop(0.65, `rgba(${strokeRgb}, 0.25)`);
      grad.addColorStop(1, `rgba(${strokeRgb}, 0)`);

      ctx.beginPath();
      ctx.arc(cx, cy, coreRadius * 1.5, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [size]);

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.96 }}
      className="relative flex items-center justify-center rounded-full focus:outline-none cursor-pointer"
      style={{ width: size, height: size }}
      aria-label="Voice orb"
    >
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className="block"
      />
    </motion.button>
  );
}
