import React from 'react';
import CustomDialogTrigger from '../global/custom-dialog-trigger';
import SettingsForm from './settings-form';

interface SettingsProps {
  children: React.ReactNode;
  className?: string;
}

const Settings: React.FC<SettingsProps> = ({ children, className }) => {
  return (
    <CustomDialogTrigger
      header="Settings"
      content={<SettingsForm />}
      className={className}
    >
      {children}
    </CustomDialogTrigger>
  );
};

export default Settings;
