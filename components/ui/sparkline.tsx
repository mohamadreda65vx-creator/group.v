import { cn } from "@/lib/utils";

interface SparklineProps {
  data: number[];
  color?: string;
  className?: string;
}

export function Sparkline({
  data,
  color = "#A78BFA",
  className,
}: SparklineProps) {
  if (data.length < 2) {
    return null;
  }

  const width = 104;
  const height = 36;
  const padding = 3;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data.map((value, index) => {
    const x =
      padding +
      (index / Math.max(1, data.length - 1)) * (width - padding * 2);
    const y =
      height -
      padding -
      ((value - min) / range) * (height - padding * 2);

    return { x, y };
  });

  const line = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`)
    .join(" ");
  const area = `${line} L${points[points.length - 1].x} ${height} L${points[0].x} ${height} Z`;
  const last = points[points.length - 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={cn("h-9 w-[104px] overflow-visible", className)}
    >
      <path d={area} fill={color} opacity={0.08} />
      <path
        d={line}
        stroke={color}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.9}
      />
      <circle cx={last.x} cy={last.y} r={2.6} fill={color} />
    </svg>
  );
}
