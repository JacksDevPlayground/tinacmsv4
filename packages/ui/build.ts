import { existsSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))

// Try to resolve a path with common extensions
function resolveWithExtensions(basePath: string): string {
  const extensions = ['.ts', '.tsx', '.js', '.jsx']

  // First try with extensions (file imports)
  for (const ext of extensions) {
    const fullPath = basePath + ext
    if (existsSync(fullPath)) {
      return fullPath
    }
  }

  // Then try index files (directory imports)
  for (const ext of extensions) {
    const indexPath = resolve(basePath, `index${ext}`)
    if (existsSync(indexPath)) {
      return indexPath
    }
  }

  return basePath
}

interface BunBuildPlugin {
  name: string
  setup(build: {
    onResolve: (
      options: { filter: RegExp },
      callback: (args: { path: string }) => { path: string } | undefined,
    ) => void
  }): void
}

// Path alias plugin for bun bundler
const pathAliasPlugin: BunBuildPlugin = {
  name: 'path-alias',
  setup(build) {
    // Resolve @/* imports to ./src/*
    build.onResolve({ filter: /^@\// }, (args) => {
      const path = args.path.replace(/^@\//, '')
      const basePath = resolve(__dirname, 'src', path)
      const resolvedPath = resolveWithExtensions(basePath)
      return {
        path: resolvedPath,
      }
    })
  },
}

const result = await Bun.build({
  entrypoints: ['./src/index.ts'],
  outdir: './dist',
  target: 'browser',
  external: ['react', 'react-dom'],
  plugins: [pathAliasPlugin],
})

if (!result.success) {
  console.error('Build failed:')
  for (const log of result.logs) {
    console.error(log)
  }
  process.exit(1)
}

console.log('Build successful!')
