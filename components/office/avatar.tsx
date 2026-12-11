import type { AgentProfile } from "@/lib/agency/types";

/** A small illustrated employee. Each one has their own look so the floor reads like a real team. */
export function AgentAvatar({ look, size = 72, working = false }: { look: AgentProfile["look"]; size?: number; working?: boolean }) {
  const { skin, hair, hairStyle, shirt, accent, glasses, beard } = look;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-hidden="true" className={working ? "agent-typing" : undefined}>
      <defs>
        <linearGradient id={`sh-${shirt}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={shirt} />
          <stop offset="1" stopColor={shirt} stopOpacity=".78" />
        </linearGradient>
      </defs>
      {/* shoulders */}
      <path d="M8 100c2-22 18-32 42-32s40 10 42 32z" fill={`url(#sh-${shirt})`} />
      <path d="M38 70l12 14 12-14" fill="none" stroke={accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity=".9" />
      {/* neck */}
      <rect x="43" y="58" width="14" height="14" rx="5" fill={skin} />
      <rect x="43" y="64" width="14" height="6" fill="#000" opacity=".12" />
      {/* hair back */}
      {hairStyle === "long" && <path d="M25 48c-4 24 2 38 8 40h34c6-2 12-16 8-40-3-22-47-22-50 0z" fill={hair} />}
      {hairStyle === "curly" && (
        <g fill={hair}>
          {[[28, 36], [38, 28], [50, 25], [62, 28], [72, 36], [24, 48], [76, 48]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="11" />)}
        </g>
      )}
      {/* head */}
      <ellipse cx="50" cy="44" rx="20" ry="23" fill={skin} />
      {/* ears */}
      <circle cx="30" cy="46" r="3.6" fill={skin} />
      <circle cx="70" cy="46" r="3.6" fill={skin} />
      {/* hair front */}
      {hairStyle === "short" && <path d="M30 40c0-16 11-22 21-22s20 6 20 22c-6-8-14-11-22-11s-13 3-19 11z" fill={hair} />}
      {hairStyle === "long" && <path d="M29 42c0-16 10-23 22-23s20 8 20 23c-4-9-10-13-20-13s-18 4-22 13z" fill={hair} />}
      {hairStyle === "bun" && (
        <>
          <circle cx="50" cy="16" r="9" fill={hair} />
          <path d="M30 42c0-16 10-23 21-23s19 7 19 23c-5-9-11-12-20-12s-15 3-20 12z" fill={hair} />
        </>
      )}
      {hairStyle === "cap" && (
        <>
          <path d="M28 40c0-17 11-24 23-24s20 7 21 24z" fill={hair} />
          <path d="M28 40h46c3 0 10 2 14 6-12 0-34-1-60-1z" fill={hair} opacity=".85" />
        </>
      )}
      {hairStyle === "curly" && <path d="M30 40c2-12 10-17 20-17s18 5 20 17c-6-6-12-8-20-8s-14 2-20 8z" fill={hair} />}
      {/* face */}
      <circle cx="42" cy="46" r="2.4" fill="#1b1b1b" />
      <circle cx="58" cy="46" r="2.4" fill="#1b1b1b" />
      <path d={working ? "M43 57q7 3 14 0" : "M43 56q7 5 14 0"} fill="none" stroke="#7a3b2e" strokeWidth="2.2" strokeLinecap="round" />
      {beard && <path d="M31 52c2 16 10 22 19 22s17-6 19-22c-4 6-9 8-19 8s-15-2-19-8z" fill={hair} opacity=".92" />}
      {glasses && (
        <g fill="none" stroke="#111" strokeWidth="1.8">
          <rect x="34" y="40.5" width="13" height="10" rx="4" />
          <rect x="53" y="40.5" width="13" height="10" rx="4" />
          <path d="M47 45h6" />
        </g>
      )}
    </svg>
  );
}
