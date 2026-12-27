import { motion } from "framer-motion";

interface HealthBarProps {
  current: number;
  max: number;
}

export function HealthBar({ current, max }: HealthBarProps) {
  const segments = Array.from({ length: max }, (_, i) => i);

  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-sm font-bold text-primary animate-pulse">INTEGRITY</span>
      <div className="flex gap-1">
        {segments.map((i) => (
          <motion.div
            key={i}
            initial={false}
            animate={{
              opacity: i < current ? 1 : 0.2,
              backgroundColor: i < current ? "#00F0FF" : "#1a1a1a",
              boxShadow: i < current ? "0 0 10px #00F0FF" : "none"
            }}
            className="h-4 w-8 skew-x-[-12deg] border border-cyan-900"
          />
        ))}
      </div>
    </div>
  );
}
