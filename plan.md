# TinaCMS v2 - Code Review & Refactoring Plan

## Executive Summary
**Total Lines of Code:** ~37,000 lines
**Overall Project Rating:** 3.5/5
**Architecture:** Monorepo with 7 packages + 2 applications

---

## 1. packages/core - Type System & Configuration
**Rating: 4.5/5**
**Lines: ~1,500**

### Strengths
- Excellent use of Zod for runtime validation with TypeScript inference
- Clean separation of concerns (types, config, fields, plugins, adapters)
- Well-documented type definitions with JSDoc examples
- Framework-agnostic design with adapter pattern
- Comprehensive field type system with proper recursive types
- Strong validation in `defineConfig()` and `defineCollection()`

### Issues & Recommendations

**Critical:**
- `types/adapter.ts` (697 lines) - MUST be split into multiple files:
  ```
  types/adapter/
    ├── base.ts (message types, protocol)
    ├── framework.ts (framework adapter types)
    ├── router.ts (router adapter types)
    └── data-fetching.ts (data fetching types)
  ```

**Moderate:**
- Field builder `t` object (packages/core/src/fields/builder.ts:179) lacks support for validation rules - should integrate with validators
- `ObjectField` and `ArrayField` use `z.lazy()` which can impact performance - consider memoization
- Missing JSDoc examples for complex types like `ObjectDisplayType`

**Minor:**
- No explicit version compatibility checks between adapters and core
- `ADAPTER_VERSION` constant is static - consider semver ranges

### Refactoring Priorities
1. Split adapter types file (HIGH)
2. Add field-level validator integration (MEDIUM)
3. Add adapter compatibility matrix (LOW)

---

## 2. packages/cli - Development Server & Codegen
**Rating: 2/5** ⚠️ **CRITICAL REFACTORING NEEDED**
**Lines: ~2,300**

### Major Issues

**CRITICAL - dev.ts (2,135 lines):**
This is the single most problematic file in the codebase. It violates every principle of maintainable code.

**Must be split into:**
```
commands/dev/
  ├── index.ts (main command, 100 lines)
  ├── config.ts (config loading, 50 lines)
  ├── schema/
  │   ├── builder.ts (GraphQL schema building, 300 lines)
  │   ├── resolvers.ts (GraphQL resolvers, 400 lines)
  │   └── types.ts (type conversions, 150 lines)
  ├── filesystem/
  │   ├── documents.ts (document CRUD, 300 lines)
  │   ├── collections.ts (collection operations, 200 lines)
  │   └── normalization.ts (data normalization, 150 lines)
  ├── media/
  │   ├── manager.ts (media operations, 300 lines)
  │   ├── upload.ts (upload handler, 100 lines)
  │   └── protection.ts (folder protection, 50 lines)
  ├── search/
  │   ├── indexer.ts (search indexing, 200 lines)
  │   └── query.ts (search queries, 100 lines)
  ├── admin/
  │   ├── generator.ts (admin file generation, 200 lines)
  │   ├── dev-server.ts (Vite dev server, 100 lines)
  │   └── html-templates.ts (HTML generation, 150 lines)
  └── server.ts (HTTP server setup, 200 lines)
```

### Specific Problems

**Security Vulnerabilities:**
- Line 990-997: Path traversal protection is basic - should use `path.resolve()` validation
- Line 1127-1156: File deletion has protection but no audit logging
- Line 1847-1909: Media API lacks rate limiting and file size validation
- No CSRF protection on mutations
- No authentication layer (commented as "coming soon")

**Performance Issues:**
- Lines 606-641: `listDocuments()` uses `Promise.all()` without batching - will fail on large collections
- Lines 1205-1244: Full reindex on every server start - should be incremental
- Lines 1292-1325: File watching missing - search index won't update on file changes
- No caching strategy for GraphQL queries
- Recursive directory traversal (lines 659-698) blocks event loop

**Bug Risks:**
- Lines 506-547: `normalizeFieldValue()` converts objects to JSON strings but doesn't handle circular references
- Lines 583-598: Uses `matter()` without error handling for malformed frontmatter
- Lines 1088-1121: File upload has race condition - no atomic operations
- Lines 1398-1417: Config injection via string replacement is fragile - should use template engine

**Code Smells:**
- Mixed concerns: GraphQL schema, file system ops, media management, search, admin UI, and HTTP server in ONE file
- Global mutable state: `searchPlugin` variable (line 1192)
- Duplicate code: Multiple similar list functions (lines 607, 647, 727)
- Magic numbers: Port 4001, 5173 hardcoded multiple times
- Functions over 100 lines: Several functions exceed 200 lines

### Refactoring Strategy

**Phase 1 (Critical):**
1. Extract media operations → `packages/cli/src/media/`
2. Extract search operations → `packages/cli/src/search/`
3. Extract GraphQL schema/resolvers → `packages/cli/src/graphql/`

**Phase 2 (High):**
4. Extract filesystem operations → `packages/cli/src/filesystem/`
5. Extract admin generation → `packages/cli/src/admin/`
6. Create proper HTTP server abstraction

**Phase 3 (Medium):**
7. Add proper error handling and logging
8. Implement caching layer
9. Add file watching for auto-reindex
10. Add rate limiting and security middleware

---

## 3. packages/tinacms - State Management
**Rating: 4/5**
**Lines: ~1,000**

### Strengths
- Clean Zustand store architecture with slices
- Good separation of concerns (auth, forms, media, UI, drafts, branches)
- Proper middleware usage (persist, devtools)
- Type-safe store interfaces
- Selective state persistence

### Issues & Recommendations

**Moderate:**
- `store/navigation.ts` (10,119 bytes) - Complex state management that should be split:
  ```
  store/navigation/
    ├── types.ts (navigation types)
    ├── state.ts (state slice)
    ├── actions.ts (navigation actions)
    └── selectors.ts (navigation selectors)
  ```

**Minor:**
- No state migration strategy for localStorage persistence
- Missing optimistic updates for form operations
- `formSyncVersion` counter could overflow (use UUID instead)
- No cleanup for old revisions in draft slice

### Recommendations
1. Add state migration utilities (HIGH)
2. Implement optimistic UI updates (MEDIUM)
3. Add revision cleanup strategy (MEDIUM)
4. Consider using Zustand's `immer` middleware for nested updates (LOW)

---

## 4. packages/app - React Application
**Rating: 3/5**
**Lines: ~800**

### Issues
- Minimal implementation, mostly placeholder
- Missing actual form rendering components
- No integration with tinacms store yet
- Vite config could be optimized
- Missing error boundaries

### Recommendations
1. Implement core form components (HIGH)
2. Add error boundaries (HIGH)
3. Connect to Zustand store (HIGH)
4. Optimize build configuration (MEDIUM)

---

## 5. packages/ui - Component Library
**Rating: 4/5**
**Lines: ~5,000**

### Strengths
- shadcn/ui components provide solid foundation
- Consistent styling with Tailwind
- Good accessibility patterns
- Proper component composition

### Issues
- 50+ UI components in one directory - should be categorized:
  ```
  components/
    ├── forms/ (input, select, checkbox, etc.)
    ├── layout/ (card, tabs, separator, etc.)
    ├── feedback/ (alert, toast, progress, etc.)
    ├── navigation/ (breadcrumb, menu, sidebar, etc.)
    └── overlays/ (dialog, popover, tooltip, etc.)
  ```
- Duplicate hooks (`use-mobile.tsx` and `hooks/use-mobile.ts`)
- Missing component documentation
- No Storybook or visual testing

### Recommendations
1. Organize components by category (HIGH)
2. Remove duplicate hooks (HIGH)
3. Add component documentation (MEDIUM)
4. Set up Storybook (LOW)

---

## 6. tina-cms-admin-redesign - Main Admin Application
**Status: REMOVED** 🗑️

### Decision: Fresh Start

The existing admin redesign has been removed in favor of building a new admin interface from scratch using modern patterns:

**Reasons for Removal:**
1. **Monolithic Component** - 242-line component with 13+ useState hooks
2. **No State Management** - Should use Zustand from the start
3. **No Routing** - Needs proper routing architecture (TanStack Router)
4. **Hardcoded Mock Data** - Not connected to real data layer
5. **Missing Patterns** - Better to start fresh with proper architecture

**New Admin Interface Plan:**
- Build in `packages/app` using established patterns
- Use Zustand for state management from day 1
- Implement TanStack Router for routing
- React Query for data fetching
- Proper component composition and separation of concerns
- Follow the modular structure outlined in Section 8 (Plugin System)

---

## 7. apps/playground-next - Example Application
**Rating: 3.5/5**
**Lines: ~200**

### Strengths
- Clean Next.js 15 setup
- Proper TinaCMS config example
- Generated client types working

### Issues
- Minimal example content
- Missing visual editing demo
- No advanced field type examples
- Admin route could be better documented

### Recommendations
1. Add comprehensive field examples (MEDIUM)
2. Implement visual editing demo (MEDIUM)
3. Add more documentation (LOW)

---

## Critical Refactoring Priorities

### Immediate (Do First)
1. **Split `packages/cli/src/commands/dev.ts`** - This is a maintenance nightmare
2. ~~**Refactor `tina-cms-admin-redesign` to use Zustand**~~ ✅ **REMOVED** - Building fresh in `packages/app`
3. **Split `packages/core/src/types/adapter.ts`** - Too large and complex

### High Priority (Do Soon)
4. **Add error handling throughout** - Many operations lack try/catch
5. **Implement proper security** - Auth, CSRF, rate limiting, file validation
6. **Add file watching to dev server** - Search index doesn't auto-update
7. **Organize UI components** - 50+ components in flat structure
8. **Build new admin interface** - In `packages/app` with modern architecture

### Medium Priority
8. **Add comprehensive tests** - Coverage is minimal
9. **Implement caching layer** - Performance optimization
10. **Add state migration for persistence** - Breaking changes will lose user data
11. **Document component APIs** - Developer experience improvement

### Low Priority
12. **Set up Storybook** - Better component development
13. **Add visual regression testing** - UI stability
14. **Optimize bundle size** - Performance improvement

---

## Performance Concerns

1. **No pagination** - `listDocuments()` loads all files
2. **No caching** - Every GraphQL query hits filesystem
3. **Blocking I/O** - Recursive directory traversals block event loop
4. **No incremental indexing** - Full reindex on every change
5. **No memoization** - Zod schemas rebuilt on every validation

---

## Security Concerns

1. **No authentication** - Anyone can mutate data
2. **No CSRF protection** - Vulnerable to cross-site attacks
3. **Basic path traversal protection** - Could be bypassed
4. **No file size limits** - DoS risk via large uploads
5. **No rate limiting** - API abuse possible
6. **No audit logging** - Can't track who changed what

---

## Best Practices Violations

1. **God Objects** - dev.ts is doing everything
2. **Mixed Concerns** - Business logic, I/O, and presentation mixed
3. **Global State** - `searchPlugin` is global mutable
4. **Magic Numbers** - Ports, timeouts hardcoded
5. **Long Functions** - Several functions over 200 lines
6. **Duplicate Code** - Similar patterns repeated
7. **Poor Error Messages** - Generic "Failed to..." messages

---

## Positive Aspects

1. **Type Safety** - Excellent use of TypeScript and Zod
2. **Separation of Packages** - Good monorepo structure
3. **Modern Stack** - Bun, Vite, React 19, Zustand
4. **Documentation** - Good JSDoc examples in core package
5. **Field Builder API** - Intuitive and type-safe
6. **Adapter Pattern** - Framework-agnostic design is solid

---

## Summary Recommendations

### File Splitting Strategy
- **dev.ts**: Split into 15+ smaller, focused files (~150 lines each)
- **adapter.ts**: Split into 4 logical modules
- **navigation.ts**: Split into types, state, and actions
- **UI components**: Organize into 5 category folders

### Code Quality Improvements
- Add comprehensive error handling
- Implement proper logging with levels
- Add input validation on all API endpoints
- Write unit and integration tests
- Add JSDoc to all public APIs

### Architecture Improvements
- Implement caching layer
- Add file watching for hot reload
- Implement proper routing in admin app
- Add authentication and authorization
- Implement rate limiting and security middleware

### Developer Experience
- Set up Storybook for component development
- Add comprehensive examples to playground
- Write migration guides
- Add debugging utilities
- Improve error messages

---

## 8. Plugin System Architecture
**Rating: 2.5/5** ⚠️ **NEEDS MAJOR REFACTORING**

### Issues

**Critical - Monolithic Field Plugins:**
- `packages/tinacms/src/plugins/fields/ArrayFieldPlugin.tsx` (1,427 lines)
- `packages/tinacms/src/plugins/fields/MediaPickerModal.tsx` (1,254 lines)
- `packages/tinacms/src/plugins/fields/ReferenceFieldPlugin.tsx` (703 lines)

These massive files violate single responsibility and are difficult to maintain, test, and understand.

### Proposed Structure for Field Plugins

Each field plugin should be split into focused modules:

```
packages/tinacms/src/plugins/fields/array/
  ├── index.ts (main export)
  ├── ArrayFieldPlugin.tsx (registration, ~50 lines)
  ├── ArrayField.tsx (main component logic, ~200 lines)
  ├── ArrayField.component.tsx (presentational component, ~150 lines)
  ├── ArrayField.types.ts (type definitions)
  ├── ArrayField.hooks.ts (custom hooks)
  ├── ArrayField.utils.ts (helper functions)
  ├── ArrayField.styles.ts (styled components if needed)
  └── components/
      ├── ArrayItem.tsx
      ├── ArrayItemControls.tsx
      └── ArrayDragHandle.tsx
```

### Benefits of This Structure
1. **Single Responsibility** - Each file has one clear purpose
2. **Testability** - Easier to unit test individual functions/components
3. **Maintainability** - Developers can find code faster
4. **Reusability** - Shared logic can be extracted to utils
5. **Performance** - Smaller files enable better code splitting

### Apply Pattern to All Plugin Types
- Field plugins (array, object, reference, media, date, etc.)
- Toolbar plugins
- Form plugins
- Screen plugins

### Refactoring Priority
1. **ArrayFieldPlugin** (1,427 lines) - Highest complexity
2. **MediaPickerModal** (1,254 lines) - Media handling critical
3. **ReferenceFieldPlugin** (703 lines) - Relationship management
4. All other field plugins following the same pattern

---

## 9. Styling Strategy Evaluation
**Status: NEEDS DECISION** 🤔

### Current Approach - Mixed Strategy
The codebase currently uses multiple styling approaches:
1. **Tailwind CSS** - In `packages/ui` (shadcn/ui components)
2. **Inline Styles** - In some plugin components
3. **CSS Modules** - Potential in some areas

### Questions to Address
1. **Consistency** - Should we standardize on one approach?
2. **Performance** - Are inline styles optimal for dynamic theming?
3. **Developer Experience** - Which approach is more intuitive?
4. **Customization** - How do users override styles?

### Option A: Pure Tailwind CSS
**Pros:**
- Consistent with `packages/ui`
- Better developer experience with IntelliSense
- Smaller bundle size (PurgeCSS)
- Industry standard, well-documented

**Cons:**
- Less flexible for runtime theming
- Requires rebuilding for style changes
- May need custom config for brand colors

### Option B: CSS-in-JS (Styled Components / Emotion)
**Pros:**
- Dynamic theming without rebuilds
- Component-scoped styles
- Better for complex dynamic styles
- Type-safe style props

**Cons:**
- Larger runtime bundle
- Performance overhead
- Additional dependency weight
- Possible SSR complications

### Option C: Hybrid Approach (Current)
**Pros:**
- Flexibility to choose best tool per use case
- Tailwind for static layouts
- Inline/CSS-in-JS for dynamic plugin UIs

**Cons:**
- Inconsistent codebase
- Higher learning curve for contributors
- Larger bundle with multiple styling systems

### Recommendation: **Option A (Pure Tailwind CSS)**
**Rationale:**
1. Already using Tailwind in `packages/ui` (50+ components)
2. Tailwind v3+ has CSS variables for theming
3. Better DX with autocomplete and IntelliSense
4. Smaller production bundles
5. Easier for community contributors

**Migration Path:**
1. Audit all inline styles in plugin components
2. Create Tailwind theme tokens for TinaCMS brand colors
3. Convert inline styles to Tailwind classes
4. Document theming/customization approach
5. Add ESLint rule to prevent new inline styles

---

## 10. Framework Adapters Quality Review
**Rating: 3/5** ⚠️ **NEEDS IMPROVEMENT**

### Current State
- `packages/tinacms/src/adapters/react/index.ts` (1,132 lines)

### Issues

**Critical:**
- **Monolithic file** - Should be split into logical modules
- **Missing framework support** - No Vue, Svelte, or Solid adapters
- **Poor documentation** - Hard to implement custom adapters
- **Type complexity** - Adapter types are confusing

### Proposed Structure

```
packages/tinacms/src/adapters/react/
  ├── index.ts (main export, ~50 lines)
  ├── ReactAdapter.tsx (adapter registration, ~100 lines)
  ├── hooks/
  │   ├── useTinaCMS.ts
  │   ├── useTinaForm.ts
  │   ├── useTinaField.ts
  │   └── useTinaCollection.ts
  ├── components/
  │   ├── TinaCMSProvider.tsx
  │   ├── TinaForm.tsx
  │   └── TinaField.tsx
  ├── context/
  │   ├── TinaCMSContext.tsx
  │   └── TinaFormContext.tsx
  ├── utils/
  │   ├── field-helpers.ts
  │   ├── form-helpers.ts
  │   └── validation.ts
  └── types.ts (React-specific types)
```

### Framework Adapter Improvements Needed

**1. Better Abstraction**
- Define clear adapter interface contract
- Separate framework-specific code from core logic
- Make it easier to implement new framework adapters

**2. Documentation**
- Create comprehensive adapter implementation guide
- Add examples for creating custom adapters
- Document adapter lifecycle and methods

**3. Testing**
- Add unit tests for adapter utilities
- Add integration tests with real React components
- Add example apps for each framework adapter

**4. Vue/Svelte/Solid Support**
- Implement Vue 3 adapter using Composition API
- Implement Svelte adapter with stores
- Implement Solid adapter with signals
- Share core logic across all adapters

### React Adapter Specific Issues

**Performance:**
- Unnecessary re-renders when form state changes
- Missing memoization in hooks
- No virtualization for large lists

**Type Safety:**
- Generic types are too complex
- Difficult to infer field types from schema
- Missing TypeScript examples

**Developer Experience:**
- Hooks API could be more intuitive
- Error messages are generic
- Missing dev mode warnings

### Recommendations
1. **Split React adapter into modules** (CRITICAL)
2. **Add comprehensive adapter documentation** (HIGH)
3. **Implement Vue/Svelte adapters** (MEDIUM)
4. **Add performance optimizations** (MEDIUM)
5. **Improve type inference** (LOW)

---

## 11. Documentation Gaps
**Status: INCOMPLETE**

### Missing Documentation
1. **Plugin System**
   - How to create custom field plugins
   - Plugin lifecycle and registration
   - Plugin API reference
   - Examples for common use cases

2. **useFieldPlugin System**
   - Hook API documentation
   - Field plugin development guide
   - Type system explanation
   - Advanced customization examples

3. **Framework Adapters**
   - Adapter implementation guide
   - Framework-specific best practices
   - Custom adapter tutorial
   - Adapter API reference

4. **Styling & Theming**
   - Theme customization guide
   - Component styling patterns
   - CSS variable reference
   - Dark mode implementation

5. **Architecture & Design**
   - System architecture overview
   - Data flow diagrams
   - State management patterns
   - Performance optimization guide

### Documentation Priorities
1. **Plugin Development Guide** (CRITICAL) - Unblock community contributions
2. **Adapter Implementation Guide** (HIGH) - Enable multi-framework support
3. **Theming Documentation** (HIGH) - User customization needs
4. **API Reference** (MEDIUM) - Developer productivity
5. **Architecture Guide** (LOW) - Onboarding contributors

---

## 12. Code Quality & Tooling
**Status: IMPROVED** ✅

### Current Setup

**Linting & Formatting:**
- ✅ **Biome** - Single tool for linting and formatting (migrated from ESLint + Prettier)
- Configuration: `biome.json` at monorepo root
- Scripts available:
  - `npm run lint` - Check for issues
  - `npm run lint:fix` - Fix auto-fixable issues
  - `npm run format` - Format all files

**Benefits of Biome:**
1. **Performance** - 10-100x faster than ESLint + Prettier
2. **Single Tool** - No need to coordinate ESLint + Prettier configs
3. **Better DX** - Clearer error messages, faster feedback
4. **Type-Aware** - Better understanding of TypeScript code
5. **Zero Config** - Works out of the box with sensible defaults

### Biome Configuration Highlights

```json
{
  "formatter": {
    "indentWidth": 2,
    "lineWidth": 100,
    "indentStyle": "space"
  },
  "linter": {
    "rules": {
      "recommended": true,
      "suspicious": {
        "noExplicitAny": "warn",
        "noDoubleEquals": "error"
      },
      "correctness": {
        "noUnusedVariables": "warn"
      }
    }
  }
}
```

### Recommendations
1. **Pre-commit hooks** - Add Biome to git pre-commit hook (HIGH)
2. **CI Integration** - Run Biome in CI pipeline (HIGH)
3. **Editor Integration** - Document Biome VSCode/IDE setup (MEDIUM)
4. **Custom Rules** - Add project-specific rules as needed (LOW)

---

## Action Items

### Week 1: Critical Refactoring
- [ ] Split `packages/cli/src/commands/dev.ts` into modular structure
- [ ] Extract media operations into `packages/cli/src/media/`
- [ ] Extract search operations into `packages/cli/src/search/`
- [ ] Extract GraphQL schema into `packages/cli/src/schema/`

### Week 2: Security & Stability
- [ ] Add authentication layer
- [ ] Implement CSRF protection
- [ ] Add rate limiting middleware
- [ ] Add file size validation for uploads
- [ ] Implement comprehensive error handling

### Week 3: Admin UI
- [x] Remove old `tina-cms-admin-redesign` - Fresh start approach
- [ ] Design new admin architecture in `packages/app`
- [ ] Set up TanStack Router for admin navigation
- [ ] Implement Zustand store for admin state
- [ ] Build core admin layout components
- [ ] Implement React Query for data fetching

### Week 4: Testing & Documentation
- [ ] Add unit tests for core packages
- [ ] Add integration tests for CLI
- [ ] Set up Storybook for UI components
- [ ] Write comprehensive API documentation

### Week 5: Plugin System Refactoring
- [ ] Split ArrayFieldPlugin (1,427 lines) into modular structure
- [ ] Split MediaPickerModal (1,254 lines) into modules
- [ ] Split ReferenceFieldPlugin (703 lines) into modules
- [ ] Apply modular pattern to all remaining field plugins
- [ ] Document plugin development guide
- [ ] Create plugin API reference

### Week 6: Styling Strategy
- [ ] Audit all inline styles in codebase
- [ ] Make decision on styling approach (Tailwind vs CSS-in-JS vs Hybrid)
- [ ] Create Tailwind theme configuration for TinaCMS brand
- [ ] Migrate inline styles to chosen approach
- [ ] Document theming and customization guide
- [ ] Add ESLint rules for style consistency

### Week 7: Framework Adapters
- [ ] Split React adapter (1,132 lines) into modular structure
- [ ] Add performance optimizations (memoization, virtualization)
- [ ] Improve type inference and TypeScript experience
- [ ] Create adapter implementation guide
- [ ] Document adapter API reference
- [ ] Plan Vue/Svelte/Solid adapter implementations

### Week 8: Documentation & Polish
- [ ] Write comprehensive plugin development guide
- [ ] Document useFieldPlugin system
- [ ] Create architecture and design docs
- [ ] Add code examples for common use cases
- [ ] Set up documentation site
- [ ] Create video tutorials for key workflows

---

## Conclusion

The codebase shows promise but requires significant refactoring across multiple areas:

**Most Critical Issues:**
1. `packages/cli/src/commands/dev.ts` (2,135 lines) - Must be split immediately
2. Plugin system is monolithic (3 files over 700 lines each) - Needs modular restructure
3. React adapter is monolithic (1,132 lines) - Should be split and optimized
4. Security vulnerabilities - No auth, CSRF, rate limiting

**Strategic Decisions Made:**
1. ✅ **Removed old admin redesign** - Starting fresh with proper architecture
2. ✅ **Adopted Biome** - Faster linting/formatting with strict `noExplicitAny` rule
3. **Styling strategy** - Recommend pure Tailwind for consistency
4. **Framework support priority** - Vue vs Svelte vs Solid (TBD)
5. **Plugin API design** - Balance flexibility vs simplicity

**Tooling Improvements:**
- ✅ **Migrated from ESLint to Biome** - Faster linting/formatting with single tool
  - Biome provides 10-100x faster performance than ESLint + Prettier
  - Single configuration file for both linting and formatting
  - Better error messages and type-aware linting
  - Zero dependencies (single binary)
  - **Strict type safety** - `noExplicitAny` enforced (use `// biome-ignore lint/suspicious/noExplicitAny: reason` if needed)

**Timeline: 8 weeks for major refactoring**

Focus on splitting large files first (Weeks 1-3), then addressing plugins/adapters/styling (Weeks 4-7), and finally documentation (Week 8).
