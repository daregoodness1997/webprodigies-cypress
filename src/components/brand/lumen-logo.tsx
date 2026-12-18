import React from 'react';

interface LumenOneMarkProps {
  className?: string;
}

export const LumenOneMark: React.FC<LumenOneMarkProps> = ({ className }) => {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 2.5a9.5 9.5 0 1 0 9.5 9.5H12V2.5Z"
        fill="currentColor"
      />
      <path
        d="M14.25 2.5A9.5 9.5 0 0 1 21.5 9.75h-7.25V2.5Z"
        fill="currentColor"
        fillOpacity="0.55"
      />
    </svg>
  );
};

export default LumenOneMark;
