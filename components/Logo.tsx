import React from 'react';

const Logo: React.FC<{ className?: string }> = ({ className = 'h-8 w-auto' }) => (
  <img src="logo.png" alt="Seawise AuditPro Logo" className={className} />
);

export default Logo;