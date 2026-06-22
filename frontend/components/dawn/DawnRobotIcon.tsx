"use client";

import React from "react";

/**
 * DawnRobotIcon
 * A minimal, geometric SVG representation of the Dawn Assistant's face.
 * Features two eyes and a pill-shaped mouth with subtle blinking.
 */
export default function DawnRobotIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 30"
      className={`dawn-robot-icon ${className}`}
      width="100%"
      height="100%"
      fill="currentColor"
    >
      <g className="dawn-face">
        {/* Robotic Eyes */}
        <circle 
          cx="12" 
          cy="12" 
          r="2.5" 
          className="animate-dawn-blink" 
          style={{ transformOrigin: "12px 12px" }}
        />
        <circle 
          cx="28" 
          cy="12" 
          r="2.5" 
          className="animate-dawn-blink" 
          style={{ transformOrigin: "28px 12px" }}
        />
        
        {/* Robotic Mouth (Pill Shape) */}
        <rect 
          x="14" 
          y="20" 
          width="12" 
          height="3" 
          rx="1.5" 
        />
      </g>
    </svg>
  );
}
