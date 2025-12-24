import { createContext, useContext, useEffect } from 'react';

export type AnalysisScopeValue = 'recipient' | 'category' | 'all';

export interface AnalysisScopeOption {
  value: AnalysisScopeValue;
  label: string;
  description?: string;
}

export interface SidebarAnalysisScopeConfig {
  currentValue: AnalysisScopeValue;
  recipientEmailCount?: number;
  selectedCategories: string[];
  availableCategories: Array<{
    value: string;
    label: string;
  }>;
  onChange: (value: AnalysisScopeValue) => void;
  onCategoriesChange: (categories: string[]) => void;
}

export interface DashboardSidebarAnalysisScopeContextValue {
  registerAnalysisScopeConfig: (
    config: SidebarAnalysisScopeConfig | null
  ) => void;
}

export const DashboardSidebarAnalysisScopeContext =
  createContext<DashboardSidebarAnalysisScopeContextValue | null>(null);

export const useDashboardSidebarAnalysisScope = (
  config: SidebarAnalysisScopeConfig | null
) => {
  const context = useContext(DashboardSidebarAnalysisScopeContext);

  useEffect(() => {
    if (!context) {
      return;
    }

    context.registerAnalysisScopeConfig(config);

    return () => {
      context.registerAnalysisScopeConfig(null);
    };
  }, [config, context]);
};
