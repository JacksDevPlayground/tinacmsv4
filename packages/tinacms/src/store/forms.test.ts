import { describe, test, expect } from "bun:test";
import { create } from "zustand";
import { createFormsSlice, type FormsSlice } from "./forms";
import type { FormState } from "../types";

describe("FormsSlice", () => {
  test("should initialize with default state", () => {
    const store = create<FormsSlice>()(createFormsSlice);
    const state = store.getState();

    expect(state.forms).toEqual({});
    expect(state.activeFormId).toBe(null);
  });

  test("should register a form", () => {
    const store = create<FormsSlice>()(createFormsSlice);
    const form: FormState = {
      id: "post-1",
      collectionName: "posts",
      values: { title: "Hello World" },
      initialValues: { title: "Hello World" },
      isDirty: false,
      isSubmitting: false,
      errors: {},
    };

    store.getState().registerForm(form);
    expect(store.getState().forms["post-1"]).toEqual(form);
  });

  test("should register multiple forms", () => {
    const store = create<FormsSlice>()(createFormsSlice);
    const form1: FormState = {
      id: "post-1",
      collectionName: "posts",
      values: { title: "Post 1" },
      initialValues: { title: "Post 1" },
      isDirty: false,
      isSubmitting: false,
      errors: {},
    };
    const form2: FormState = {
      id: "post-2",
      collectionName: "posts",
      values: { title: "Post 2" },
      initialValues: { title: "Post 2" },
      isDirty: false,
      isSubmitting: false,
      errors: {},
    };

    store.getState().registerForm(form1);
    store.getState().registerForm(form2);

    expect(store.getState().forms["post-1"]).toEqual(form1);
    expect(store.getState().forms["post-2"]).toEqual(form2);
  });

  test("should unregister a form", () => {
    const store = create<FormsSlice>()(createFormsSlice);
    const form: FormState = {
      id: "post-1",
      collectionName: "posts",
      values: { title: "Hello World" },
      initialValues: { title: "Hello World" },
      isDirty: false,
      isSubmitting: false,
      errors: {},
    };

    store.getState().registerForm(form);
    expect(store.getState().forms["post-1"]).toEqual(form);

    store.getState().unregisterForm("post-1");
    expect(store.getState().forms["post-1"]).toBeUndefined();
  });

  test("should clear active form when unregistering it", () => {
    const store = create<FormsSlice>()(createFormsSlice);
    const form: FormState = {
      id: "post-1",
      collectionName: "posts",
      values: { title: "Hello World" },
      initialValues: { title: "Hello World" },
      isDirty: false,
      isSubmitting: false,
      errors: {},
    };

    store.getState().registerForm(form);
    store.getState().setActiveForm("post-1");
    expect(store.getState().activeFormId).toBe("post-1");

    store.getState().unregisterForm("post-1");
    expect(store.getState().activeFormId).toBe(null);
  });

  test("should update form values", () => {
    const store = create<FormsSlice>()(createFormsSlice);
    const form: FormState = {
      id: "post-1",
      collectionName: "posts",
      values: { title: "Hello World", body: "Initial body" },
      initialValues: { title: "Hello World", body: "Initial body" },
      isDirty: false,
      isSubmitting: false,
      errors: {},
    };

    store.getState().registerForm(form);
    store.getState().updateFormValues("post-1", {
      title: "Updated Title",
      body: "Updated body",
    });

    const updatedForm = store.getState().forms["post-1"];
    expect(updatedForm.values).toEqual({
      title: "Updated Title",
      body: "Updated body",
    });
    expect(updatedForm.isDirty).toBe(true);
  });

  test("should update a single form field", () => {
    const store = create<FormsSlice>()(createFormsSlice);
    const form: FormState = {
      id: "post-1",
      collectionName: "posts",
      values: { title: "Hello World", body: "Initial body" },
      initialValues: { title: "Hello World", body: "Initial body" },
      isDirty: false,
      isSubmitting: false,
      errors: {},
    };

    store.getState().registerForm(form);
    store.getState().updateFormField("post-1", "title", "New Title");

    const updatedForm = store.getState().forms["post-1"];
    expect(updatedForm.values.title).toBe("New Title");
    expect(updatedForm.values.body).toBe("Initial body");
    expect(updatedForm.isDirty).toBe(true);
  });

  test("should set form errors", () => {
    const store = create<FormsSlice>()(createFormsSlice);
    const form: FormState = {
      id: "post-1",
      collectionName: "posts",
      values: { title: "", body: "" },
      initialValues: { title: "", body: "" },
      isDirty: false,
      isSubmitting: false,
      errors: {},
    };

    store.getState().registerForm(form);
    store.getState().setFormErrors("post-1", {
      title: "Title is required",
      body: "Body is required",
    });

    const updatedForm = store.getState().forms["post-1"];
    expect(updatedForm.errors).toEqual({
      title: "Title is required",
      body: "Body is required",
    });
  });

  test("should set form submitting state", () => {
    const store = create<FormsSlice>()(createFormsSlice);
    const form: FormState = {
      id: "post-1",
      collectionName: "posts",
      values: { title: "Hello World" },
      initialValues: { title: "Hello World" },
      isDirty: false,
      isSubmitting: false,
      errors: {},
    };

    store.getState().registerForm(form);
    store.getState().setFormSubmitting("post-1", true);

    expect(store.getState().forms["post-1"].isSubmitting).toBe(true);

    store.getState().setFormSubmitting("post-1", false);
    expect(store.getState().forms["post-1"].isSubmitting).toBe(false);
  });

  test("should reset form to initial values", () => {
    const store = create<FormsSlice>()(createFormsSlice);
    const form: FormState = {
      id: "post-1",
      collectionName: "posts",
      values: { title: "Hello World", body: "Initial body" },
      initialValues: { title: "Hello World", body: "Initial body" },
      isDirty: false,
      isSubmitting: false,
      errors: {},
    };

    store.getState().registerForm(form);
    store.getState().updateFormValues("post-1", {
      title: "Modified Title",
      body: "Modified body",
    });
    store.getState().setFormErrors("post-1", { title: "Some error" });

    const dirtyForm = store.getState().forms["post-1"];
    expect(dirtyForm.values.title).toBe("Modified Title");
    expect(dirtyForm.isDirty).toBe(true);
    expect(dirtyForm.errors).toEqual({ title: "Some error" });

    store.getState().resetForm("post-1");

    const resetForm = store.getState().forms["post-1"];
    expect(resetForm.values).toEqual({
      title: "Hello World",
      body: "Initial body",
    });
    expect(resetForm.isDirty).toBe(false);
    expect(resetForm.errors).toEqual({});
  });

  test("should set active form", () => {
    const store = create<FormsSlice>()(createFormsSlice);

    store.getState().setActiveForm("post-1");
    expect(store.getState().activeFormId).toBe("post-1");

    store.getState().setActiveForm("post-2");
    expect(store.getState().activeFormId).toBe("post-2");

    store.getState().setActiveForm(null);
    expect(store.getState().activeFormId).toBe(null);
  });

  test("should not update non-existent form", () => {
    const store = create<FormsSlice>()(createFormsSlice);

    store.getState().updateFormValues("non-existent", { title: "Test" });
    expect(store.getState().forms["non-existent"]).toBeUndefined();
  });

  test("should not update field on non-existent form", () => {
    const store = create<FormsSlice>()(createFormsSlice);

    store.getState().updateFormField("non-existent", "title", "Test");
    expect(store.getState().forms["non-existent"]).toBeUndefined();
  });

  test("should not set errors on non-existent form", () => {
    const store = create<FormsSlice>()(createFormsSlice);

    store.getState().setFormErrors("non-existent", { title: "Error" });
    expect(store.getState().forms["non-existent"]).toBeUndefined();
  });

  test("should not set submitting on non-existent form", () => {
    const store = create<FormsSlice>()(createFormsSlice);

    store.getState().setFormSubmitting("non-existent", true);
    expect(store.getState().forms["non-existent"]).toBeUndefined();
  });

  test("should not reset non-existent form", () => {
    const store = create<FormsSlice>()(createFormsSlice);

    store.getState().resetForm("non-existent");
    expect(store.getState().forms["non-existent"]).toBeUndefined();
  });
});
