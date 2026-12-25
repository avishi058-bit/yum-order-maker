import { memo } from "react";

/** A small red chili: this burger is hot. */
const ChiliMark = ({ className = "", style }: { className?: string; style?: React.CSSProperties }) => (
  <svg viewBox="0 0 48 48" className={className} style={style} aria-hidden="true">
    <path d="M33 13c5 3 6 9 3 16-4 9-14 15-28 15-2 0-3-2-1-3 9-4 11-9 12-16 1-8 7-15 14-12Z" fill="#e02418" stroke="#fff" strokeWidth="5" strokeLinejoin="round" paintOrder="stroke" />
    <path d="M36 28c-4 8-13 14-27 14 14-2 21-8 24-18 1-4 1-7-1-10 5 3 7 8 4 14Z" fill="#a8130d" />
    <path d="M23 24c1-4 4-7 7-7" fill="none" stroke="#ff9c8d" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M23 15c2-5 13-6 15 2-4-2-6 0-8 2-1-3-4-4-7-4Z" fill="#3c9a2c" />
    <path d="M31 12c0-4 2-7 6-8" fill="none" stroke="#3c9a2c" strokeWidth="3.6" strokeLinecap="round" />
  </svg>
);

export default memo(ChiliMark);
