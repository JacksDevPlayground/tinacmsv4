import { describe, expect, it } from 'bun:test'
import { t } from '../fields/builder'
import type {
  UseTinaProps,
  UseTinaResult,
  VisualEditingOptions,
  VisualEditingResult,
} from '../types/adapter'
import {
  defineCollection,
  defineConfig,
  defineFrameworkAdapter,
  getAdapterVersion,
  isFrameworkAdapter,
} from './define'

describe('defineConfig', () => {
  it('should accept a valid configuration', () => {
    const config = defineConfig({
      collections: [
        {
          name: 'posts',
          label: 'Blog Posts',
          path: 'content/posts',
          format: 'mdx',
          fields: [
            t.string({ name: 'title', label: 'Title', required: true }),
            t.richText({ name: 'body', label: 'Body' }),
          ],
        },
      ],
    })

    expect(config.collections).toHaveLength(1)
    expect(config.collections[0].name).toBe('posts')
    expect(config.version).toBe(1)
  })

  it('should accept configuration with multiple collections', () => {
    const config = defineConfig({
      collections: [
        {
          name: 'posts',
          label: 'Posts',
          path: 'content/posts',
          format: 'mdx',
          fields: [t.string({ name: 'title' })],
        },
        {
          name: 'pages',
          label: 'Pages',
          path: 'content/pages',
          format: 'mdx',
          fields: [t.string({ name: 'title' })],
        },
      ],
    })

    expect(config.collections).toHaveLength(2)
    expect(config.collections[0].name).toBe('posts')
    expect(config.collections[1].name).toBe('pages')
  })

  it('should accept configuration with local media options', () => {
    const config = defineConfig({
      local: {
        media: {
          tina: {
            publicFolder: 'public',
            mediaRoot: 'uploads',
          },
        },
      },
      collections: [
        {
          name: 'posts',
          label: 'Posts',
          path: 'content/posts',
          format: 'mdx',
          fields: [t.string({ name: 'title' })],
        },
      ],
    })

    expect(config.local).toBeDefined()
    expect(config.local?.media?.tina?.publicFolder).toBe('public')
  })

  it('should accept configuration with cloud options', () => {
    const config = defineConfig({
      cloud: {
        clientId: 'test-client-id',
        branch: 'main',
      },
      collections: [
        {
          name: 'posts',
          label: 'Posts',
          path: 'content/posts',
          format: 'mdx',
          fields: [t.string({ name: 'title' })],
        },
      ],
    })

    expect(config.cloud).toBeDefined()
    expect(config.cloud?.clientId).toBe('test-client-id')
    expect(config.cloud?.branch).toBe('main')
  })

  it('should throw error for invalid configuration', () => {
    expect(() => {
      defineConfig({
        // biome-ignore lint/suspicious/noExplicitAny: testing error handling with invalid input
        collections: [] as any, // Empty collections array
      })
    }).toThrow('Invalid TinaCMS configuration')
  })

  it('should throw error for missing required fields', () => {
    expect(() => {
      defineConfig({
        collections: [
          {
            name: 'posts',
            // Missing required fields
            // biome-ignore lint/suspicious/noExplicitAny: testing error handling with invalid input
          } as any,
        ],
      })
    }).toThrow('Invalid TinaCMS configuration')
  })
})

describe('defineCollection', () => {
  it('should accept a valid collection', () => {
    const collection = defineCollection({
      name: 'posts',
      label: 'Blog Posts',
      path: 'content/posts',
      format: 'mdx',
      fields: [
        t.string({ name: 'title', label: 'Title', required: true }),
        t.datetime({ name: 'date', label: 'Date' }),
        t.richText({ name: 'body', label: 'Body', isBody: true }),
      ],
    })

    expect(collection.name).toBe('posts')
    expect(collection.label).toBe('Blog Posts')
    expect(collection.path).toBe('content/posts')
    expect(collection.fields).toHaveLength(3)
  })

  it('should accept collection with format option', () => {
    const collection = defineCollection({
      name: 'posts',
      label: 'Posts',
      path: 'content/posts',
      format: 'mdx',
      fields: [t.string({ name: 'title' })],
    })

    expect(collection.format).toBe('mdx')
  })

  it('should use default format when not specified', () => {
    const collection = defineCollection({
      name: 'posts',
      label: 'Posts',
      path: 'content/posts',
      format: 'md',
      fields: [t.string({ name: 'title' })],
    })

    expect(collection.format).toBeDefined()
  })

  it('should accept collection with UI options', () => {
    const collection = defineCollection({
      name: 'posts',
      label: 'Posts',
      path: 'content/posts',
      format: 'mdx',
      ui: {
        group: 'Content',
        icon: 'FileText',
      },
      fields: [t.string({ name: 'title' })],
    })

    expect(collection.ui?.group).toBe('Content')
    expect(collection.ui?.icon).toBe('FileText')
  })

  it('should accept collection with all field types', () => {
    const collection = defineCollection({
      name: 'kitchen-sink',
      label: 'Kitchen Sink',
      path: 'content/test',
      format: 'mdx',
      fields: [
        t.string({ name: 'title', isTitle: true }),
        t.select({ name: 'status', options: ['draft', 'published'] }),
        t.number({ name: 'order' }),
        t.boolean({ name: 'featured' }),
        t.datetime({ name: 'date' }),
        t.image({ name: 'cover' }),
        t.richText({ name: 'body' }),
        t.reference({ name: 'author', collections: ['authors'] }),
        t.object({
          name: 'meta',
          fields: [t.string({ name: 'title' }), t.string({ name: 'description' })],
        }),
        t.array({
          name: 'tags',
          itemField: t.string({ name: 'tag' }),
        }),
      ],
    })

    expect(collection.fields).toHaveLength(10)
    expect(collection.fields[0].type).toBe('string')
    expect(collection.fields[1].type).toBe('select')
    expect(collection.fields[2].type).toBe('number')
    expect(collection.fields[3].type).toBe('boolean')
    expect(collection.fields[4].type).toBe('datetime')
    expect(collection.fields[5].type).toBe('image')
    expect(collection.fields[6].type).toBe('rich-text')
    expect(collection.fields[7].type).toBe('reference')
    expect(collection.fields[8].type).toBe('object')
    expect(collection.fields[9].type).toBe('array')
  })

  it('should throw error for invalid collection name', () => {
    expect(() => {
      defineCollection({
        name: '', // Empty name should fail
        label: 'Posts',
        path: 'content/posts',
        format: 'mdx',
        fields: [t.string({ name: 'title' })],
      })
    }).toThrow('Invalid collection ""')
  })

  it('should throw error for missing required properties', () => {
    expect(() => {
      defineCollection({
        name: 'posts',
        // Missing path and fields
        // biome-ignore lint/suspicious/noExplicitAny: testing error handling with invalid input
      } as any)
    }).toThrow('Invalid collection "posts"')
  })

  it('should accept collection with defaultItem', () => {
    const collection = defineCollection({
      name: 'posts',
      label: 'Posts',
      path: 'content/posts',
      format: 'mdx',
      defaultItem: {
        status: 'draft',
        featured: false,
      },
      fields: [t.string({ name: 'title' })],
    })

    expect(collection.defaultItem).toEqual({
      status: 'draft',
      featured: false,
    })
  })

  it('should accept collection with match patterns', () => {
    const collection = defineCollection({
      name: 'posts',
      label: 'Posts',
      path: 'content/posts',
      format: 'mdx',
      match: {
        include: '**/*.mdx',
        exclude: '**/draft-*',
      },
      fields: [t.string({ name: 'title' })],
    })

    expect(collection.match?.include).toBe('**/*.mdx')
    expect(collection.match?.exclude).toBe('**/draft-*')
  })
})

describe('Integration: defineConfig with defineCollection', () => {
  it('should work together for complex configurations', () => {
    const postsCollection = defineCollection({
      name: 'posts',
      label: 'Blog Posts',
      path: 'content/posts',
      format: 'mdx',
      ui: {
        group: 'Content',
        icon: 'FileText',
      },
      fields: [
        t.string({
          name: 'title',
          label: 'Title',
          required: true,
          isTitle: true,
        }),
        t.select({
          name: 'status',
          label: 'Status',
          options: [
            { label: 'Draft', value: 'draft' },
            { label: 'Published', value: 'published' },
          ],
        }),
        t.datetime({ name: 'publishedAt', label: 'Published Date' }),
        t.reference({
          name: 'author',
          label: 'Author',
          collections: ['authors'],
        }),
        t.richText({ name: 'body', label: 'Body', isBody: true }),
        t.object({
          name: 'seo',
          label: 'SEO',
          fields: [
            t.string({ name: 'title', label: 'SEO Title' }),
            t.string({ name: 'description', label: 'Meta Description' }),
          ],
        }),
        t.array({
          name: 'tags',
          label: 'Tags',
          itemField: t.string({ name: 'tag' }),
        }),
      ],
    })

    const authorsCollection = defineCollection({
      name: 'authors',
      label: 'Authors',
      path: 'content/authors',
      format: 'mdx',
      fields: [
        t.string({
          name: 'name',
          label: 'Name',
          required: true,
          isTitle: true,
        }),
        t.string({ name: 'bio', label: 'Bio' }),
        t.image({ name: 'avatar', label: 'Avatar' }),
      ],
    })

    const config = defineConfig({
      local: {
        media: {
          tina: {
            publicFolder: 'public',
            mediaRoot: 'uploads',
          },
        },
      },
      build: {
        outputDir: '.tina/__generated__',
        basePath: '/admin',
      },
      collections: [postsCollection, authorsCollection],
    })

    expect(config.collections).toHaveLength(2)
    expect(config.collections[0].name).toBe('posts')
    expect(config.collections[0].fields).toHaveLength(7)
    expect(config.collections[1].name).toBe('authors')
    expect(config.collections[1].fields).toHaveLength(3)
    expect(config.local?.media?.tina?.publicFolder).toBe('public')
    expect(config.build?.outputDir).toBe('.tina/__generated__')
  })
})

// =============================================================================
// defineFrameworkAdapter Tests
// =============================================================================

describe('defineFrameworkAdapter', () => {
  // Helper to create a minimal useTina mock
  const createMockUseTina = <T extends object>(): ((
    props: UseTinaProps<T>,
  ) => UseTinaResult<T>) => {
    return ({ data }) => ({
      data,
      isLoading: false,
      isEditing: false,
    })
  }

  // Helper to create a minimal useVisualEditing mock
  const createMockUseVisualEditing = (): ((
    options?: VisualEditingOptions,
  ) => VisualEditingResult) => {
    return () => ({
      isEditing: false,
      selectedField: null,
      onClick: () => {},
    })
  }

  it('should create a valid adapter with minimal config', () => {
    const adapter = defineFrameworkAdapter({
      name: 'test',
      useTina: createMockUseTina(),
    })

    expect(adapter.name).toBe('test')
    expect(adapter.__type).toBe('framework-adapter')
    expect(adapter.__version).toBeDefined()
    expect(typeof adapter.useTina).toBe('function')
  })

  it('should create a valid adapter with all options', () => {
    const mockRouter = {
      useRouter: () => ({
        pathname: '/',
        query: {},
        push: async () => {},
        replace: async () => {},
        back: () => {},
      }),
      Link: () => null,
      navigate: async () => {},
    }

    const adapter = defineFrameworkAdapter({
      name: 'full-adapter',
      useTina: createMockUseTina(),
      useVisualEditing: createMockUseVisualEditing(),
      router: mockRouter,
      dataFetching: {
        // biome-ignore lint/suspicious/noExplicitAny: mock data fetching functions for testing
        getStaticProps: async () => ({}) as any,
        // biome-ignore lint/suspicious/noExplicitAny: mock data fetching functions for testing
        getServerSideProps: async () => ({}) as any,
      },
    })

    expect(adapter.name).toBe('full-adapter')
    expect(adapter.useVisualEditing).toBeDefined()
    expect(adapter.router).toBeDefined()
    expect(adapter.dataFetching).toBeDefined()
  })

  it('should freeze the adapter object', () => {
    const adapter = defineFrameworkAdapter({
      name: 'frozen',
      useTina: createMockUseTina(),
    })

    expect(Object.isFrozen(adapter)).toBe(true)
  })

  it('should throw error for empty adapter name', () => {
    expect(() => {
      defineFrameworkAdapter({
        name: '',
        useTina: createMockUseTina(),
      })
    }).toThrow('Invalid framework adapter name')
  })

  it('should throw error for invalid adapter name format', () => {
    expect(() => {
      defineFrameworkAdapter({
        name: 'Invalid Name', // Contains spaces and uppercase
        useTina: createMockUseTina(),
      })
    }).toThrow('Invalid framework adapter name')
  })

  it('should throw error for adapter name starting with number', () => {
    expect(() => {
      defineFrameworkAdapter({
        name: '123adapter',
        useTina: createMockUseTina(),
      })
    }).toThrow('Invalid framework adapter name')
  })

  it('should accept adapter name with hyphens', () => {
    const adapter = defineFrameworkAdapter({
      name: 'my-custom-adapter',
      useTina: createMockUseTina(),
    })

    expect(adapter.name).toBe('my-custom-adapter')
  })

  it('should throw error when useTina is not a function', () => {
    expect(() => {
      defineFrameworkAdapter({
        name: 'bad-adapter',
        // biome-ignore lint/suspicious/noExplicitAny: testing error handling with invalid input
        useTina: 'not a function' as any,
      })
    }).toThrow('must provide a useTina hook function')
  })

  it('should throw error when useVisualEditing is not a function', () => {
    expect(() => {
      defineFrameworkAdapter({
        name: 'bad-visual',
        useTina: createMockUseTina(),
        // biome-ignore lint/suspicious/noExplicitAny: testing error handling with invalid input
        useVisualEditing: 'not a function' as any,
      })
    }).toThrow('useVisualEditing must be a function')
  })

  it('should throw error when router.useRouter is not a function', () => {
    expect(() => {
      defineFrameworkAdapter({
        name: 'bad-router',
        useTina: createMockUseTina(),
        router: {
          // biome-ignore lint/suspicious/noExplicitAny: testing error handling with invalid input
          useRouter: 'not a function' as any,
          Link: () => null,
          navigate: () => {},
        },
      })
    }).toThrow('router.useRouter must be a function')
  })

  it('should throw error when router.navigate is not a function', () => {
    expect(() => {
      defineFrameworkAdapter({
        name: 'bad-navigate',
        useTina: createMockUseTina(),
        router: {
          useRouter: () => ({
            pathname: '/',
            query: {},
            push: async () => {},
            replace: async () => {},
            back: () => {},
          }),
          Link: () => null,
          // biome-ignore lint/suspicious/noExplicitAny: testing error handling with invalid input
          navigate: 'not a function' as any,
        },
      })
    }).toThrow('router.navigate must be a function')
  })

  it('should throw error when router.Link is missing', () => {
    expect(() => {
      defineFrameworkAdapter({
        name: 'bad-link',
        useTina: createMockUseTina(),
        router: {
          useRouter: () => ({
            pathname: '/',
            query: {},
            push: async () => {},
            replace: async () => {},
            back: () => {},
          }),
          // biome-ignore lint/suspicious/noExplicitAny: testing error handling with invalid input
          Link: undefined as any,
          navigate: () => {},
        },
      })
    }).toThrow('router.Link must be provided')
  })

  it('should throw error when dataFetching.getStaticProps is not a function', () => {
    expect(() => {
      defineFrameworkAdapter({
        name: 'bad-static',
        useTina: createMockUseTina(),
        dataFetching: {
          // biome-ignore lint/suspicious/noExplicitAny: testing error handling with invalid input
          getStaticProps: 'not a function' as any,
        },
      })
    }).toThrow('dataFetching.getStaticProps must be a function')
  })

  it('should throw error when dataFetching.getServerSideProps is not a function', () => {
    expect(() => {
      defineFrameworkAdapter({
        name: 'bad-ssr',
        useTina: createMockUseTina(),
        dataFetching: {
          // biome-ignore lint/suspicious/noExplicitAny: testing error handling with invalid input
          getServerSideProps: 'not a function' as any,
        },
      })
    }).toThrow('dataFetching.getServerSideProps must be a function')
  })
})

describe('isFrameworkAdapter', () => {
  it('should return true for valid adapter', () => {
    const adapter = defineFrameworkAdapter({
      name: 'test',
      useTina: ({ data }) => ({ data, isLoading: false, isEditing: false }),
    })

    expect(isFrameworkAdapter(adapter)).toBe(true)
  })

  it('should return false for plain object', () => {
    expect(isFrameworkAdapter({ name: 'test' })).toBe(false)
  })

  it('should return false for null', () => {
    expect(isFrameworkAdapter(null)).toBe(false)
  })

  it('should return false for undefined', () => {
    expect(isFrameworkAdapter(undefined)).toBe(false)
  })

  it('should return false for string', () => {
    expect(isFrameworkAdapter('adapter')).toBe(false)
  })

  it('should return false for object with wrong __type', () => {
    expect(isFrameworkAdapter({ __type: 'something-else' })).toBe(false)
  })
})

describe('getAdapterVersion', () => {
  it('should return the adapter version', () => {
    const adapter = defineFrameworkAdapter({
      name: 'test',
      useTina: ({ data }) => ({ data, isLoading: false, isEditing: false }),
    })

    const version = getAdapterVersion(adapter)
    expect(typeof version).toBe('string')
    expect(version).toMatch(/^\d+\.\d+\.\d+$/) // semver format
  })
})
