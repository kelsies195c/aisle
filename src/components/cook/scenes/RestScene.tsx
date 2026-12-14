import type React from "react";
import type { CookSceneProps } from "./types";

export const RestScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => (
  <svg
    className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
    viewBox="0 0 260 210"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Dish resting under a draped cloth with fading steam and a slow clock hand"
  >
    <ellipse cx="122" cy="182" rx="76" ry="11" fill="#9A3B04" opacity="0.34" />

    <g className="rest-steam-1">
      <path d="M96 86 C91 75, 101 66, 95 56" stroke="#FFFDF9" strokeWidth="3.6" strokeLinecap="round" />
    </g>
    <g className="rest-steam-2">
      <path d="M126 82 C131 71, 121 62, 127 52" stroke="#FFEAD2" strokeWidth="3.6" strokeLinecap="round" />
    </g>

    {/* Ceramic bowl / dish */}
    <path d="M56 138 H188 C186 164, 168 179, 122 179 C76 179, 58 164, 56 138 Z" fill="#FFFDF9" />
    <path d="M156 138 H188 C186 164, 168 179, 122 179 C144 176, 156 164, 158 138 Z" fill="#FFEAD2" />

    {/* Draped tea towel with gentle corners */}
    <g className="rest-cloth-group">
      <path
        d="M48 152 C46 116, 74 96, 122 96 C170 96, 198 116, 196 152 C192 158, 178 156, 168 148 C156 155, 140 156, 122 150 C104 156, 88 155, 76 148 C66 156, 52 158, 48 152 Z"
        fill="#FFEAD2"
      />
      <path d="M68 116 C86 105, 108 102, 134 104" stroke="#FFFDF9" strokeWidth="4.2" strokeLinecap="round" opacity="0.78" />
      {/* Woven towel stripes */}
      <path
        d="M58 134 C80 128, 102 132, 122 129 C142 126, 164 132, 186 134"
        stroke="#FFC994"
        strokeWidth="4.8"
        strokeLinecap="round"
      />
      <path
        d="M56 143 C80 137, 102 141, 122 138 C142 135, 164 141, 188 143"
        stroke="#FFFDF9"
        strokeWidth="2.8"
        strokeLinecap="round"
        opacity="0.88"
      />
    </g>

    {/* Slow resting clock badge */}
    <g>
      <circle cx="188" cy="70" r="29" fill="#9A3B04" opacity="0.2" />
      <circle cx="188" cy="66" r="28" fill="#FFEAD2" />
      <circle cx="188" cy="66" r="23" fill="#FFFDF9" />
      <g stroke="#FFC994" strokeWidth="2.4" strokeLinecap="round">
        <line x1="188" y1="47" x2="188" y2="51" />
        <line x1="188" y1="81" x2="188" y2="85" />
        <line x1="169" y1="66" x2="173" y2="66" />
        <line x1="203" y1="66" x2="207" y2="66" />
      </g>
      <line x1="188" y1="66" x2="196" y2="61" stroke="#9E3E05" strokeWidth="3.2" strokeLinecap="round" />
      <line className="rest-clock-hand" x1="188" y1="66" x2="188" y2="51" stroke="#B54907" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="188" cy="66" r="3" fill="#9E3E05" />
    </g>
  </svg>
);
