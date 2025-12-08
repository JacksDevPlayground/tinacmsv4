import { beforeEach, describe, expect, test } from 'bun:test'
import { type StoreApi, type UseBoundStore, create } from 'zustand'
import { type DraftSlice, createDraftSlice } from './draft'

describe('DraftSlice', () => {
  let store: UseBoundStore<StoreApi<DraftSlice>>

  beforeEach(() => {
    store = create<DraftSlice>(createDraftSlice)
  })

  test('should initialize with default state', () => {
    const state = store.getState()

    expect(state.revisions).toEqual({})
    expect(state.currentRevisionId).toBeNull()
    expect(state.autoSaveEnabled).toBe(true)
    expect(state.maxRevisionsPerDocument).toBe(50)
  })

  test('should save a revision', () => {
    const formId = 'form-1'
    const values = { title: 'Test', content: 'Hello World' }

    store.getState().saveRevision(formId, 'posts', 'post-1', values, 'Initial save')

    const state = store.getState()
    expect(state.revisions[formId]).toBeDefined()
    expect(state.revisions[formId]?.length).toBe(1)
    expect(state.revisions[formId]?.[0]?.values).toEqual(values)
    expect(state.revisions[formId]?.[0]?.message).toBe('Initial save')
    expect(state.currentRevisionId).toBe(state.revisions[formId]?.[0]?.id)
  })

  test('should save multiple revisions for the same form', () => {
    const formId = 'form-1'

    store.getState().saveRevision(formId, 'posts', 'post-1', { title: 'V1' })
    store.getState().saveRevision(formId, 'posts', 'post-1', { title: 'V2' })
    store.getState().saveRevision(formId, 'posts', 'post-1', { title: 'V3' })

    const state = store.getState()
    expect(state.revisions[formId]?.length).toBe(3)
    // Most recent should be first
    expect(state.revisions[formId]?.[0]?.values.title).toBe('V3')
    expect(state.revisions[formId]?.[1]?.values.title).toBe('V2')
    expect(state.revisions[formId]?.[2]?.values.title).toBe('V1')
  })

  test('should limit revisions per document', () => {
    const formId = 'form-1'
    store.getState().setMaxRevisionsPerDocument(3)

    // Save 5 revisions
    for (let i = 1; i <= 5; i++) {
      store.getState().saveRevision(formId, 'posts', 'post-1', { title: `V${i}` })
    }

    const state = store.getState()
    expect(state.revisions[formId]?.length).toBe(3)
    // Should keep the 3 most recent
    expect(state.revisions[formId]?.[0]?.values.title).toBe('V5')
    expect(state.revisions[formId]?.[1]?.values.title).toBe('V4')
    expect(state.revisions[formId]?.[2]?.values.title).toBe('V3')
  })

  test('should load a revision by id', () => {
    const formId = 'form-1'
    const values = { title: 'Test' }

    store.getState().saveRevision(formId, 'posts', 'post-1', values)
    const revisionId = store.getState().revisions[formId]?.[0]?.id

    if (!revisionId) {
      throw new Error('Expected revisionId to be defined')
    }
    const revision = store.getState().loadRevision(revisionId)

    expect(revision).toBeDefined()
    expect(revision?.values).toEqual(values)
    expect(revision?.formId).toBe(formId)
  })

  test('should return null when loading non-existent revision', () => {
    const revision = store.getState().loadRevision('non-existent')
    expect(revision).toBeNull()
  })

  test('should delete a revision', () => {
    const formId = 'form-1'

    store.getState().saveRevision(formId, 'posts', 'post-1', { title: 'V1' })
    store.getState().saveRevision(formId, 'posts', 'post-1', { title: 'V2' })

    const state = store.getState()
    const revisionIdToDelete = state.revisions[formId]?.[0]?.id

    if (!revisionIdToDelete) {
      throw new Error('Expected revisionIdToDelete to be defined')
    }
    store.getState().deleteRevision(revisionIdToDelete)

    const updatedState = store.getState()
    expect(updatedState.revisions[formId]?.length).toBe(1)
    expect(updatedState.revisions[formId]?.[0]?.values.title).toBe('V1')
  })

  test('should clear current revision when deleting it', () => {
    const formId = 'form-1'

    store.getState().saveRevision(formId, 'posts', 'post-1', { title: 'V1' })
    const state = store.getState()
    const revisionId = state.currentRevisionId

    if (!revisionId) {
      throw new Error('Expected revisionId to be defined')
    }
    store.getState().deleteRevision(revisionId)

    expect(store.getState().currentRevisionId).toBeNull()
  })

  test('should clear all revisions for a form', () => {
    store.getState().saveRevision('form-1', 'posts', 'post-1', { title: 'V1' })
    store.getState().saveRevision('form-2', 'posts', 'post-2', { title: 'V2' })

    store.getState().clearRevisions('form-1')

    const state = store.getState()
    expect(state.revisions['form-1']).toBeUndefined()
    expect(state.revisions['form-2']).toBeDefined()
  })

  test('should clear all revisions', () => {
    store.getState().saveRevision('form-1', 'posts', 'post-1', { title: 'V1' })
    store.getState().saveRevision('form-2', 'posts', 'post-2', { title: 'V2' })

    store.getState().clearAllRevisions()

    const state = store.getState()
    expect(state.revisions).toEqual({})
    expect(state.currentRevisionId).toBeNull()
  })

  test('should get revision history for a form', () => {
    const formId = 'form-1'

    store.getState().saveRevision(formId, 'posts', 'post-1', { title: 'V1' })
    store.getState().saveRevision(formId, 'posts', 'post-1', { title: 'V2' })

    const history = store.getState().getRevisionHistory(formId)

    expect(history.length).toBe(2)
    expect(history[0]?.values.title).toBe('V2')
    expect(history[1]?.values.title).toBe('V1')
  })

  test('should return empty array for form with no revisions', () => {
    const history = store.getState().getRevisionHistory('non-existent')
    expect(history).toEqual([])
  })

  test('should toggle auto-save', () => {
    expect(store.getState().autoSaveEnabled).toBe(true)

    store.getState().toggleAutoSave()
    expect(store.getState().autoSaveEnabled).toBe(false)

    store.getState().toggleAutoSave()
    expect(store.getState().autoSaveEnabled).toBe(true)
  })

  test('should set auto-save enabled', () => {
    store.getState().setAutoSaveEnabled(false)
    expect(store.getState().autoSaveEnabled).toBe(false)

    store.getState().setAutoSaveEnabled(true)
    expect(store.getState().autoSaveEnabled).toBe(true)
  })

  test('should set max revisions per document', () => {
    store.getState().setMaxRevisionsPerDocument(10)
    expect(store.getState().maxRevisionsPerDocument).toBe(10)
  })

  test('should mark revision as auto-save', () => {
    const formId = 'form-1'

    store.getState().saveRevision(formId, 'posts', 'post-1', { title: 'Auto' }, undefined, true)

    const state = store.getState()
    expect(state.revisions[formId]?.[0]?.autoSave).toBe(true)
  })

  test('should set current revision', () => {
    const formId = 'form-1'
    store.getState().saveRevision(formId, 'posts', 'post-1', { title: 'V1' })
    const revisionId = store.getState().revisions[formId]?.[0]?.id

    if (!revisionId) {
      throw new Error('Expected revisionId to be defined')
    }
    store.getState().setCurrentRevision(revisionId)
    expect(store.getState().currentRevisionId).toBe(revisionId)

    store.getState().setCurrentRevision(null)
    expect(store.getState().currentRevisionId).toBeNull()
  })
})
