import { useState } from 'react';
import { Printer } from 'lucide-react';

interface NavigationProps {
  activeDoc: string;
  onDocChange: (doc: string) => void;
}

const docs = [
  { id: 'capability', label: 'Capability Sheet' },
  { id: 'validation', label: 'Accuracy & Validation' },
  { id: 'competitive', label: 'Competitive Landscape' },
  { id: 'dgqa-platform', label: 'DGQA Platform' },
  { id: 'company', label: 'Company Profile' },
];

export default function Navigation({ activeDoc, onDocChange }: NavigationProps) {
  const handlePrint = () => {
    window.print();
  };

  return (
    <nav className="print-hide bg-primary border-b border-primary/20 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 py-4">
        <div className="flex items-center justify-between gap-8">
          <div className="flex items-baseline gap-3">
            <h1 className="text-white font-black text-lg tracking-tight">
              VALYRIS SYSTEMS
            </h1>
            <span className="text-accent text-sm font-semibold">
              DGQA Seminar Collateral
            </span>
          </div>
          
          <div className="flex items-center gap-2">
            {docs.map((doc) => (
              <button
                key={doc.id}
                onClick={() => onDocChange(doc.id)}
                data-testid={`tab-${doc.id}`}
                className={`px-4 py-2 text-sm font-semibold transition-colors rounded ${
                  activeDoc === doc.id
                    ? 'bg-accent text-primary'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
              >
                {doc.label}
              </button>
            ))}
            
            <button
              onClick={handlePrint}
              data-testid="button-print"
              className="ml-4 px-4 py-2 bg-accent text-primary font-semibold text-sm rounded hover:bg-accent/90 transition-colors flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
