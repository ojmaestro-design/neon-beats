declare module 'canvas-confetti' {
  interface Options {
    particleCount?: number; spread?: number; origin?: { x?: number; y?: number };
    colors?: string[]; angle?: number; startVelocity?: number; decay?: number;
    gravity?: number; drift?: number; ticks?: number; scalar?: number;
    zIndex?: number; shapes?: string[]; disableForReducedMotion?: boolean;
  }
  function confetti(options?: Options): Promise<null> | null;
  export = confetti;
}
