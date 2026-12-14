import type React from "react";
import type { CookSceneProps } from "./types";

export const GrateScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => (
  <svg
    className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
    viewBox="0 0 260 210"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Box grater shredding cheese into a soft pile below"
  >
    <ellipse cx="130" cy="182" rx="74" ry="10" fill="#9A3B04" opacity="0.34" />

    {/* Top loop handle */}
    <path d="M108 42 C108 26, 142 26, 142 42" stroke="#9E3E05" strokeWidth="8" strokeLinecap="round" />

    {/* Box grater */}
    <path d="M84 50 C84 43, 90 38, 97 38 H153 C160 38, 166 43, 166 50 L174 156 H76 Z" fill="#FFFDF9" />
    {/* Right angled side panel */}
    <path d="M153 38 C160 38, 166 43, 166 50 L174 156 H148 L145 38 Z" fill="#FFEAD2" />
    {/* Bottom rim */}
    <rect x="73" y="152" width="104" height="10" rx="5" fill="#FFC994" />

    {/* Grater holes grid */}
    <g fill="#B54907" opacity="0.82">
      <rect x="94" y="60" width="8" height="10" rx="4" />
      <rect x="112" y="60" width="8" height="10" rx="4" />
      <rect x="130" y="60" width="8" height="10" rx="4" />
      <rect x="92" y="82" width="8" height="10" rx="4" />
      <rect x="111" y="82" width="8" height="10" rx="4" />
      <rect x="130" y="82" width="8" height="10" rx="4" />
      <rect x="90" y="104" width="8" height="10" rx="4" />
      <rect x="110" y="104" width="8" height="10" rx="4" />
      <rect x="130" y="104" width="8" height="10" rx="4" />
      <rect x="88" y="126" width="8" height="10" rx="4" />
      <rect x="109" y="126" width="8" height="10" rx="4" />
      <rect x="130" y="126" width="8" height="10" rx="4" />
    </g>

    {/* Rubbing cheese wedge */}
    <g className="grate-cheese-group">
      <path d="M126 70 L178 58 C184 57, 189 62, 188 68 L184 102 C183 107, 179 110, 173 110 H126 Z" fill="#FFE082" />
      <path d="M126 70 H176 L173 110 H126 Z" fill="#FFC994" opacity="0.45" />
      <circle cx="154" cy="84" r="4" fill="#FFFDF9" opacity="0.65" />
      <circle cx="168" cy="96" r="3" fill="#FFFDF9" opacity="0.55" />
    </g>

    {/* Falling cheese shreds */}
    <g className="grate-s1">
      <path d="M100 132 Q105 138 100 144" stroke="#FFE082" strokeWidth="4" strokeLinecap="round" />
    </g>
    <g className="grate-s2">
      <path d="M118 134 Q113 140 118 146" stroke="#FFFDF9" strokeWidth="3.8" strokeLinecap="round" />
    </g>
    <g className="grate-s3">
      <path d="M134 132 Q139 138 134 144" stroke="#FFE082" strokeWidth="4" strokeLinecap="round" />
    </g>
    <g className="grate-s4">
      <path d="M108 138 Q114 143 109 149" stroke="#FFC994" strokeWidth="3.6" strokeLinecap="round" />
    </g>

    {/* Soft mound of shredded pile at bottom */}
    <g>
      <path d="M84 176 C92 161, 108 156, 125 156 C142 156, 158 161, 166 176 Z" fill="#FFE082" />
      <path d="M96 170 Q112 162 128 169" stroke="#FFFDF9" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M118 175 Q134 166 148 174" stroke="#FFC994" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M104 177 Q122 172 136 177" stroke="#FFFDF9" strokeWidth="2.8" strokeLinecap="round" />
    </g>
  </svg>
);
