import type React from "react";
import { useId } from "react";
import type { CookSceneProps } from "./types";

export const BlendScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => {
  const clipId = useId();

  return (
    <svg
      className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
      viewBox="0 0 260 210"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Blender jug shaking slightly with a spinning vortex inside"
    >
      <ellipse cx="128" cy="184" rx="58" ry="10" fill="#9A3B04" opacity="0.34" />

      <rect x="86" y="172" width="14" height="8" rx="4" fill="#9E3E05" />
      <rect x="156" y="172" width="14" height="8" rx="4" fill="#9E3E05" />

      {/* Motor base */}
      <path d="M78 142 C78 134, 84 128, 92 128 H164 C172 128, 178 134, 178 142 L182 166 C183 172, 178 176, 172 176 H84 C78 176, 73 172, 74 166 Z" fill="#FFFDF9" />
      <path d="M152 128 H164 C172 128, 178 134, 178 142 L182 166 C183 172, 178 176, 172 176 H148 C156 173, 160 166, 159 156 L157 128 Z" fill="#FFEAD2" />
      <circle cx="128" cy="153" r="11" fill="#FFEAD2" />
      <circle cx="128" cy="153" r="7" fill="#9E3E05" />
      <line x1="128" y1="153" x2="132" y2="148" stroke="#FFFDF9" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="102" cy="153" r="3" fill="#FFE082" />
      <rect x="148" y="150" width="12" height="5" rx="2.5" fill="#FFC994" />

      {/* Shaking jug + spinning funnel vortex */}
      <g className="blend-jug-group">
        <path d="M166 56 H184 C194 56, 198 63, 197 73 L191 107 C189 115, 183 119, 175 119 H161" stroke="#FFFDF9" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M168 60 H182 C189 60, 192 65, 191 72 L186 104" stroke="#FFEAD2" strokeWidth="3.5" strokeLinecap="round" />

        <path d="M84 44 H172 L162 128 H94 Z" fill="#FFFDF9" opacity="0.94" />
        <path d="M150 44 H172 L162 128 H144 Z" fill="#FFEAD2" opacity="0.72" />

        <defs>
          <clipPath id={clipId}>
            <path d="M90 54 H166 L157 123 H99 Z" />
          </clipPath>
        </defs>

        <g clipPath={`url(#${clipId})`}>
          {/* Warm liquid walls */}
          <path d="M90 66 Q108 86 128 86 Q148 86 166 66 V125 H90 Z" fill="#FFC994" />
          {/* Funnel cavity */}
          <path d="M104 68 Q128 118 152 68 Q138 78 128 78 Q118 78 104 68 Z" fill="#B54907" opacity="0.45" />
          {/* Spinning vortex rings & funnel cone */}
          <g className="blend-vortex-swirl">
            <ellipse cx="128" cy="74" rx="27" ry="7" stroke="#FFFDF9" strokeWidth="3.4" />
            <ellipse cx="128" cy="90" rx="17" ry="5.2" stroke="#FFE082" strokeWidth="3.2" />
            <ellipse cx="128" cy="105" rx="9" ry="3.2" stroke="#FFFDF9" strokeWidth="2.8" />
          </g>
          <circle className="blend-speck-1" cx="128" cy="84" r="3.6" fill="#FFFDF9" />
          <circle className="blend-speck-2" cx="128" cy="99" r="3" fill="#B54907" opacity="0.7" />
          <path d="M114 119 L142 115 M114 115 L142 119" stroke="#9E3E05" strokeWidth="3.2" strokeLinecap="round" />
        </g>

        <path d="M95 56 L101 116" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.72" />
        <path d="M80 38 C80 33, 85 30, 91 30 H165 C171 30, 176 33, 176 38 V45 H80 Z" fill="#9E3E05" />
        <rect x="116" y="21" width="24" height="11" rx="5" fill="#FFC994" />
      </g>
    </svg>
  );
};
