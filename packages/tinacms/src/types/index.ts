// Zustand store types
export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  token: string | null;
}

export interface FormState {
  id: string;
  collectionName: string;
  /** The document path/filename being edited */
  documentPath: string;
  values: Record<string, unknown>;
  initialValues: Record<string, unknown>;
  isDirty: boolean;
  isSubmitting: boolean;
  errors: Record<string, string>;
}

export interface MediaItem {
  id: string;
  filename: string;
  type: string;
  src: string;
  previewSrc?: string;
  directory: string;
  createdAt: Date;
  size: number;
}

export interface UIState {
  sidebarOpen: boolean;
  theme: "light" | "dark" | "system";
  editMode: boolean;
}

export interface DraftState {
  enabled: boolean;
  branches: string[];
  currentBranch: string | null;
}

// PostMessage event types
export type TinaEventType =
  | "tina:ready"
  | "tina:auth:login"
  | "tina:auth:logout"
  | "tina:form:submit"
  | "tina:form:change"
  | "tina:media:open"
  | "tina:media:select"
  | "tina:edit:toggle";

export interface TinaEvent<T = unknown> {
  type: TinaEventType;
  payload: T;
}

// Provider props
export interface TinaProviderProps {
  children: any;
  clientId: string;
  apiUrl?: string;
  branch?: string;
  token?: string;
}
