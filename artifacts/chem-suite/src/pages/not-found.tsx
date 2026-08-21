import { Link } from "wouter";
import { AlertTriangle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background text-foreground relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,0,0,0.1)_0%,transparent_70%)]" />
      
      <div className="text-center z-10 p-8 bg-black/40 backdrop-blur-md border border-destructive/20 rounded-2xl max-w-md">
        <AlertTriangle className="w-16 h-16 text-destructive mx-auto mb-6 animate-pulse" />
        <h1 className="text-3xl font-display font-bold mb-2 tracking-widest text-white">404</h1>
        <p className="text-muted-foreground mb-8 font-mono">SECTOR NOT FOUND IN SIMULATION</p>
        
        <Link href="/">
          <div className="inline-block px-6 py-3 bg-secondary text-secondary-foreground hover:bg-secondary/80 rounded-lg transition-colors font-medium cursor-pointer border border-white/10">
            Return to Laboratory
          </div>
        </Link>
      </div>
    </div>
  );
}
