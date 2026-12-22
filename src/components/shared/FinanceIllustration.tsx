export type FinanceConcept = 'wallet' | 'transaction' | 'receipt' | 'budget' | 'savings' | 'assets' | 'chart' | 'debt' | 'calendar'

const marks: Record<FinanceConcept, React.ReactNode> = {
  wallet: <><path d="M16 21V17l22-6v8"/><rect x="13" y="19" width="38" height="25" rx="3"/><path d="M51 27H40a5 5 0 0 0 0 10h11m-11-5h.1"/></>,
  transaction: <path d="M13 23h36m-8-8 8 8-8 8M49 37H13m8-8-8 8 8 8"/>,
  receipt: <path d="M20 11h24v35l-6-3-6 3-6-3-6 3V11Zm6 10h12m-12 7h12m-12 7h7"/>,
  budget: <><circle cx="31" cy="29" r="16"/><path d="M31 13v16h16M31 29 20 40"/></>,
  savings: <><path d="M20 21h24v6l4 6v13H16V33l4-6v-6Zm-2 0h28v-7H18z"/><path d="M27 34h10m-5-5v10"/></>,
  assets: <><path d="m13 23 19-11 19 11-19 10-19-10Zm0 7 19 11 19-11m-38 8 19 11 19-11"/></>,
  chart: <path d="M15 14v30h35M22 37V29h5v8zm10 0V23h5v14zm10 0V16h5v21z"/>,
  debt: <><path d="M14 17h36v24H14z"/><circle cx="32" cy="29" r="5"/><path d="M20 23h3m18 12h3"/></>,
  calendar: <><rect x="15" y="15" width="34" height="30" rx="3"/><path d="M15 25h34M24 12v7m16-7v7m-17 13h4m7 0h6m-17 6h4"/></>,
}

export default function FinanceIllustration({ concept, className }: { concept: FinanceConcept; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 68" fill="none" aria-hidden="true">
      <path d="m5 38 27-15 27 15v7L32 61 5 45z" fill="var(--art-edge)" stroke="var(--art-line)" strokeLinejoin="round" />
      <path d="m5 38 27-15 27 15-27 15z" fill="var(--art-paper)" stroke="var(--art-line)" strokeLinejoin="round" />
      <g fill="var(--bg-surface)" stroke="var(--accent-light)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {marks[concept]}
      </g>
    </svg>
  )
}
