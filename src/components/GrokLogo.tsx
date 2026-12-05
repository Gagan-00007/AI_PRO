"use client";

import { motion } from "framer-motion";

interface GrokLogoProps {
  size?: number;
  spinning?: boolean;
  className?: string;
}

export function GrokLogo({
  size = 28,
  spinning = false,
  className = "",
}: GrokLogoProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      animate={spinning ? { rotate: 360 } : { rotate: 0 }}
      transition={
        spinning
          ? { repeat: Infinity, duration: 3, ease: "linear" }
          : { duration: 0.3 }
      }
    >
      <circle
        cx="16"
        cy="16"
        r="13.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeOpacity="0.85"
      />
      <path
        d="M9.5 22.5L22.5 9.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="3.2" fill="currentColor" />
    </motion.svg>
  );
}
