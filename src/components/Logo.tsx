/**
 * The mark: a pen nib whose slit grows into a decision tree, on a highlighter-yellow tile.
 * Writing turns into branching rules; one leaf is marked, the rule the engine just found.
 */
export function LogoMark({ size = 32, title = 'Unwritten' }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={title}>
      <rect x="1.5" y="1.5" width="61" height="61" rx="14" fill="#F6DC84" stroke="#26231F" strokeOpacity="0.35" strokeWidth="1.5" />
      <path d="M19 12 Q32 8 45 12 L47 29 Q43.5 41.5 32 55 Q20.5 41.5 17 29 Z" fill="#26231F" />
      <g stroke="#F6DC84" strokeWidth="2.3" strokeLinecap="round" fill="none">
        <path d="M32 54 L32 35" />
        <path d="M32 35 L25 27 M32 35 L39 27" />
        <path d="M25 27 L21.5 20 M25 27 L28.5 20 M39 27 L35.5 20 M39 27 L42.5 20" />
      </g>
      <circle cx="32" cy="35" r="3" fill="#F6DC84" />
      <g fill="#F6DC84">
        <circle cx="21.5" cy="19.5" r="2.2" />
        <circle cx="28.5" cy="19.5" r="2.2" />
        <circle cx="42.5" cy="19.5" r="2.2" />
      </g>
      <circle cx="35.5" cy="19.5" r="2.7" fill="#CD6C5D" stroke="#F6DC84" strokeWidth="1" />
    </svg>
  );
}

export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <span className="wordmark" style={{ fontSize: size * 0.7 }}>
      <LogoMark size={size} />
      <span>unwritten</span>
    </span>
  );
}
