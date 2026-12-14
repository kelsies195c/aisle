import type React from "react";
import type { CookSceneProps } from "./types";

export const PeelScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => (
  <svg
    className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
    viewBox="0 0 260 210"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Y-peeler gliding down a carrot with a curling peel ribbon"
  >
    <ellipse cx="126" cy="180" rx="74" ry="10" fill="#9A3B04" opacity="0.34" />

    {/* Plump friendly carrot */}
    <g transform="rotate(-22 114 114)">
      <path d="M110 46 C103 30, 94 24, 91 20 M114 45 C114 28, 115 20, 116 16 M118 46 C125 31, 133 26, 137 22" stroke="#FFFDF9" strokeWidth="4.8" strokeLinecap="round" />
      <path d="M84 56 C84 46, 97 41, 114 41 C131 41, 144 46, 144 56 L128 158 C126 170, 120 176, 114 176 C108 176, 102 170, 100 158 Z" fill="#FFC994" />
      <path d="M124 42 C136 44, 144 48, 144 56 L128 158 C126 170, 120 176, 114 176 C118 170, 122 159, 124 142 Z" fill="#FFEAD2" opacity="0.45" />
      {/* Freshly peeled bright cream stripe */}
      <path d="M107 52 H123 L119 144 C118 150, 112 150, 111 144 Z" fill="#FFFDF9" />
      <path d="M92 78 H101 M128 96 H136 M97 118 H105" stroke="#B54907" strokeWidth="2.4" strokeLinecap="round" opacity="0.45" />
    </g>

    {/* Curling peel ribbon flying off cleanly to the right */}
    <g className="peel-ribbon-group">
      <path
        d="M124 102 C144 98, 156 112, 146 126 C138 136, 126 131, 131 121 C135 114, 148 118, 155 130 C161 141, 152 154, 140 156"
        stroke="#FFC994"
        strokeWidth="8"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M124 102 C144 98, 156 112, 146 126 C138 136, 126 131, 131 121"
        stroke="#FFFDF9"
        strokeWidth="2.8"
        strokeLinecap="round"
        fill="none"
      />
    </g>

    {/* Y-peeler with handle angled out cleanly to the right */}
    <g className="peel-tool-group">
      <g transform="rotate(-56 146 94)">
        <path d="M120 76 C120 69, 126 66, 132 66 H154 C160 66, 166 69, 166 76 L157 96 H129 Z" stroke="#FFFDF9" strokeWidth="5.8" strokeLinejoin="round" />
        <line x1="126" y1="74" x2="160" y2="74" stroke="#FFE082" strokeWidth="3.8" strokeLinecap="round" />
        <rect x="136" y="96" width="15" height="48" rx="7.5" fill="#9E3E05" />
        <circle cx="143.5" cy="133" r="2.8" fill="#FFEAD2" />
      </g>
    </g>
  </svg>
);
