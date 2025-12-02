import { StateCreator } from "zustand";
import type { FormState } from "../types";

export interface FormsSlice {
  forms: Record<string, FormState>;
  activeFormId: string | null;
  /** Version counter that increments on save to force iframe sync */
  formSyncVersion: number;

  // Actions
  registerForm: (form: FormState) => void;
  unregisterForm: (formId: string) => void;
  updateFormValues: (formId: string, values: Record<string, unknown>) => void;
  /** Sync form values to store without marking as dirty (for post-save sync to iframe) */
  syncFormValues: (formId: string, values: Record<string, unknown>) => void;
  updateFormField: (formId: string, fieldName: string, value: unknown) => void;
  setFormErrors: (formId: string, errors: Record<string, string>) => void;
  setFormSubmitting: (formId: string, isSubmitting: boolean) => void;
  resetForm: (formId: string) => void;
  setActiveForm: (formId: string | null) => void;
}

export const createFormsSlice: StateCreator<FormsSlice> = (set, get) => ({
  forms: {},
  activeFormId: null,
  formSyncVersion: 0,

  registerForm: (form: FormState) =>
    set((state) => ({
      forms: { ...state.forms, [form.id]: form },
    })),

  unregisterForm: (formId: string) =>
    set((state) => {
      const { [formId]: removed, ...remainingForms } = state.forms;
      return {
        forms: remainingForms,
        activeFormId: state.activeFormId === formId ? null : state.activeFormId,
      };
    }),

  updateFormValues: (formId: string, values: Record<string, unknown>) =>
    set((state) => {
      if (!state.forms[formId]) return state;
      return {
        forms: {
          ...state.forms,
          [formId]: {
            ...state.forms[formId],
            values,
            isDirty: true,
          },
        },
      };
    }),

  syncFormValues: (formId: string, values: Record<string, unknown>) =>
    set((state) => {
      if (!state.forms[formId]) return state;
      // Create a new object reference to ensure React detects the change
      const newValues = { ...values };
      return {
        forms: {
          ...state.forms,
          [formId]: {
            ...state.forms[formId],
            values: newValues,
            initialValues: newValues, // Update initial values to match saved state
            isDirty: false, // Keep form clean after save sync
          },
        },
        // Increment version to force iframe sync
        formSyncVersion: state.formSyncVersion + 1,
      };
    }),

  updateFormField: (formId: string, fieldName: string, value: unknown) =>
    set((state) => {
      if (!state.forms[formId]) return state;
      return {
        forms: {
          ...state.forms,
          [formId]: {
            ...state.forms[formId],
            values: {
              ...state.forms[formId].values,
              [fieldName]: value,
            },
            isDirty: true,
          },
        },
      };
    }),

  setFormErrors: (formId: string, errors: Record<string, string>) =>
    set((state) => {
      if (!state.forms[formId]) return state;
      return {
        forms: {
          ...state.forms,
          [formId]: {
            ...state.forms[formId],
            errors,
          },
        },
      };
    }),

  setFormSubmitting: (formId: string, isSubmitting: boolean) =>
    set((state) => {
      if (!state.forms[formId]) return state;
      return {
        forms: {
          ...state.forms,
          [formId]: {
            ...state.forms[formId],
            isSubmitting,
          },
        },
      };
    }),

  resetForm: (formId: string) =>
    set((state) => {
      if (!state.forms[formId]) return state;
      return {
        forms: {
          ...state.forms,
          [formId]: {
            ...state.forms[formId],
            values: state.forms[formId].initialValues,
            isDirty: false,
            errors: {},
          },
        },
      };
    }),

  setActiveForm: (formId: string | null) => set({ activeFormId: formId }),
});
