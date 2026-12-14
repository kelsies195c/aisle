import type React from "react";
import type { CookSceneProps } from "./types";

export const PourScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => (
  <svg
    className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
    viewBox="0 0 260 210"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Jug pouring a smooth stream into a pot"
  >
    <ellipse cx="144" cy="184" rx="64" ry="10" fill="#9A3B04" opacity="0.34" />

    {/* Pot in lower-right */}
    <g>
      <path d="M194 134 H224 C229 134, 233 137, 233 141 C233 145, 229 148, 224 148 H194 Z" fill="#9E3E05" />
      <path d="M92 126 H196 V162 C196 174, 186 181, 172 181 H116 C102 181, 92 174, 92 162 Z" fill="#FFFDF9" />
      <path d="M168 128 H196 V162 C196 174, 186 181, 172 181 H156 C168 178, 173 170, 173 158 V128 Z" fill="#FFEAD2" />
      <ellipse cx="144" cy="126" rx="54" ry="13" fill="#FFFDF9" />
      <ellipse cx="144" cy="126" rx="47" ry="9.5" fill="#B54907" />
      <ellipse cx="144" cy="128" rx="44" ry="7.5" fill="#FFC994" />
      <ellipse className="pour-pot-ripple" cx="148" cy="128" rx="16" ry="4.5" stroke="#FFFDF9" strokeWidth="2.4" />
      <path d="M103 142 V162 C103 168, 106 172, 111 174" stroke="#FFEAD2" strokeWidth="4" strokeLinecap="round" />
    </g>

    {/* Pouring liquid stream seamlessly meeting spout */}
    <path
      d="M114 75 C135 80, 146 98, 148 128"
      stroke="#FFE082"
      strokeWidth="9.5"
      strokeLinecap="round"
    />
    <path
      className="pour-stream-streak"
      d="M114 75 C135 80, 146 98, 148 128"
      stroke="#FFFDF9"
      strokeWidth="3.6"
      strokeLinecap="round"
    />

    <circle className="pour-splash-1" cx="137" cy="117" r="3.4" fill="#FFFDF9" />
    <circle className="pour-splash-2" cx="159" cy="117" r="3" fill="#FFE082" />

    {/* Tilted pitcher / measuring jug */}
    <g className="pour-jug-group">
      <path d="M56 46 C40 50, 38 74, 56 78" stroke="#FFFDF9" strokeWidth="7.5" strokeLinecap="round" />
      <g transform="rotate(28 84 66)">
        <path d="M58 42 H106 L116 48 L104 94 C103 99, 98 102, 92 102 H66 C60 102, 55 98, 56 92 Z" fill="#FFFDF9" />
        <path d="M88 42 H106 L116 48 L104 94 C103 99, 98 102, 92 102 H84 C90 98, 93 92, 94 84 Z" fill="#FFEAD2" />
        <path d="M62 58 H108 L101 88 C100 93, 96 96, 90 96 H69 C64 96, 60 92, 61 86 Z" fill="#FFE082" />
        <line x1="67" y1="54" x2="75" y2="54" stroke="#B54907" strokeWidth="2.2" strokeLinecap="round" opacity="0.45" />
        <line x1="66" y1="68" x2="73" y2="68" stroke="#B54907" strokeWidth="2.2" strokeLinecap="round" opacity="0.45" />
      </g>
    </g>
  </svg>
);
