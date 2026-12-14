import type React from "react";
import { useId } from "react";
import type { CookSceneProps } from "./types";

export const StirScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => {
  const clipId = useId();

  return (
    <svg
      className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
      viewBox="0 0 260 210"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Mixing bowl with a circling spoon and swirling batter"
    >
      <ellipse cx="130" cy="180" rx="68" ry="11" fill="#9A3B04" opacity="0.34" />

      <ellipse cx="130" cy="105" rx="70" ry="20" fill="#FFFDF9" />
      <ellipse cx="130" cy="106" rx="62" ry="15" fill="#B54907" />

      <defs>
        <clipPath id={clipId}>
          <ellipse cx="130" cy="107" rx="60" ry="14" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <g className="stir-batter-surface">
          <ellipse cx="130" cy="108" rx="60" ry="14" fill="#FFC994" />
          <g className="stir-swirl-rot">
            <path d="M130 107 C142 99, 160 102, 162 109 C164 116, 146 121, 128 119 C110 117, 100 110, 105 103 C109 98, 122 97, 130 102" stroke="#FFFDF9" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M130 107 C122 112, 114 110, 115 105" stroke="#FFEAD2" strokeWidth="3" strokeLinecap="round" />
            <circle cx="149" cy="109" r="3.6" fill="#FFE082" />
            <circle cx="110" cy="108" r="3.2" fill="#FFFDF9" />
            <circle cx="133" cy="101" r="2.8" fill="#FFE082" />
          </g>
        </g>
      </g>

      <g className="stir-spoon-group">
        <path d="M130 104 L154 30 C156 24, 162 22, 167 24 C172 26, 174 31, 172 37 L142 108 Z" fill="#FFFDF9" />
        <path d="M158 34 L138 96" stroke="#FFC994" strokeWidth="3.2" strokeLinecap="round" opacity="0.78" />
        <ellipse cx="134" cy="108" rx="13" ry="8" transform="rotate(-14 134 108)" fill="#FFEAD2" />
      </g>

      <path d="M60 105 C60 156, 86 177, 130 177 C174 177, 200 156, 200 105 C182 117, 158 122, 130 122 C102 122, 78 117, 60 105 Z" fill="#FFFDF9" />
      <path d="M164 118 C179 115, 191 111, 200 105 C200 156, 174 177, 130 177 C154 173, 166 154, 166 122 Z" fill="#FFEAD2" />
      <path d="M68 126 C88 136, 108 140, 130 140 C152 140, 172 136, 192 126" stroke="#FFC994" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M74 113 C92 119, 110 122, 130 122 C150 122, 168 119, 186 113" stroke="#FFEAD2" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
};
