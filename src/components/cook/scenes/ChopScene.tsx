import type React from "react";
import type { CookSceneProps } from "./types";

export const ChopScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => (
  <svg
    className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
    viewBox="0 0 260 210"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Knife chopping an onion on a cutting board with slices sliding aside"
  >
    <ellipse cx="130" cy="176" rx="92" ry="12" fill="#9A3B04" opacity="0.34" />

    <rect x="34" y="136" width="192" height="32" rx="13" fill="#FFC994" />
    <rect x="34" y="128" width="192" height="28" rx="12" fill="#FFEAD2" />
    <rect x="44" y="132" width="144" height="19" rx="8" fill="#FFFDF9" opacity="0.62" />
    <rect x="44" y="138" width="14" height="7" rx="3.5" fill="#C9590D" />

    <g>
      <path d="M68 134 C64 134, 62 132, 60 130 M68 137 C63 138, 60 139, 58 138" stroke="#FFEAD2" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M68 140 C68 113, 86 98, 108 100 C118 101, 123 108, 123 121 V140 Z" fill="#FFFDF9" />
      <path d="M98 101 C102 97, 105 94, 107 90" stroke="#FFEAD2" strokeWidth="3" strokeLinecap="round" />
      <path d="M123 106 C112 106, 105 116, 105 129 V140 H123 Z" fill="#FFEAD2" />
      <path d="M123 114 C116 114, 112 121, 112 130 V140 H123 Z" fill="#FFC994" />
      <path d="M123 122 C119 122, 117 126, 117 132 V140 H123 Z" fill="#FFFDF9" />
    </g>

    <g className="chop-slice-fresh">
      <path d="M127 111 C134 112, 140 121, 140 133 V140 H126 V113 C126 112, 126.5 111, 127 111 Z" fill="#FFFDF9" />
      <path d="M128 118 C132 119, 135 125, 135 133 V140 H128 Z" fill="#FFC994" />
    </g>

    <g className="chop-slice-sliding">
      <path d="M148 140 C148 126, 155 118, 163 118 C170 118, 175 126, 175 140 Z" fill="#FFFDF9" />
      <path d="M153 140 C153 130, 157 124, 162 124 C167 124, 170 130, 170 140 Z" fill="#FFC994" />
      <path d="M158 140 C158 134, 160 130, 162 130 C164 130, 166 134, 166 140 Z" fill="#FFEAD2" />
    </g>

    <g opacity="0.94">
      <path d="M180 140 C180 128, 186 121, 194 121 C201 121, 206 128, 206 140 Z" fill="#FFEAD2" />
      <path d="M185 140 C185 132, 189 127, 193 127 C198 127, 201 132, 201 140 Z" fill="#FFC994" />
    </g>

    <g className="chop-impact-marks" stroke="#FFFDF9" strokeWidth="2.6" strokeLinecap="round">
      <line x1="108" y1="133" x2="100" y2="127" />
      <line x1="138" y1="131" x2="146" y2="125" />
    </g>

    <g className="chop-knife-group">
      <path d="M84 96 C84 114, 98 128, 120 128 H162 C166 128, 168 125, 168 121 V93 C168 90, 165 88, 161 88 H94 C88 88, 84 91, 84 96 Z" fill="#FFFDF9" />
      <path d="M90 112 C96 121, 107 126, 122 126 H165 V120 H118 C104 120, 95 117, 90 112 Z" fill="#FFEAD2" />
      <path d="M100 96 H148" stroke="#FFEAD2" strokeWidth="3" strokeLinecap="round" />
      <rect x="166" y="88" width="8" height="18" rx="3" fill="#FFC994" />
      <path d="M173 88 H215 C221 88, 225 92, 225 97 C225 102, 221 106, 215 106 H173 Z" fill="#9E3E05" />
      <circle cx="186" cy="97" r="2.2" fill="#FFEAD2" />
      <circle cx="204" cy="97" r="2.2" fill="#FFEAD2" />
    </g>
  </svg>
);
