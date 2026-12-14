import type React from "react";
import type { CookSceneProps } from "./types";

export const CrackEggScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => (
  <svg
    className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
    viewBox="0 0 260 210"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Egg cracking open into a bowl with the yolk dropping"
  >
    <ellipse cx="130" cy="182" rx="68" ry="10" fill="#9A3B04" opacity="0.34" />

    {/* Mixing bowl back rim */}
    <ellipse cx="130" cy="122" rx="68" ry="18" fill="#FFFDF9" />
    <ellipse cx="130" cy="123" rx="60" ry="13.5" fill="#B54907" />
    <ellipse cx="130" cy="126" rx="54" ry="10" fill="#FFC994" opacity="0.7" />

    {/* Dropping egg white + golden yolk */}
    <g className="crack-yolk-group">
      <path
        d="M121 62 C115 80, 112 96, 119 112 C124 120, 136 120, 141 112 C148 96, 145 80, 139 62 Z"
        fill="#FFFDF9"
        opacity="0.92"
      />
      <circle cx="130" cy="100" r="14.5" fill="#FFE082" />
      <circle cx="125" cy="94.5" r="4.2" fill="#FFFDF9" opacity="0.88" />
    </g>

    {/* Crack sparks */}
    <g className="crack-spark-marks" stroke="#FFFDF9" strokeWidth="2.8" strokeLinecap="round">
      <line x1="130" y1="30" x2="130" y2="22" />
      <line x1="108" y1="40" x2="100" y2="34" />
      <line x1="152" y1="40" x2="160" y2="34" />
    </g>

    {/* Left eggshell half */}
    <g className="crack-shell-l">
      <path
        d="M124 34 C101 34, 86 48, 86 64 C86 77, 98 85, 116 85 L123 75 L115 64 L124 54 L118 44 Z"
        fill="#FFFDF9"
      />
      <path d="M96 53 C98 45, 105 40, 112 39" stroke="#FFEAD2" strokeWidth="3.2" strokeLinecap="round" />
    </g>

    {/* Right eggshell half */}
    <g className="crack-shell-r">
      <path
        d="M136 34 C159 34, 174 48, 174 64 C174 77, 162 85, 144 85 L137 75 L145 64 L136 54 L142 44 Z"
        fill="#FFEAD2"
      />
      <path
        d="M136 34 C156 34, 170 46, 172 60 C165 51, 154 44, 142 44 Z"
        fill="#FFFDF9"
      />
    </g>

    {/* Mixing bowl front body */}
    <path d="M62 122 C62 164, 88 180, 130 180 C172 180, 198 164, 198 122 C180 133, 156 138, 130 138 C104 138, 80 133, 62 122 Z" fill="#FFFDF9" />
    <path d="M162 134 C178 131, 190 127, 198 122 C198 164, 172 180, 130 180 C153 176, 164 160, 164 138 Z" fill="#FFEAD2" />
    <path d="M70 141 C90 150, 110 154, 130 154 C150 154, 170 150, 190 141" stroke="#FFC994" strokeWidth="4" strokeLinecap="round" />
  </svg>
);
