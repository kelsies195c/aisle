import type React from "react";
import type { CookSceneProps } from "./types";

export const BakeScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => (
  <svg
    className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
    viewBox="0 0 260 210"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Oven with breathing window glow and rising heat waves"
  >
    <ellipse cx="130" cy="184" rx="74" ry="10" fill="#9A3B04" opacity="0.34" />

    <g className="bake-heat-1">
      <path d="M90 54 C84 44, 96 36, 89 24 C86 19, 90 14, 93 11" stroke="#FFFDF9" strokeWidth="4" strokeLinecap="round" opacity="0.88" />
    </g>
    <g className="bake-heat-2">
      <path d="M130 51 C136 41, 124 33, 131 21 C134 16, 130 11, 127 8" stroke="#FFFDF9" strokeWidth="4.5" strokeLinecap="round" opacity="0.94" />
    </g>
    <g className="bake-heat-3">
      <path d="M170 54 C164 44, 176 36, 169 24 C166 19, 170 14, 173 11" stroke="#FFFDF9" strokeWidth="4" strokeLinecap="round" opacity="0.88" />
    </g>

    <rect x="74" y="172" width="16" height="10" rx="5" fill="#FFEAD2" />
    <rect x="170" y="172" width="16" height="10" rx="5" fill="#FFEAD2" />

    <rect x="58" y="62" width="144" height="114" rx="20" fill="#FFFDF9" />
    <path d="M180 62 H182 C193 62, 202 71, 202 82 V156 C202 167, 193 176, 182 176 H174 C183 173, 187 166, 187 156 V82 C187 72, 183 65, 180 62 Z" fill="#FFEAD2" />

    <rect x="68" y="72" width="124" height="22" rx="10" fill="#FFEAD2" />
    <rect x="76" y="77" width="38" height="12" rx="6" fill="#B54907" />
    <circle cx="85" cy="83" r="2.2" fill="#FFE082" />
    <rect x="91" y="81.2" width="16" height="3.6" rx="1.8" fill="#FFFDF9" opacity="0.9" />

    <circle cx="144" cy="83" r="6" fill="#FFFDF9" />
    <line x1="144" y1="83" x2="147" y2="79" stroke="#B54907" strokeWidth="2" strokeLinecap="round" />
    <circle cx="162" cy="83" r="6" fill="#FFFDF9" />
    <line x1="162" y1="83" x2="162" y2="78" stroke="#B54907" strokeWidth="2" strokeLinecap="round" />
    <circle cx="180" cy="83" r="6" fill="#FFFDF9" />
    <line x1="180" y1="83" x2="177" y2="80" stroke="#B54907" strokeWidth="2" strokeLinecap="round" />

    <rect x="86" y="100" width="88" height="7" rx="3.5" fill="#FFC994" />

    <rect x="74" y="112" width="112" height="52" rx="13" fill="#9E3E05" />

    <g className="bake-window-glow">
      <ellipse cx="130" cy="138" rx="48" ry="22" fill="#FFC994" opacity="0.48" />
      <ellipse cx="130" cy="139" rx="36" ry="16" fill="#FFE082" opacity="0.76" />
    </g>

    <line x1="82" y1="150" x2="178" y2="150" stroke="#FFEAD2" strokeWidth="3" strokeLinecap="round" opacity="0.75" />
    <path d="M100 138 H160 L156 149 H104 Z" fill="#FFFDF9" />
    <path d="M103 138 C108 130, 122 129, 130 132 C138 129, 152 130, 157 138 Z" fill="#FFE082" />
    <path d="M84 121 L95 117 M84 130 L105 119" stroke="#FFFDF9" strokeWidth="2.5" strokeLinecap="round" opacity="0.32" />
  </svg>
);
