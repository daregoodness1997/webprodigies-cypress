import React from 'react';
import CustomDialogTrigger from '../global/custom-dialog-trigger';
import TrashRestore from './trash-restore';

interface TrashProps {
  children: React.ReactNode;
  className?: string;
}

const Trash: React.FC<TrashProps> = ({ children, className }) => {
  return (
    <CustomDialogTrigger
      header="Trash"
      content={<TrashRestore />}
      className={className}
    >
      {children}
    </CustomDialogTrigger>
  );
};

export default Trash;
