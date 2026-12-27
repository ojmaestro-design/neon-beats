import { Link } from "wouter";
import { NeonButton } from "@/components/NeonButton";
import { AlertTriangle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-black text-white p-4">
      <AlertTriangle className="h-24 w-24 text-primary animate-pulse mb-8" />
      <h1 className="text-6xl font-black italic tracking-tighter mb-4 text-center">
        404 <span className="text-primary">ERROR</span>
      </h1>
      <p className="text-xl text-gray-400 mb-8 max-w-md text-center font-display">
        The requested sector has been corrupted or does not exist.
      </p>
      <Link href="/">
        <NeonButton variant="primary">
          Return to Base
        </NeonButton>
      </Link>
    </div>
  );
}
