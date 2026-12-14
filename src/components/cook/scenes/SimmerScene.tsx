import type React from "react";
import type { CookSceneProps } from "./types";

export const SimmerScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => (
  <svg
    className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
    viewBox="0 0 260 210"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Covered pot simmering with gentle low bubbles and a rattling lid"
  >
    <ellipse cx="130" cy="182" rx="74" ry="11" fill="#9A3B04" opacity="0.34" />

    {/* Gentle escaping steam curls above the lid */}
    <g className="simmer-wisp-1">
      <path d="M84 74 C78 62, 90 52, 83 41" stroke="#FFFDF9" strokeWidth="4" strokeLinecap="round" opacity="0.88" />
    </g>
    <g className="simmer-wisp-2">
      <path d="M176 74 C182 62, 170 52, 177 41" stroke="#FFEAD2" strokeWidth="4" strokeLinecap="round" opacity="0.84" />
    </g>

    {/* Pot body */}
    <g>
      <path d="M62 114 C44 114, 42 132, 62 134" stroke="#FFFDF9" strokeWidth="8" strokeLinecap="round" />
      <path d="M198 114 C216 114, 218 132, 198 134" stroke="#FFFDF9" strokeWidth="8" strokeLinecap="round" />
      <path d="M62 114 C47 114, 45 130, 62 132" stroke="#FFEAD2" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M198 114 C213 114, 215 130, 198 132" stroke="#FFEAD2" strokeWidth="3.5" strokeLinecap="round" />

      <path d="M62 102 H198 V153 C198 169, 184 179, 165 179 H95 C76 179, 62 169, 62 153 Z" fill="#FFFDF9" />
      <path d="M166 104 H198 V153 C198 169, 184 179, 165 179 H146 C162 176, 170 166, 170 151 V104 Z" fill="#FFEAD2" />
      <ellipse cx="130" cy="102" rx="70" ry="13" fill="#FFFDF9" />
      <ellipse cx="130" cy="102" rx="62" ry="9" fill="#B54907" />
      <ellipse cx="130" cy="104" rx="58" ry="7" fill="#FFC994" />
      <path d="M76 120 V152 C76 159, 79 164, 85 167" stroke="#FFEAD2" strokeWidth="4.5" strokeLinecap="round" />
    </g>

    {/* Gentle low bubbles peeking from the lid rim */}
    <g className="simmer-b1">
      <circle cx="80" cy="97" r="6" fill="#FFFDF9" />
      <circle cx="78" cy="95" r="1.8" fill="#FFC994" />
    </g>
    <g className="simmer-b2">
      <circle cx="178" cy="97" r="5.5" fill="#FFEAD2" />
      <circle cx="176" cy="95" r="1.6" fill="#FFFDF9" />
    </g>
    <g className="simmer-b3">
      <circle cx="106" cy="96" r="4.8" fill="#FFFDF9" />
    </g>

    {/* Rattling domed lid */}
    <g className="simmer-lid-group">
      <rect x="122" y="52" width="16" height="10" rx="4" fill="#FFC994" />
      <ellipse cx="130" cy="50" rx="14" ry="7" fill="#FFFDF9" />
      <ellipse cx="133" cy="50" rx="9" ry="5" fill="#FFEAD2" />
      <path d="M62 94 C66 66, 94 56, 130 56 C166 56, 194 66, 198 94 Z" fill="#FFFDF9" />
      <path d="M136 56 C168 58, 194 68, 198 94 H162 C164 74, 152 61, 136 56 Z" fill="#FFEAD2" />
      <path d="M78 84 C86 71, 102 64, 120 63" stroke="#FFEAD2" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="130" cy="94" rx="71" ry="11" fill="#FFFDF9" />
      <path d="M62 95 C82 103, 178 103, 198 95" stroke="#FFC994" strokeWidth="3.5" strokeLinecap="round" />
    </g>
  </svg>
);
