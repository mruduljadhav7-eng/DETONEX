import { useState } from 'react';
import { Printer, FileText, FileType2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { PageOne } from '@/pages/PageOne';
import { PageTwo } from '@/pages/PageTwo';

export default function Pamphlet() {
  const [generating, setGenerating] = useState<'pptx' | 'docx' | null>(null);
  const { toast } = useToast();

  async function handleExport(format: 'pptx' | 'docx') {
    setGenerating(format);
    try {
      if (format === 'pptx') {
        const { generatePamphletPptx } = await import('@/lib/export-pptx');
        await generatePamphletPptx();
      } else {
        const { generatePamphletDocx } = await import('@/lib/export-docx');
        await generatePamphletDocx();
      }
    } catch (err) {
      console.error(`Failed to generate ${format} export`, err);
      toast({
        variant: 'destructive',
        title: 'Export failed',
        description: `Couldn't generate the ${format === 'pptx' ? 'PowerPoint' : 'Word'} file. Please try again.`,
      });
    } finally {
      setGenerating(null);
    }
  }

  return (
    <div className="pamphlet-shell min-h-screen bg-muted/50 py-8">
      <div className="print-hide fixed top-4 right-4 z-50 flex flex-col gap-2 items-end">
        <Button onClick={() => window.print()} className="gap-2" data-testid="button-print">
          <Printer className="w-4 h-4" />
          Print / Save as PDF
        </Button>
        <Button
          onClick={() => handleExport('pptx')}
          disabled={generating !== null}
          variant="secondary"
          className="gap-2"
          data-testid="button-download-pptx"
        >
          {generating === 'pptx' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
          Download as PowerPoint
        </Button>
        <Button
          onClick={() => handleExport('docx')}
          disabled={generating !== null}
          variant="secondary"
          className="gap-2"
          data-testid="button-download-docx"
        >
          {generating === 'docx' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileType2 className="w-4 h-4" />}
          Download as Word
        </Button>
      </div>

      <div className="pamphlet-pages flex flex-col items-center gap-8">
        <PageOne />
        <PageTwo />
      </div>
    </div>
  );
}
