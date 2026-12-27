import { useEffect, useRef } from "react";

interface AudioVisualizerProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  color?: string;
}

export function AudioVisualizer({ analyser, isPlaying, color = "#00FFFF" }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const BAR_COUNT = 32;
    const dataArray = new Uint8Array(analyser?.frequencyBinCount || BAR_COUNT);
    let phase = 0;

    const draw = () => {
      animRef.current = requestAnimationFrame(draw);
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      phase += 0.04;

      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(dataArray);
      }

      const barW = W / BAR_COUNT;
      for (let i = 0; i < BAR_COUNT; i++) {
        let rawH: number;
        if (analyser && isPlaying) {
          rawH = (dataArray[i] / 255) * H;
        } else {
          // Idle wave animation
          rawH = (Math.sin(phase + i * 0.4) * 0.15 + 0.05) * H;
        }

        const alpha = isPlaying ? 0.7 : 0.2;
        const x = i * barW;
        const gradient = ctx.createLinearGradient(x, H, x, H - rawH);
        gradient.addColorStop(0, `${color}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`);
        gradient.addColorStop(1, `${color}22`);

        ctx.fillStyle = gradient;
        ctx.shadowBlur = isPlaying ? 8 : 0;
        ctx.shadowColor = color;
        ctx.fillRect(x + 1, H - rawH, barW - 2, rawH);
      }
    };

    draw();
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current); };
  }, [analyser, isPlaying, color]);

  return (
    <canvas
      ref={canvasRef}
      width={512}
      height={80}
      className="w-full h-full"
    />
  );
}
