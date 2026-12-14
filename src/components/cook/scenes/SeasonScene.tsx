import type React from "react";
import type { CookSceneProps } from "./types";

export const SeasonScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => (
  <svg
    className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
    viewBox="0 0 260 210"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Salt shaker shaking with falling grains and a twisting pepper mill"
  >
    <ellipse cx="130" cy="182" rx="78" ry="10" fill="#9A3B04" opacity="0.34" />

    {/* Falling salt grains (left) */}
    <g className="season-g1">
      <rect x="92" y="106" width="5.5" height="5.5" rx="1.6" fill="#FFFDF9" />
    </g>
    <g className="season-g2">
      <rect x="106" y="112" width="5" height="5" rx="1.4" fill="#FFEAD2" />
    </g>
    <g className="season-g3">
      <rect x="83" y="116" width="4.5" height="4.5" rx="1.3" fill="#FFFDF9" />
    </g>

    {/* Falling pepper specks (right) */}
    <g className="season-p1">
      <circle cx="164" cy="116" r="3" fill="#8C3304" />
    </g>
    <g className="season-p2">
      <circle cx="177" cy="112" r="2.7" fill="#FFE082" />
    </g>
    <g className="season-p3">
      <circle cx="170" cy="122" r="2.8" fill="#6E2602" />
    </g>

    {/* Small seasoning mounds at bottom */}
    <path d="M78 178 C84 167, 108 167, 114 178 Z" fill="#FFFDF9" opacity="0.9" />
    <path d="M154 178 C160 168, 180 168, 186 178 Z" fill="#FFE082" opacity="0.82" />

    {/* Left: Plump Tilted Salt Shaker */}
    <g className="season-shaker-group">
      <path d="M60 44 C60 36, 66 31, 74 31 H100 C108 31, 114 36, 114 44 L117 94 C118 101, 111 107, 103 107 H71 C63 107, 56 101, 57 94 Z" fill="#FFFDF9" />
      <path d="M96 31 H100 C108 31, 114 36, 114 44 L117 94 C118 101, 111 107, 103 107 H93 C99 104, 103 97, 102 89 L100 31 Z" fill="#FFEAD2" />
      <line x1="74" y1="48" x2="73" y2="93" stroke="#FFEAD2" strokeWidth="3.8" strokeLinecap="round" />
      <line x1="87" y1="48" x2="87" y2="93" stroke="#FFEAD2" strokeWidth="3.8" strokeLinecap="round" />
      {/* Rounded perforated cap */}
      <path d="M64 106 H110 V112 C110 121, 99 125, 87 125 C75 125, 64 121, 64 112 Z" fill="#FFC994" />
      <circle cx="77" cy="116" r="1.9" fill="#9E3E05" />
      <circle cx="87" cy="118" r="1.9" fill="#9E3E05" />
      <circle cx="97" cy="116" r="1.9" fill="#9E3E05" />
    </g>

    {/* Right: Tall Turned Pepper Mill */}
    <g>
      <path d="M153 76 H187 L192 114 C193 121, 187 126, 180 126 H160 C153 126, 147 121, 148 114 Z" fill="#9E3E05" />
      <path d="M174 76 H187 L192 114 C193 121, 187 126, 180 126 H172 C178 122, 180 115, 179 106 Z" fill="#7D2F03" opacity="0.58" />
      <rect x="151" y="68" width="38" height="10" rx="5" fill="#FFC994" />
      <g className="season-mill-top">
        <path d="M149 66 C149 50, 158 41, 170 41 C182 41, 191 50, 191 66 Z" fill="#FFFDF9" />
        <path d="M171 41 C182 42, 191 51, 191 66 H174 C174 54, 173 46, 171 41 Z" fill="#FFEAD2" />
        <circle cx="170" cy="34" r="6.5" fill="#FFC994" />
      </g>
    </g>
  </svg>
);
