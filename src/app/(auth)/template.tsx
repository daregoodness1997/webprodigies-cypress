import React from 'react';
import ModeToggle from '@/components/global/mode-toggle';

interface TemplateProps {
  children: React.ReactNode;
}

const Template: React.FC<TemplateProps> = ({ children }) => {
  return (
    <div
      className="
      relative
      h-screen
      p-6 flex 
      justify-center"
    >
      <ModeToggle
        variant="outline"
        className="fixed right-4 top-4 z-50 bg-background"
      />
      {children}
    </div>
  );
};

export default Template;
