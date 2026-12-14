import type React from "react";
import type { CookSceneProps } from "./types";

export const FryScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => (
  <svg
    className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
    viewBox="0 0 260 210"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Frying pan gently shaking with sizzle lines and hopping oil droplets"
  >
    <ellipse cx="115" cy="176" rx="76" ry="11" fill="#9A3B04" opacity="0.34" />

    <g className="fry-siz-1" stroke="#FFFDF9" strokeWidth="3.2" strokeLinecap="round">
      <path d="M58 92 Q52 84 56 77" />
      <path d="M70 88 Q68 79 72 73" />
    </g>
    <g className="fry-siz-2" stroke="#FFFDF9" strokeWidth="3.2" strokeLinecap="round">
      <path d="M152 88 Q154 79 150 73" />
      <path d="M164 93 Q170 86 167 79" />
    </g>
    <g className="fry-siz-3" stroke="#FFEAD2" strokeWidth="3" strokeLinecap="round">
      <path d="M106 76 Q103 67 107 61" />
      <path d="M119 75 Q122 66 118 60" />
    </g>

    <g className="fry-drop-1">
      <path d="M82 92 C82 92, 88 101, 88 105 C88 108.5, 85.3 111, 82 111 C78.7 111, 76 108.5, 76 105 C76 101, 82 92, 82 92 Z" fill="#FFE082" />
    </g>
    <g className="fry-drop-2">
      <circle cx="114" cy="96" r="4.8" fill="#FFFDF9" />
    </g>
    <g className="fry-drop-3">
      <path d="M142 90 C142 90, 147.5 98, 147.5 101.5 C147.5 104.5, 145 107, 142 107 C139 107, 136.5 104.5, 136.5 101.5 C136.5 98, 142 90, 142 90 Z" fill="#FFEAD2" />
    </g>
    <g className="fry-drop-4">
      <circle cx="97" cy="101" r="3.8" fill="#FFE082" />
    </g>

    <g className="fry-pan-group">
      <path d="M174 127 L226 113 C232 111, 237 115, 238 120 C239 125, 235 130, 229 132 L176 143 Z" fill="#9E3E05" />
      <path d="M190 129 L222 120" stroke="#FFC994" strokeWidth="3.5" strokeLinecap="round" opacity="0.75" />
      <circle cx="229" cy="122" r="3.2" fill="#D56613" />

      <path d="M40 124 C40 153, 64 168, 112 168 C160 168, 184 153, 184 124 Z" fill="#FFFDF9" />
      <path d="M144 128 H184 C184 153, 160 168, 112 168 H106 C134 164, 148 150, 148 128 Z" fill="#FFEAD2" />

      <ellipse cx="112" cy="124" rx="72" ry="18" fill="#FFFDF9" />
      <ellipse cx="112" cy="124" rx="64" ry="13.5" fill="#B54907" />
      <ellipse cx="112" cy="126" rx="57" ry="10.5" fill="#FFC994" />

      <ellipse cx="92" cy="125" rx="12" ry="5" stroke="#FFFDF9" strokeWidth="3.4" />
      <ellipse cx="121" cy="127" rx="11" ry="4.5" stroke="#FFEAD2" strokeWidth="3.2" />
      <circle cx="143" cy="124" r="4.2" fill="#FFFDF9" />
      <circle cx="74" cy="127" r="3.4" fill="#FFE082" />
    </g>
  </svg>
);
