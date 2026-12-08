export function StudioMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="currentColor"
      aria-hidden="true"
    >
      {Array.from({ length: 10 }, (_, i) => (
        <ellipse
          key={i}
          cx="20"
          cy="10"
          rx="4.1"
          ry="9.2"
          transform={`rotate(${i * 36} 20 20)`}
        />
      ))}
      <circle cx="20" cy="20" r="7" />
    </svg>
  );
}
