import React from 'react';
import ModeToggle from '@/components/global/mode-toggle';

interface TemplateProps {
  children: React.ReactNode;
}

const Template: React.FC<TemplateProps> = ({ children }) => {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-canvas p-4 text-ink sm:p-6">
      <ModeToggle
        variant="outline"
        className="fixed right-4 top-4 z-50 bg-surface shadow-pill"
      />
      <div className="w-full max-w-[448px] rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        {children}
      </div>
    </div>
  );
};

export default Template;
