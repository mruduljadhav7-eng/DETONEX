import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageOne } from '@/pages/PageOne';
import { PageTwo } from '@/pages/PageTwo';

export default function Pamphlet() {
  return (
    <div className="pamphlet-shell min-h-screen bg-muted/50 py-8">
      <div className="print-hide fixed top-4 right-4 z-50">
        <Button onClick={() => window.print()} className="gap-2" data-testid="button-print">
          <Printer className="w-4 h-4" />
          Print / Save as PDF
        </Button>
      </div>

      <div className="pamphlet-pages flex flex-col items-center gap-8">
        <PageOne />
        <PageTwo />
      </div>
    </div>
  );
}
