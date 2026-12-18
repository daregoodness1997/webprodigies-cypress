import React from 'react';

interface LayoutProps {
  children: React.ReactNode;
  params: any;
}

const Layout: React.FC<LayoutProps> = async ({ children }) => {
  return <div className="min-h-screen bg-canvas text-ink">{children}</div>;
};

export default Layout;
