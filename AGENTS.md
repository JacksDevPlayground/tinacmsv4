## Do's 

- Use shadcn/ui components, if we don't have the correct one, add it via the cli in packages/ui
- Use Tailwindcss v4
- Break components down into smaller components. We don't want big files. Create a folder for each field and also create files like
  - <field>.field.ts
  - <field>.component.tsx
- Use biomejs for linting 
- if you find me telling you to do something a certain way, add it in here as a Do or Don't


## Don'ts
- Don't hardcode colors, we have tailwindcss + css variables for a reason
- Don't use "any" type. We should have types 
- Don't use divs we should have a component

## Project Structure 

- packages/ui - shadcn/ui components and utils (cn)
- @tinacms/core - Type-safe config and field builder
- tinacms - what we export as a pacakge, zustand state, forms
- @tinacms/cli - CLI with GraphQL server + vite server that serves @tinacms/app
- @tinacms/app - Tinacms sidebar React app 
- @tinacms/richtext - platejs implementation
- @tinacms/search - searching plugins, indexers, etc
- apps/playground - nextjs 16 example app to test tinacms!

## Commands 
- use to lint and apply fixes to a specific file "lint:file" + path to file  
- Other linting commands:
  - "lint": "biome check .",
  - "lint:file": "biome check --write",
  - "lint:fix": "biome check --write .",
  - "format": "biome format --write .",

- use `bun build` for the full build
