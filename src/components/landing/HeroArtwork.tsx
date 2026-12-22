export default function HeroArtwork() {
  return (
    <svg viewBox="0 0 540 422" fill="none" aria-hidden="true">
      <defs>
        <pattern id="ledger-grid" width="22" height="22" patternUnits="userSpaceOnUse">
          <path d="M22 0H0v22" stroke="var(--art-line)" strokeOpacity=".32"/>
        </pattern>
      </defs>
      <rect x="0" y="0" width="540" height="422" rx="12" fill="var(--art-paper)"/>
      <rect x="0" y="0" width="540" height="422" rx="12" fill="url(#ledger-grid)"/>
      <path d="M51 305 282 173l205 112-229 110z" fill="var(--art-edge)" opacity=".42"/>
      <g stroke="var(--art-ink)" strokeWidth="1.5" strokeLinejoin="round">
        <path d="m77 259 183-102 183 96v31L260 385 77 286Z" fill="var(--art-edge)"/>
        <path d="m77 259 183-102 183 96-183 105Z" fill="var(--bg-surface)"/>
        <path d="M260 358v27m-174-111 165 91m18 1 165-93" opacity=".6"/>
        <path d="m80 247 180-101 180 94v13L260 354 80 257Z" fill="var(--art-indigo)"/>
        <path d="m80 247 180-101 180 94-180 102Z" fill="var(--art-cover)"/>
        <path d="M123 223 305 316" stroke="var(--art-indigo)" strokeWidth="2"/>
        <path d="m208 222 64-35 72 37-63 36z" fill="var(--art-paper)"/>
        <path d="m236 224 36-20 41 21-36 20z" stroke="var(--art-line)" />
        <path d="m251 223 21-12m-12 16 27-15m-17 21 17-9" stroke="var(--art-indigo)" strokeLinecap="round"/>
        <path d="M327 317v39l15-17 13 2v-40" fill="var(--art-gold)"/>
        <g>
          <path d="m149 142 75-42 87 47v84l-12-3-11 16-11-4-13 15-115-60z" fill="var(--bg-surface)"/>
          <path d="m149 142 115 60 47-55m-47 55v53" stroke="var(--art-line)"/>
          <path d="m162 157 78 41m-78-28 47 25m-47-12 64 34" stroke="var(--art-line)" strokeLinecap="round"/>
          <path d="m176 139 46-25 65 34-44 26z" fill="var(--art-paper)" stroke="var(--art-line)"/>
          <path d="m194 141 29-16m-18 22 19-10" stroke="var(--art-indigo)" strokeLinecap="round"/>
        </g>
        <g transform="translate(372 147)">
          <path d="M-35 0v15c0 12 16 22 35 22s35-10 35-22V0" fill="var(--art-edge)"/>
          <ellipse rx="35" ry="22" fill="var(--art-gold)"/>
          <ellipse rx="25" ry="15" stroke="var(--art-line)"/>
          <path d="M-9 3-4-8 6-3 1 8m-12-3 22-12" strokeLinecap="round"/>
        </g>
        <g transform="translate(410 113)">
          <path d="M-23 0v9c0 8 10 14 23 14S23 17 23 9V0" fill="var(--art-edge)"/>
          <ellipse rx="23" ry="14" fill="var(--art-gold)"/>
          <ellipse rx="14" ry="8" stroke="var(--art-line)"/>
        </g>
      </g>
      <path d="M108 111v26m-13-13h26m349 65v18m-9-9h18M101 351h30m-15-8v16" stroke="var(--art-line)" strokeWidth="1.5"/>
      <path d="M34 43V26h17m455 17V26h-17m17 353v17h-17m-455-17v17h17" stroke="var(--art-line)" strokeWidth="1.5" />
    </svg>
  )
}
