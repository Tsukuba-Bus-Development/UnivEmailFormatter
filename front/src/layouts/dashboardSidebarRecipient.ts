import { createContext, useContext, useEffect } from 'react';

export interface SidebarRecipientOption {
  value: string;
  label: string;
  emailCount?: number;
  description?: string;
}

export interface SidebarRecipientConfig {
  label?: string;
  placeholder?: string;
  currentValue: string;
  summary?: string;
  helperText?: string;
  options: SidebarRecipientOption[];
  onChange: (value: string) => void;
  onReload?: () => void;
  isReloading?: boolean;
}

export interface DashboardSidebarRecipientContextValue {
  registerRecipientConfig: (config: SidebarRecipientConfig | null) => void;
}

export const DashboardSidebarRecipientContext =
  createContext<DashboardSidebarRecipientContextValue | null>(null);

export const useDashboardSidebarRecipient = (
  config: SidebarRecipientConfig | null
) => {
  const context = useContext(DashboardSidebarRecipientContext);

  useEffect(() => {
    if (!context) {
      return;
    }

    context.registerRecipientConfig(config);

    return () => {
      context.registerRecipientConfig(null);
    };
  }, [config, context]);
};
