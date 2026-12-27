import { forwardRef } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface CyberButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "accent" | "outline";
  size?: "sm" | "md" | "lg";
}

export const CyberButton = forwardRef<HTMLButtonElement, CyberButtonProps>(
  ({ className, variant = "primary", size = "md", children, ...props }, ref) => {
    
    const variants = {
      primary: "bg-primary text-primary-foreground border-primary hover:shadow-[0_0_20px_rgba(255,0,85,0.6)]",
      secondary: "bg-secondary text-secondary-foreground border-secondary hover:shadow-[0_0_20px_rgba(0,240,255,0.6)]",
      accent: "bg-accent text-accent-foreground border-accent hover:shadow-[0_0_20px_rgba(255,215,0,0.6)]",
      outline: "bg-transparent border-2 border-white/20 text-white hover:border-white hover:bg-white/5",
    };

    const sizes = {
      sm: "px-4 py-2 text-sm",
      md: "px-8 py-3 text-base",
      lg: "px-10 py-4 text-xl",
    };

    return (
      <motion.button
        ref={ref}
        whileHover={{ scale: 1.02, x: 2 }}
        whileTap={{ scale: 0.98 }}
        className={cn(
          "relative font-display uppercase tracking-widest font-bold border-2 skew-x-[-10deg] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed group",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        <span className="inline-block skew-x-[10deg]">{children}</span>
        
        {/* Decoration Corners */}
        <div className="absolute top-0 left-0 w-2 h-2 border-t-2 border-l-2 border-white opacity-0 group-hover:opacity-100 transition-opacity" />
        <div className="absolute bottom-0 right-0 w-2 h-2 border-b-2 border-r-2 border-white opacity-0 group-hover:opacity-100 transition-opacity" />
      </motion.button>
    );
  }
);
CyberButton.displayName = "CyberButton";
