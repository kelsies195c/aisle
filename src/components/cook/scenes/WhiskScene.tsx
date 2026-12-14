import type React from "react";
import { useId } from "react";
import type { CookSceneProps } from "./types";

export const WhiskScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => {
  const clipId = useId();

  return (
    <svg
      className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
      viewBox="0 0 260 210"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Whisk beating fast in a bowl with rising foam"
    >
      <ellipse cx="130" cy="180" rx="68" ry="11" fill="#9A3B04" opacity="0.34" />

      {/* Bowl back rim & interior */}
      <ellipse cx="130" cy="108" rx="70" ry="20" fill="#FFFDF9" />
      <ellipse cx="130" cy="109" rx="62" ry="15" fill="#B54907" />

      <defs>
        <clipPath id={clipId}>
          <ellipse cx="130" cy="109" rx="60" ry="16" />
        </clipPath>
      </defs>

      {/* Rising frothy foam */}
      <g clipPath={`url(#${clipId})`}>
        <ellipse cx="130" cy="112" rx="60" ry="15" fill="#FFC994" />
      </g>
      <g className="whisk-foam-group">
        <circle cx="96" cy="105" r="15" fill="#FFEAD2" />
        <circle cx="118" cy="101" r="18" fill="#FFFDF9" />
        <circle cx="144" cy="102" r="17" fill="#FFFDF9" />
        <circle cx="164" cy="106" r="14" fill="#FFEAD2" />
        <ellipse cx="130" cy="109" rx="54" ry="11" fill="#FFFDF9" />
      </g>

      {/* Popping airy foam bubbles */}
      <g className="whisk-bub-1">
        <circle cx="100" cy="90" r="5" fill="#FFFDF9" />
        <circle cx="98.5" cy="88.5" r="1.5" fill="#FFC994" />
      </g>
      <g className="whisk-bub-2">
        <circle cx="158" cy="88" r="4.5" fill="#FFEAD2" />
      </g>
      <g className="whisk-bub-3">
        <circle cx="128" cy="84" r="3.8" fill="#FFFDF9" />
      </g>

      {/* Fast beating balloon whisk */}
      <g className="whisk-tool-group">
        {/* Handle */}
        <path d="M133 22 C138 22, 142 26, 141 32 L137 64 H127 L125 32 C124 26, 128 22, 133 22 Z" fill="#9E3E05" />
        <rect x="126" y="61" width="12" height="7" rx="3.5" fill="#FFC994" />
        {/* Wire balloon loops */}
        <ellipse cx="132" cy="92" rx="18" ry="26" stroke="#FFFDF9" strokeWidth="3.2" />
        <ellipse cx="132" cy="92" rx="11" ry="26" stroke="#FFEAD2" strokeWidth="3" />
        <line x1="132" y1="67" x2="132" y2="117" stroke="#FFFDF9" strokeWidth="2.8" strokeLinecap="round" />
      </g>

      {/* Bowl front body */}
      <path d="M60 108 C60 158, 86 177, 130 177 C174 177, 200 158, 200 108 C182 120, 158 125, 130 125 C102 125, 78 120, 60 108 Z" fill="#FFFDF9" />
      <path d="M164 121 C179 118, 191 114, 200 108 C200 158, 174 177, 130 177 C154 173, 166 155, 166 125 Z" fill="#FFEAD2" />
      <path d="M68 129 C88 139, 108 143, 130 143 C152 143, 172 139, 192 129" stroke="#FFC994" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M74 116 C92 122, 110 125, 130 125 C150 125, 168 122, 186 116" stroke="#FFEAD2" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
};
