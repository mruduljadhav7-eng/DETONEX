import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import Navigation from '@/components/Navigation';
import CapabilitySheet from '@/pages/CapabilitySheet';
import ValidationSummary from '@/pages/ValidationSummary';
import CompetitiveLandscape from '@/pages/CompetitiveLandscape';
import DGQAPlatform from '@/pages/DGQAPlatform';
import CompanyProfile from '@/pages/CompanyProfile';

const queryClient = new QueryClient();

function App() {
  const [activeDoc, setActiveDoc] = useState('capability');

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <div className="min-h-screen bg-background">
          <Navigation activeDoc={activeDoc} onDocChange={setActiveDoc} />
          
          <main className="py-8">
            <div className={activeDoc === 'capability' ? 'block' : 'hidden'}>
              <CapabilitySheet />
            </div>
            <div className={activeDoc === 'validation' ? 'block' : 'hidden'}>
              <ValidationSummary />
            </div>
            <div className={activeDoc === 'competitive' ? 'block' : 'hidden'}>
              <CompetitiveLandscape />
            </div>
            <div className={activeDoc === 'dgqa-platform' ? 'block' : 'hidden'}>
              <DGQAPlatform />
            </div>
            <div className={activeDoc === 'company' ? 'block' : 'hidden'}>
              <CompanyProfile />
            </div>
          </main>
        </div>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
