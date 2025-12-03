import { useTinaStore } from "../store";

// Note: useTinaVisual has been replaced by useTina from the React adapter
// The new useTina hook is exported from ../adapters/react

// Panel context for nested field navigation
export { usePanelNavigation, PanelContextProvider } from "./usePanelContext";

// Iframe connection hook for admin panel visual editing
export { useIframeConnection } from "./useIframeConnection";
export type {
  IframeConnectionOptions,
  IframeConnectionResult,
} from "./useIframeConnection";

// Search hook for document search
export { useSearch } from "./useSearch";
export type {
  SearchResult,
  SearchQueryResult,
  UseSearchOptions,
  UseSearchResult,
} from "./useSearch";

// Main hook to access the entire Tina store (for internal/advanced use)
export const useTinaStore_ = () => useTinaStore();

// Auth hooks
export const useAuth = () => {
  const user = useTinaStore((state) => state.user);
  const isAuthenticated = useTinaStore((state) => state.isAuthenticated);
  const login = useTinaStore((state) => state.login);
  const logout = useTinaStore((state) => state.logout);

  return { user, isAuthenticated, login, logout };
};

// Form hooks
export const useForm = (formId: string) => {
  const form = useTinaStore((state) => state.forms[formId]);
  const updateFormValues = useTinaStore((state) => state.updateFormValues);
  const updateFormField = useTinaStore((state) => state.updateFormField);
  const resetForm = useTinaStore((state) => state.resetForm);
  const setFormSubmitting = useTinaStore((state) => state.setFormSubmitting);
  const setFormErrors = useTinaStore((state) => state.setFormErrors);

  return {
    form,
    updateFormValues: (values: Record<string, unknown>) =>
      updateFormValues(formId, values),
    updateFormField: (fieldName: string, value: unknown) =>
      updateFormField(formId, fieldName, value),
    resetForm: () => resetForm(formId),
    setFormSubmitting: (isSubmitting: boolean) =>
      setFormSubmitting(formId, isSubmitting),
    setFormErrors: (errors: Record<string, string>) =>
      setFormErrors(formId, errors),
  };
};

export const useActiveForm = () => {
  const activeFormId = useTinaStore((state) => state.activeFormId);
  const activeForm = useTinaStore((state) =>
    activeFormId ? state.forms[activeFormId] : null,
  );

  return { activeFormId, activeForm };
};

// Edit mode hooks
export const useEditState = () => {
  const editMode = useTinaStore((state) => state.editMode);
  const toggleEditMode = useTinaStore((state) => state.toggleEditMode);
  const setEditMode = useTinaStore((state) => state.setEditMode);

  return { editMode, toggleEditMode, setEditMode };
};

// Media hooks
export const useMedia = () => {
  const items = useTinaStore((state) => state.items);
  const selectedItems = useTinaStore((state) => state.selectedItems);
  const currentDirectory = useTinaStore((state) => state.currentDirectory);
  const isLoading = useTinaStore((state) => state.isLoading);
  const setMediaItems = useTinaStore((state) => state.setMediaItems);
  const addMediaItem = useTinaStore((state) => state.addMediaItem);
  const removeMediaItem = useTinaStore((state) => state.removeMediaItem);
  const selectMediaItem = useTinaStore((state) => state.selectMediaItem);
  const deselectMediaItem = useTinaStore((state) => state.deselectMediaItem);
  const clearSelection = useTinaStore((state) => state.clearSelection);
  const setCurrentDirectory = useTinaStore(
    (state) => state.setCurrentDirectory,
  );

  return {
    items,
    selectedItems,
    currentDirectory,
    isLoading,
    setMediaItems,
    addMediaItem,
    removeMediaItem,
    selectMediaItem,
    deselectMediaItem,
    clearSelection,
    setCurrentDirectory,
  };
};

// UI hooks
export const useUI = () => {
  const sidebarOpen = useTinaStore((state) => state.sidebarOpen);
  const theme = useTinaStore((state) => state.theme);
  const toggleSidebar = useTinaStore((state) => state.toggleSidebar);
  const setSidebarOpen = useTinaStore((state) => state.setSidebarOpen);
  const setTheme = useTinaStore((state) => state.setTheme);

  return {
    sidebarOpen,
    theme,
    toggleSidebar,
    setSidebarOpen,
    setTheme,
  };
};

// Draft hooks
export const useDraft = () => {
  const enabled = useTinaStore((state) => state.enabled);
  const branches = useTinaStore((state) => state.branches);
  const currentBranch = useTinaStore((state) => state.currentBranch);
  const enableBranching = useTinaStore((state) => state.enableBranching);
  const disableBranching = useTinaStore((state) => state.disableBranching);
  const setCurrentBranch = useTinaStore((state) => state.setCurrentBranch);
  const createBranch = useTinaStore((state) => state.createBranch);
  const deleteBranch = useTinaStore((state) => state.deleteBranch);

  return {
    enabled,
    branches,
    currentBranch,
    enableBranching,
    disableBranching,
    setCurrentBranch,
    createBranch,
    deleteBranch,
  };
};

// Plugin hooks
export const useFieldPlugins = () => {
  const fieldPlugins = useTinaStore((state) => state.fieldPlugins);
  const registerFieldPlugin = useTinaStore(
    (state) => state.registerFieldPlugin,
  );
  const unregisterFieldPlugin = useTinaStore(
    (state) => state.unregisterFieldPlugin,
  );
  const getFieldPlugin = useTinaStore((state) => state.getFieldPlugin);

  return {
    fieldPlugins,
    registerFieldPlugin,
    unregisterFieldPlugin,
    getFieldPlugin,
  };
};

// Media plugin hook
export const useMediaPlugin = () => {
  const mediaPlugin = useTinaStore((state) => state.mediaPlugin);
  const registerMediaPlugin = useTinaStore(
    (state) => state.registerMediaPlugin,
  );

  return {
    mediaPlugin,
    registerMediaPlugin,
  };
};
