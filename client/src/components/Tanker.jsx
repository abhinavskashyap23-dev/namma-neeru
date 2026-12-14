const LENGTH = { 6000: 150, 8000: 190, 12000: 250 };

/** A Bengaluru water tanker whose tank grows with the capacity you pick. */
export default function Tanker({ capacity = 6000 }) {
  const tank = LENGTH[capacity];
  return (
    <svg className="tanker" viewBox="0 0 360 150" role="img" aria-label={`${capacity} litre water tanker`}>
      <g className="tanker-body" style={{ transform: `translateX(${250 - tank}px)` }}>
        <rect x="12" y="104" width={tank + 84} height="10" fill="var(--ink)" />
        <rect className="tank" x="12" y="30" width={tank} height="72" rx="30" fill="var(--teal)" />
        <rect x="26" y="46" width={tank - 28} height="40" rx="4" fill="var(--marigold)" />
        <text x={12 + tank / 2} y="75" textAnchor="middle" className="tanker-text">
          ನೀರು · WATER
        </text>
        <rect x={tank / 2 - 4} y="20" width="32" height="12" rx="3" fill="var(--ink)" />
        <path d={`M${tank + 22} 104V52q0-8 8-8h30q7 0 10 6l14 26q4 6 4 12v16z`} fill="var(--marigold)" />
        <path d={`M${tank + 46} 54h15q3 0 5 3l10 19h-30z`} fill="var(--paper)" />
        <rect x={tank + 22} y="86" width="66" height="5" fill="var(--teal)" />
        {[42, 80, tank + 60].map((x) => (
          <g key={x}>
            <circle cx={x} cy="116" r="17" fill="var(--ink)" />
            <circle cx={x} cy="116" r="7" fill="var(--paper)" />
          </g>
        ))}
      </g>
      <rect x="0" y="133" width="360" height="3" fill="var(--ink)" />
    </svg>
  );
}
