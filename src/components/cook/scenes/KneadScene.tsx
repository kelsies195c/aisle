import type React from "react";
import type { CookSceneProps } from "./types";

export const KneadScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => (
  <svg
    className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
    viewBox="0 0 260 210"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Rounded hands pressing and folding dough on a board"
  >
    <ellipse cx="130" cy="179" rx="92" ry="11" fill="#9A3B04" opacity="0.34" />

    {/* Pastry board */}
    <rect x="34" y="148" width="192" height="24" rx="11" fill="#FFC994" />
    <rect x="34" y="142" width="192" height="22" rx="10" fill="#FFEAD2" />
    <rect x="46" y="146" width="168" height="13" rx="6.5" fill="#FFFDF9" opacity="0.52" />

    {/* Flour dust specks */}
    <circle cx="56" cy="149" r="2.4" fill="#FFFDF9" opacity="0.88" />
    <circle cx="64" cy="153" r="1.7" fill="#FFFDF9" opacity="0.82" />
    <circle cx="198" cy="150" r="2.4" fill="#FFFDF9" opacity="0.88" />
    <circle cx="207" cy="147" r="1.6" fill="#FFFDF9" opacity="0.78" />

    {/* Plump squishing dough mound */}
    <g className="knead-dough-group">
      <path d="M68 148 C64 118, 88 94, 130 94 C172 94, 196 118, 192 148 C189 154, 168 156, 130 156 C92 156, 71 154, 68 148 Z" fill="#FFFDF9" />
      <path d="M150 98 C176 105, 194 124, 192 148 C189 154, 168 156, 135 156 C160 151, 168 135, 164 116 Z" fill="#FFEAD2" />
      <path d="M100 126 C116 116, 144 117, 159 127" stroke="#FFC994" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M84 115 C94 106, 109 101, 124 101" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" opacity="0.72" />
    </g>

    {/* Left cozy rounded mitt hand */}
    <g className="knead-hand-l">
      <path
        d="M54 44 C62 39, 73 43, 78 52 L92 75 C106 76, 118 82, 119 92 C120 100, 111 106, 98 106 C83 106, 72 98, 67 86 L51 60 C46 53, 47 47, 54 44 Z"
        fill="#FFEAD2"
      />
      <path
        d="M84 82 C96 79, 112 83, 114 91 C116 98, 108 103, 97 103 C86 103, 79 97, 79 90 C79 86, 81 83, 84 82 Z"
        fill="#FFC994"
      />
      <ellipse cx="110" cy="98" rx="9" ry="5.5" transform="rotate(14 110 98)" fill="#FFFDF9" />
    </g>

    {/* Right cozy rounded mitt hand */}
    <g className="knead-hand-r">
      <path
        d="M206 44 C198 39, 187 43, 182 52 L168 75 C154 76, 142 82, 141 92 C140 100, 149 106, 162 106 C177 106, 188 98, 193 86 L209 60 C214 53, 213 47, 206 44 Z"
        fill="#FFEAD2"
      />
      <path
        d="M176 82 C164 79, 148 83, 146 91 C144 98, 152 103, 163 103 C174 103, 181 97, 181 90 C181 86, 179 83, 176 82 Z"
        fill="#FFC994"
      />
      <ellipse cx="150" cy="98" rx="9" ry="5.5" transform="rotate(-14 150 98)" fill="#FFFDF9" />
    </g>
  </svg>
);
