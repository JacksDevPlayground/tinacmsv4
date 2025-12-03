import React, { createContext, useContext, useCallback } from "react";
import type { ObjectField } from "@tinacms/core";
import type { NavigationSegment } from "../store/navigation";
import { useTinaStore } from "../store";

/**
 * Panel context value - provides navigation functions that work
 * either in the main form or within a panel depending on context
 */
interface PanelContextValue {
  /** Whether we're currently inside a panel */
  isInPanel: boolean;
  /** Navigate into a nested field (uses main or panel navigation based on context) */
  navigateInto: (segment: NavigationSegment) => void;
  /** Open a side panel for an object field (only works outside panels) */
  openPanel: (
    field: ObjectField,
    fieldPath: string,
    value: Record<string, unknown>,
    onChange: (value: Record<string, unknown>) => void,
  ) => void;
}

const PanelContext = createContext<PanelContextValue | null>(null);

/**
 * Hook to get panel-aware navigation functions
 * If inside a panel, navigation goes within the panel
 * If outside a panel, navigation goes in the main form
 */
export function usePanelNavigation() {
  const context = useContext(PanelContext);

  // Get store navigation functions
  const mainNavigateInto = useTinaStore((state) => state.navigateInto);
  const mainOpenPanel = useTinaStore((state) => state.openPanel);

  // If we have context, use it (we're in a panel)
  if (context) {
    return context;
  }

  // Otherwise use main navigation
  return {
    isInPanel: false,
    navigateInto: mainNavigateInto,
    openPanel: mainOpenPanel,
  };
}

interface PanelContextProviderProps {
  children: React.ReactNode;
}

/**
 * Provider component that wraps content inside a panel
 * This makes nested field plugins use panel navigation instead of main navigation
 */
export function PanelContextProvider({ children }: PanelContextProviderProps) {
  const panelNavigateInto = useTinaStore((state) => state.panelNavigateInto);

  // When inside a panel, navigateInto uses panel navigation
  const navigateInto = useCallback(
    (segment: NavigationSegment) => {
      panelNavigateInto(segment);
    },
    [panelNavigateInto],
  );

  // When inside a panel, openPanel navigates within the panel instead of opening a new one
  // This allows deep nesting with panel display type
  const openPanel = useCallback(
    (
      field: ObjectField,
      _fieldPath: string,
      _value: Record<string, unknown>,
      _onChange: (value: Record<string, unknown>) => void,
    ) => {
      // Opening a "panel" from within a panel uses panel navigation instead
      panelNavigateInto({
        name: field.name,
        label: field.label || field.name,
        field: field,
      });
    },
    [panelNavigateInto],
  );

  const value: PanelContextValue = {
    isInPanel: true,
    navigateInto,
    openPanel,
  };

  return (
    <PanelContext.Provider value={value}>{children}</PanelContext.Provider>
  );
}

export { PanelContext };
