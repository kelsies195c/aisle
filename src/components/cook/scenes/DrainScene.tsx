import type React from "react";
import type { CookSceneProps } from "./types";

export const DrainScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => (
  <svg
    className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
    viewBox="0 0 260 210"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Colander tilting with water drops falling"
  >
    {/* Subtle splash puddle ripple below */}
    <ellipse cx="124" cy="178" rx="48" ry="8" fill="#9A3B04" opacity="0.3" />
    <ellipse className="drain-ripple-ring" cx="124" cy="177" rx="34" ry="6" stroke="#FFEAD2" strokeWidth="2.4" opacity="0.7" />

    {/* Falling water droplets */}
    <g className="drain-drop-1">
      <path d="M98 118 C98 118, 104 127, 104 131 C104 134.5, 101.3 137, 98 137 C94.7 137, 92 134.5, 92 131 C92 127, 98 118, 98 118 Z" fill="#FFFDF9" />
    </g>
    <g className="drain-drop-2">
      <path d="M120 124 C120 124, 125.5 132, 125.5 135.5 C125.5 138.5, 123 141, 120 141 C117 141, 114.5 138.5, 114.5 135.5 C114.5 132, 120 124, 120 124 Z" fill="#FFEAD2" />
    </g>
    <g className="drain-drop-3">
      <path d="M142 120 C142 120, 147.5 128, 147.5 131.5 C147.5 134.5, 145 137, 142 137 C139 137, 136.5 134.5, 136.5 131.5 C136.5 128, 142 120, 142 120 Z" fill="#FFFDF9" />
    </g>
    <g className="drain-drop-4">
      <circle cx="109" cy="132" r="3.6" fill="#FFEAD2" />
    </g>

    {/* Tilting colander */}
    <g className="drain-colander-group">
      {/* Side handles */}
      <path d="M64 72 C48 72, 48 90, 66 90" stroke="#FFFDF9" strokeWidth="7" strokeLinecap="round" />
      <path d="M196 72 C212 72, 212 90, 194 90" stroke="#FFFDF9" strokeWidth="7" strokeLinecap="round" />

      {/* Colander back rim & pasta peeking inside */}
      <ellipse cx="130" cy="68" rx="68" ry="17" fill="#FFFDF9" />
      <ellipse cx="130" cy="69" rx="60" ry="12.5" fill="#B54907" />

      {/* Pasta & veggies inside colander */}
      <rect x="92" y="57" width="22" height="9" rx="4.5" transform="rotate(-14 103 61)" fill="#FFE082" />
      <rect x="116" y="54" width="24" height="9.5" rx="4.7" transform="rotate(8 128 58)" fill="#FFFDF9" />
      <rect x="142" y="57" width="22" height="9" rx="4.5" transform="rotate(18 153 61)" fill="#FFC994" />
      <rect x="104" y="63" width="24" height="9" rx="4.5" transform="rotate(5 116 67)" fill="#FFC994" />
      <rect x="131" y="63" width="24" height="9" rx="4.5" transform="rotate(-10 143 67)" fill="#FFE082" />

      {/* Colander bowl */}
      <path d="M62 68 C62 114, 88 134, 130 134 C172 134, 198 114, 198 68 C180 79, 156 84, 130 84 C104 84, 80 79, 62 68 Z" fill="#FFFDF9" />
      <path d="M162 80 C178 77, 190 73, 198 68 C198 114, 172 134, 130 134 C153 130, 164 112, 164 82 Z" fill="#FFEAD2" />

      {/* Strainer holes */}
      <g fill="#B54907" opacity="0.82">
        <circle cx="94" cy="96" r="3.2" />
        <circle cx="112" cy="99" r="3.4" />
        <circle cx="130" cy="100" r="3.4" />
        <circle cx="148" cy="99" r="3.4" />
        <circle cx="166" cy="96" r="3.2" />
        <circle cx="102" cy="112" r="3.2" />
        <circle cx="121" cy="115" r="3.4" />
        <circle cx="139" cy="115" r="3.4" />
        <circle cx="158" cy="112" r="3.2" />
        <circle cx="116" cy="126" r="2.8" />
        <circle cx="130" cy="127" r="3" />
        <circle cx="144" cy="126" r="2.8" />
      </g>
    </g>
  </svg>
);
