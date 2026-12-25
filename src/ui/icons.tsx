import type { ReactNode } from "react";
// One icon set: 24 px grid, 2.5 px round strokes, coloured by the text around it.
const Icon = ({ children, size = 24 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
export const SoundOn = () => <Icon><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" /><path d="M15.5 9a4.4 4.4 0 0 1 0 6M18.3 6.4a8.2 8.2 0 0 1 0 11.2" /></Icon>;
export const SoundOff = () => <Icon><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" /><path d="m16 9.5 5 5m0-5-5 5" /></Icon>;
export const Pause = () => <Icon><path d="M8.5 5.5v13M15.5 5.5v13" strokeWidth="3.6" /></Icon>;
export const Horn = () => <Icon size={30}><path d="M3 10v4h3l9 4.5v-13L6 10z" /><path d="M18.5 9.5a4 4 0 0 1 0 5M7 14.2l1.2 4.3h2.6l-.9-3" /></Icon>;
export const Coin = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ffcf3f" stroke="#1d1436" strokeWidth="2.4" /><path d="m9.4 17 1.2-7h2.8l1.2 7z" fill="#a35c0f" /><circle cx="12" cy="7.8" r="1.9" fill="#a35c0f" /></svg>
);
export const Task = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2.6h14v18.8l-7-4.4-7 4.4z" fill="#7ff0c8" stroke="#1d1436" strokeWidth="2.4" strokeLinejoin="round" /><path d="m8.4 9.6 2.6 2.6 4.8-5" fill="none" stroke="#1d1436" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const Lamp = ({ lit }: { lit: boolean }) => (
  <svg width="17" height="22" viewBox="0 0 20 26" aria-hidden="true"><path d="M6 6.5a4 4 0 0 1 8 0" fill="none" stroke="#1d1436" strokeWidth="2.4" /><rect x="3" y="7" width="14" height="14" rx="4" fill={lit ? "#ffd84f" : "#4a3f78"} stroke="#1d1436" strokeWidth="2.4" /><rect x="2" y="20" width="16" height="4.4" rx="2" fill={lit ? "#ff6a4d" : "#6a5f98"} stroke="#1d1436" strokeWidth="2" />{lit ? <path d="M10 10.4c2.4 2.6 2.4 5.4 0 7-2.4-1.6-2.4-4.4 0-7z" fill="#fff" /> : <path d="m7.4 11.6 5.2 5.2m0-5.2-5.2 5.2" stroke="#1d1436" strokeWidth="2.2" strokeLinecap="round" />}</svg>
);
export const Stall = () => (
  <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" stroke="#1d1436" strokeWidth="2.4" strokeLinejoin="round"><path d="M7 17v18h26V17" fill="#b57a4f" /><path d="M5 26h30v5H5z" fill="#d99a63" /><path d="M6 5h28l4 11H2z" fill="#fff6ea" /><path d="M6 5h7l-2 11H2zM20 5h-1l0 11h8L26.500 5z" fill="#ff6a4d" /><path d="M2 16a4.500 4.500 0 0 0 9 0 4.500 4.500 0 0 0 9 0 4.500 4.500 0 0 0 9 0 4.500 4.500 0 0 0 9 0z" fill="#ffcf4a" /></svg>
);
