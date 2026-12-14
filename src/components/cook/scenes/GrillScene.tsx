import type React from "react";
import type { CookSceneProps } from "./types";

export const GrillScene: React.FC<CookSceneProps> = ({ className = "", isStatic }) => (
  <svg
    className={`cook-scene-svg${isStatic ? " is-static" : ""}${className ? ` ${className}` : ""}`}
    viewBox="0 0 260 210"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Grill bars with flickering flames and char marks appearing on food"
  >
    <ellipse cx="130" cy="182" rx="86" ry="11" fill="#9A3B04" opacity="0.34" />

    <g className="grill-smoke-1">
      <path d="M96 64 C90 52, 101 42, 94 30" stroke="#FFFDF9" strokeWidth="3.8" strokeLinecap="round" opacity="0.78" />
    </g>
    <g className="grill-smoke-2">
      <path d="M164 64 C170 52, 159 42, 166 30" stroke="#FFEAD2" strokeWidth="3.8" strokeLinecap="round" opacity="0.74" />
    </g>

    {/* Grill bowl / hearth base */}
    <path d="M46 146 H214 C210 167, 186 177, 130 177 C74 177, 50 167, 46 146 Z" fill="#9E3E05" />
    <path d="M162 146 H214 C210 167, 186 177, 130 177 C155 174, 168 164, 168 146 Z" fill="#7D2F03" opacity="0.6" />

    {/* Flickering flames beneath and licking up through grill bars */}
    <g className="grill-flame-1">
      <path d="M84 152 C72 152, 70 132, 84 114 C98 132, 96 152, 84 152 Z" fill="#FFE082" />
      <path d="M84 150 C78 150, 77 139, 84 127 C91 139, 90 150, 84 150 Z" fill="#FFFDF9" />
    </g>
    <g className="grill-flame-2">
      <path d="M115 154 C101 154, 99 130, 115 110 C131 130, 129 154, 115 154 Z" fill="#FFE082" />
      <path d="M115 151 C108 151, 107 136, 115 123 C123 136, 122 151, 115 151 Z" fill="#FFFDF9" />
    </g>
    <g className="grill-flame-3">
      <path d="M145 154 C131 154, 129 130, 145 110 C161 130, 159 154, 145 154 Z" fill="#FFE082" />
      <path d="M145 151 C138 151, 137 136, 145 123 C153 136, 152 151, 145 151 Z" fill="#FFFDF9" />
    </g>
    <g className="grill-flame-4">
      <path d="M176 152 C164 152, 162 132, 176 114 C190 132, 188 152, 176 152 Z" fill="#FFE082" />
      <path d="M176 150 C170 150, 169 139, 176 127 C183 139, 182 150, 176 150 Z" fill="#FFFDF9" />
    </g>

    {/* Grill frame & bars */}
    <ellipse cx="130" cy="128" rx="88" ry="18" fill="#FFFDF9" />
    <ellipse cx="130" cy="128" rx="79" ry="13.5" fill="#B54907" opacity="0.72" />
    <g stroke="#FFFDF9" strokeWidth="5.2" strokeLinecap="round">
      <line x1="66" y1="126" x2="194" y2="126" />
      <line x1="74" y1="133" x2="186" y2="133" />
      <line x1="78" y1="119" x2="182" y2="119" />
    </g>
    <g stroke="#FFEAD2" strokeWidth="3.4" strokeLinecap="round" opacity="0.9">
      <line x1="90" y1="115" x2="90" y2="140" />
      <line x1="116" y1="114" x2="116" y2="141" />
      <line x1="144" y1="114" x2="144" y2="141" />
      <line x1="170" y1="115" x2="170" y2="140" />
    </g>

    {/* Grilled food: plump fillet + pepper ring */}
    <g>
      <ellipse cx="122" cy="109" rx="44" ry="17" fill="#FFEAD2" />
      <ellipse cx="122" cy="103" rx="44" ry="16" fill="#FFFDF9" />
      <ellipse cx="122" cy="103" rx="38" ry="12.5" fill="#FFC994" />
      <ellipse cx="176" cy="111" rx="16" ry="9" fill="#FFFDF9" />
      <ellipse cx="176" cy="111" rx="9" ry="4.8" fill="#B54907" />
    </g>

    {/* Bold grill marks appearing */}
    <g className="grill-marks-group" stroke="#8C3304" strokeWidth="5.2" strokeLinecap="round">
      <line x1="95" y1="95" x2="112" y2="113" />
      <line x1="114" y1="93" x2="131" y2="113" />
      <line x1="133" y1="95" x2="149" y2="111" />
    </g>
  </svg>
);
