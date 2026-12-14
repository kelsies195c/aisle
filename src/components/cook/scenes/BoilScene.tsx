import type React from "react";
import type { CookSceneProps } from "./types";

export const BoilScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => (
  <svg
    className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
    viewBox="0 0 260 210"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Pot boiling with rising bubbles and steam"
  >
    <ellipse cx="130" cy="182" rx="68" ry="11" fill="#9A3B04" opacity="0.34" />
    <g className="boil-s1">
      <path d="M98 62 C92 50, 105 40, 97 27 C93 20, 98 14, 101 11" stroke="#FFFDF9" strokeWidth="4.5" strokeLinecap="round" opacity="0.88" />
    </g>
    <g className="boil-s2">
      <path d="M130 56 C137 44, 123 32, 131 20 C135 14, 131 9, 128 7" stroke="#FFFDF9" strokeWidth="5" strokeLinecap="round" opacity="0.94" />
    </g>
    <g className="boil-s3">
      <path d="M161 63 C156 51, 168 41, 160 28 C157 22, 162 16, 164 14" stroke="#FFFDF9" strokeWidth="4.2" strokeLinecap="round" opacity="0.84" />
    </g>

    <g className="boil-pot-body">
      <path d="M68 106 C50 106, 48 126, 68 128" stroke="#FFFDF9" strokeWidth="8" strokeLinecap="round" />
      <path d="M192 106 C210 106, 212 126, 192 128" stroke="#FFFDF9" strokeWidth="8" strokeLinecap="round" />
      <path d="M68 106 C53 106, 51 124, 68 126" stroke="#FFEAD2" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M192 106 C207 106, 209 124, 192 126" stroke="#FFEAD2" strokeWidth="3.5" strokeLinecap="round" />

      <path d="M68 92 H192 V152 C192 169, 178 179, 159 179 H101 C82 179, 68 169, 68 152 Z" fill="#FFFDF9" />
      <path d="M162 94 H192 V152 C192 169, 178 179, 159 179 H142 C158 176, 165 166, 165 150 V94 Z" fill="#FFEAD2" />
      <ellipse cx="130" cy="92" rx="64" ry="16" fill="#FFFDF9" />
      <ellipse cx="130" cy="92" rx="56" ry="11.5" fill="#B54907" />
      <ellipse cx="130" cy="95" rx="52" ry="9" fill="#FFC994" />
      <path d="M90 95 Q110 90 130 95 T170 95" stroke="#FFEAD2" strokeWidth="2.5" strokeLinecap="round" opacity="0.9" />
      <path d="M81 112 V152 C81 159, 84 164, 89 167" stroke="#FFEAD2" strokeWidth="4.5" strokeLinecap="round" />
    </g>

    <g className="boil-b1"><circle cx="102" cy="86" r="7.5" fill="#FFFDF9" /><circle cx="99.5" cy="83.5" r="2.2" fill="#FFC994" /></g>
    <g className="boil-b2"><circle cx="128" cy="88" r="9.5" fill="#FFFDF9" /><circle cx="125" cy="85" r="2.6" fill="#FFC994" /></g>
    <g className="boil-b3"><circle cx="152" cy="85" r="7" fill="#FFEAD2" /><circle cx="150" cy="83" r="1.8" fill="#FFFDF9" /></g>
    <g className="boil-b4"><circle cx="115" cy="90" r="5.5" fill="#FFEAD2" /></g>
    <g className="boil-b5"><circle cx="142" cy="89" r="6" fill="#FFFDF9" /></g>

    <g className="boil-pop-1" stroke="#FFFDF9" strokeWidth="2.4" strokeLinecap="round">
      <line x1="102" y1="54" x2="102" y2="49" />
      <line x1="93" y1="58" x2="89" y2="54" />
      <line x1="111" y1="58" x2="115" y2="54" />
    </g>
    <g className="boil-pop-2" stroke="#FFFDF9" strokeWidth="2.4" strokeLinecap="round">
      <line x1="152" y1="52" x2="152" y2="47" />
      <line x1="143" y1="56" x2="139" y2="52" />
      <line x1="161" y1="56" x2="165" y2="52" />
    </g>
  </svg>
);
