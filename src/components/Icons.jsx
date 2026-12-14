const I = ({ d, size = 18, ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
    {d}
  </svg>
);
export const Sun = (p) => <I {...p} d={<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>} />;
export const Moon = (p) => <I {...p} d={<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />} />;
export const Monitor = (p) => <I {...p} d={<><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" /></>} />;
export const Up = (p) => <I {...p} d={<path d="m18 15-6-6-6 6" />} />;
export const Down = (p) => <I {...p} d={<path d="m6 9 6 6 6-6" />} />;
export const Top = (p) => <I {...p} d={<><path d="M5 4h14" /><path d="m18 14-6-6-6 6M12 8v13" /></>} />;
export const Play = (p) => <I {...p} d={<path d="M7 4v16l13-8z" />} />;
export const Next = (p) => <I {...p} d={<><path d="M5 4v16l11-8z" /><path d="M19 5v14" /></>} />;
export const Check = (p) => <I {...p} d={<path d="M20 6 9 17l-5-5" />} />;
export const X = (p) => <I {...p} d={<path d="M18 6 6 18M6 6l12 12" />} />;
export const Edit = (p) => <I {...p} d={<><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>} />;
export const Swap = (p) => <I {...p} d={<><path d="m8 3-4 4 4 4" /><path d="M4 7h16" /><path d="m16 21 4-4-4-4" /><path d="M20 17H4" /></>} />;
export const Undo = (p) => <I {...p} d={<><path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-15-6.7L3 13" /></>} />;
export const Trash = (p) => <I {...p} d={<><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></>} />;
export const Plus = (p) => <I {...p} d={<path d="M12 5v14M5 12h14" />} />;
export const Link = (p) => <I {...p} d={<><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></>} />;
export const Screen = (p) => <I {...p} d={<><rect x="2" y="4" width="20" height="13" rx="2" /><path d="M12 17v4M8 21h8" /></>} />;
export const Copy = (p) => <I {...p} d={<><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>} />;
export const Trophy = (p) => <I {...p} d={<><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" /></>} />;
export const Expand = (p) => <I {...p} d={<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" />} />;
export const Arrow = (p) => <I {...p} d={<path d="M5 12h14M13 5l7 7-7 7" />} />;
export const Mic = (p) => <I {...p} d={<><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0M12 17v5" /></>} />;
export const Wheel = (p) => <I {...p} d={<><circle cx="12" cy="12" r="9" /><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4" /><circle cx="12" cy="12" r="2" /></>} />;
export const Ticket = (p) => <I {...p} d={<><path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" /><path d="M14 6v12" strokeDasharray="2 2" /></>} />;
export const Bell = (p) => <I {...p} d={<><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></>} />;
export const Mail = (p) => <I {...p} d={<><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></>} />;
export const Phone = (p) => <I {...p} d={<><rect x="6" y="2" width="12" height="20" rx="2" /><path d="M11 18h2" /></>} />;
export const Download = (p) => <I {...p} d={<><path d="M12 3v12M7 10l5 5 5-5" /><path d="M5 21h14" /></>} />;
export const Calendar = (p) => <I {...p} d={<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>} />;
export const Shuffle = (p) => <I {...p} d={<><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></>} />;
export const Send = (p) => <I {...p} d={<><path d="M22 2 11 13" /><path d="M22 2 15 22l-4-9-9-4z" /></>} />;
export const Pause = (p) => <I {...p} d={<path d="M8 5v14M16 5v14" />} />;
export const Users = (p) => <I {...p} d={<><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 9M22 21a7 7 0 0 0-4-6.3" /></>} />;

