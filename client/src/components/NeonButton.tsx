import { motion } from "framer-motion";
import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface NeonButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: "primary" | "secondary" | "accent" | "dlc";
  size?: "sm" | "md" | "lg";
  fullWidth?: boolean;
}

export function NeonButton({ 
  children, 
  className, 
  variant = "primary", 
  size = "md",
  fullWidth = false,
  ...props 
}: NeonButtonProps) {
  const variants = {
    primary: "border-primary text-primary hover:bg-primary/10 shadow-[0_0_15px_rgba(255,0,85,0.3)] hover:shadow-[0_0_25px_rgba(255,0,85,0.6)]",
    secondary: "border-secondary text-secondary hover:bg-secondary/10 shadow-[0_0_15px_rgba(0,255,255,0.3)] hover:shadow-[0_0_25px_rgba(0,255,255,0.6)]",
    accent: "border-accent text-accent hover:bg-accent/10 shadow-[0_0_15px_rgba(180,0,255,0.3)] hover:shadow-[0_0_25px_rgba(180,0,255,0.6)]",
    dlc: "border-yellow-500 text-yellow-500 hover:bg-yellow-500/10 shadow-[0_0_15px_rgba(255,215,0,0.3)] hover:shadow-[0_0_25px_rgba(255,215,0,0.6)]",
  };

  const sizes = {
    sm: "px-4 py-2 text-sm",
    md: "px-8 py-4 text-xl",
    lg: "px-12 py-6 text-2xl font-black",
  };

  return (
    <motion.button
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      className={cn(
        "relative uppercase font-bold tracking-widest border-2 transition-all duration-200 backdrop-blur-sm",
        "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100",
        variants[variant],
        sizes[size],
        fullWidth && "w-full",
        className
      )}
      {...props}
    >
      <span className="relative z-10">{children}</span>
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent skew-x-12 translate-x-[-150%] group-hover:translate-x-[150%] transition-transform duration-1000" />
    </motion.button>
  );
}
