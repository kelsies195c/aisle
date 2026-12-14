import type React from "react";
import type { CookSceneProps } from "./types";

export const ServeScene: React.FC<CookSceneProps> = ({ className = "", isFinal, isStatic }) => (
  <svg
    className={`cook-scene-svg${isFinal ? " is-final-step" : ""}${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
    viewBox="0 0 260 210"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Plated pasta with fresh basil, rising steam curls, and confetti"
  >
    <ellipse cx="130" cy="176" rx="82" ry="12" fill="#9A3B04" opacity="0.34" />

    <g className="serve-steam-1">
      <path d="M104 86 C98 74, 111 64, 103 53 C99 47, 104 42, 107 39" stroke="#FFFDF9" strokeWidth="3.8" strokeLinecap="round" opacity="0.88" />
    </g>
    <g className="serve-steam-2">
      <path d="M131 80 C137 68, 124 58, 132 46 C135 41, 131 36, 128 33" stroke="#FFFDF9" strokeWidth="4.2" strokeLinecap="round" opacity="0.94" />
    </g>
    <g className="serve-steam-3">
      <path d="M157 87 C152 76, 163 67, 156 56 C153 51, 157 46, 159 44" stroke="#FFFDF9" strokeWidth="3.6" strokeLinecap="round" opacity="0.84" />
    </g>

    <g transform="translate(130, 105)" data-testid="cook-confetti">
      <rect className="confetti-piece c1" x="-5" y="-2.5" width="10" height="5" rx="2.5" fill="#FFFDF9" />
      <circle className="confetti-piece c2" cx="0" cy="0" r="4" fill="#FFE082" />
      <rect className="confetti-piece c3" x="-5" y="-2.5" width="10" height="5" rx="2.5" fill="#FFEAD2" />
      <path className="confetti-piece c4" d="M0 -6 L2 -2 L6 0 L2 2 L0 6 L-2 2 L-6 0 L-2 -2 Z" fill="#FFFDF9" />
      <circle className="confetti-piece c5" cx="0" cy="0" r="3.5" fill="#FFC994" />
      <rect className="confetti-piece c6" x="-4.5" y="-2" width="9" height="4" rx="2" fill="#FFE082" />
      <path className="confetti-piece c7" d="M0 -5.5 L1.8 -1.8 L5.5 0 L1.8 1.8 L0 5.5 L-1.8 1.8 L-5.5 0 L-1.8 -1.8 Z" fill="#FFE082" />
      <circle className="confetti-piece c8" cx="0" cy="0" r="3.2" fill="#FFFDF9" />
    </g>

    <ellipse cx="130" cy="153" rx="84" ry="26" fill="#FFEAD2" />
    <ellipse cx="130" cy="148" rx="84" ry="25" fill="#FFFDF9" />
    <ellipse cx="130" cy="148" rx="62" ry="17" fill="#FFEAD2" />
    <path d="M72 152 C88 162, 110 166, 130 166 C152 166, 174 162, 188 152" stroke="#FFC994" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />

    <ellipse cx="130" cy="146" rx="46" ry="12" fill="#FFC994" />

    <g strokeLinecap="round">
      <rect x="94" y="122" width="24" height="10" rx="5" transform="rotate(-18 106 127)" fill="#FFEAD2" />
      <rect x="140" y="121" width="24" height="10" rx="5" transform="rotate(20 152 126)" fill="#FFEAD2" />
      <rect x="116" y="114" width="26" height="11" rx="5.5" transform="rotate(-4 129 119)" fill="#FFFDF9" />
      <rect x="85" y="135" width="25" height="10.5" rx="5.2" transform="rotate(11 97 140)" fill="#FFFDF9" />
      <rect x="115" y="131" width="26" height="11" rx="5.5" transform="rotate(-12 128 136)" fill="#FFEAD2" />
      <rect x="144" y="134" width="25" height="10.5" rx="5.2" transform="rotate(-14 156 139)" fill="#FFFDF9" />
      <rect x="103" y="143" width="26" height="10.5" rx="5.2" transform="rotate(5 116 148)" fill="#FFEAD2" />
      <rect x="131" y="142" width="26" height="10.5" rx="5.2" transform="rotate(-6 144 147)" fill="#FFFDF9" />
    </g>

    <circle cx="107" cy="133" r="5" fill="#FFE082" />
    <circle cx="149" cy="133" r="4.8" fill="#FFE082" />
    <circle cx="129" cy="144" r="4.8" fill="#FFE082" />
    <circle cx="94" cy="147" r="4" fill="#FFE082" />

    <g>
      <path d="M130 116 C115 111, 110 96, 121 90 C129 86, 134 100, 130 116 Z" fill="#FFFDF9" />
      <path d="M130 116 C145 111, 152 97, 141 91 C133 87, 127 101, 130 116 Z" fill="#FFEAD2" />
      <path d="M128 112 L122 98" stroke="#FFC994" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M132 112 L139 99" stroke="#FFC994" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  </svg>
);
