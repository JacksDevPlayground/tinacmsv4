import type { Collection, Field, TinaConfig } from '@tinacms/core'
import {
  GraphQLBoolean,
  GraphQLEnumType,
  type GraphQLFieldConfig,
  GraphQLFloat,
  GraphQLInputObjectType,
  type GraphQLInputType,
  GraphQLInt,
  GraphQLList,
  GraphQLNonNull,
  GraphQLObjectType,
  type GraphQLOutputType,
  GraphQLSchema,
  GraphQLString,
} from 'graphql'

// =============================================================================
// GraphQL Type Builders
// =============================================================================

/**
 * System metadata type for documents
 */
const SysType = new GraphQLObjectType({
  name: 'Sys',
  fields: {
    filename: { type: new GraphQLNonNull(GraphQLString) },
    basename: { type: new GraphQLNonNull(GraphQLString) },
    path: { type: new GraphQLNonNull(GraphQLString) },
    relativePath: { type: new GraphQLNonNull(GraphQLString) },
    extension: { type: new GraphQLNonNull(GraphQLString) },
  },
})

/**
 * Convert a Tina field type to GraphQL output type
 */
function fieldToGraphQLType(field: Field): GraphQLOutputType {
  // Handle array fields specially - they wrap the item type
  if (field.type === 'array') {
    const itemType = fieldToGraphQLType(field.itemField)
    return field.required
      ? new GraphQLNonNull(new GraphQLList(itemType))
      : new GraphQLList(itemType)
  }

  const baseType = (() => {
    switch (field.type) {
      case 'string':
        return GraphQLString
      case 'select':
        return GraphQLString // Selected value
      case 'number':
        return GraphQLFloat
      case 'boolean':
        return GraphQLBoolean
      case 'datetime':
        return GraphQLString // ISO string
      case 'image':
        return GraphQLString // URL
      case 'rich-text':
        return GraphQLString // JSON or MDX string
      case 'reference':
        return GraphQLString // Reference path
      case 'object':
        // For nested objects, we'd need to create a new type
        // For now, return JSON string
        return GraphQLString
      default:
        return GraphQLString
    }
  })()

  return field.required ? new GraphQLNonNull(baseType) : baseType
}

/**
 * Build a GraphQL type for a collection
 */
function buildCollectionType(collection: Collection): GraphQLObjectType {
  const fields: Record<string, GraphQLFieldConfig<unknown, unknown>> = {
    _sys: { type: new GraphQLNonNull(SysType) },
  }

  for (const field of collection.fields) {
    fields[field.name] = {
      type: fieldToGraphQLType(field),
      description: field.description ?? field.label,
    }
  }

  return new GraphQLObjectType({
    name: pascalCase(collection.name),
    description: collection.label,
    fields: () => fields,
  })
}

/**
 * Build GraphQL connection type for list queries
 */
function buildConnectionType(
  collectionType: GraphQLObjectType,
  collectionName: string,
): GraphQLObjectType {
  const edgeType = new GraphQLObjectType({
    name: `${pascalCase(collectionName)}Edge`,
    fields: {
      cursor: { type: new GraphQLNonNull(GraphQLString) },
      node: { type: collectionType },
    },
  })

  const pageInfoType = new GraphQLObjectType({
    name: `${pascalCase(collectionName)}PageInfo`,
    fields: {
      hasNextPage: { type: new GraphQLNonNull(GraphQLBoolean) },
      hasPreviousPage: { type: new GraphQLNonNull(GraphQLBoolean) },
      startCursor: { type: GraphQLString },
      endCursor: { type: GraphQLString },
    },
  })

  return new GraphQLObjectType({
    name: `${pascalCase(collectionName)}Connection`,
    fields: {
      totalCount: { type: new GraphQLNonNull(GraphQLInt) },
      edges: { type: new GraphQLList(edgeType) },
      pageInfo: { type: new GraphQLNonNull(pageInfoType) },
    },
  })
}

// =============================================================================
// Schema Builder
// =============================================================================

export interface SchemaContext {
  config: TinaConfig
}

/**
 * Build a complete GraphQL schema from TinaCMS config
 */
export function buildGraphQLSchema(config: TinaConfig): GraphQLSchema {
  const collectionTypes = new Map<string, GraphQLObjectType>()
  const connectionTypes = new Map<string, GraphQLObjectType>()

  // Build types for each collection
  for (const collection of config.collections) {
    const type = buildCollectionType(collection)
    collectionTypes.set(collection.name, type)
    connectionTypes.set(collection.name, buildConnectionType(type, collection.name))
  }

  // Build Query type
  const queryFields: Record<string, GraphQLFieldConfig<unknown, SchemaContext>> = {}

  for (const collection of config.collections) {
    const collectionType = collectionTypes.get(collection.name)
    const connectionType = connectionTypes.get(collection.name)
    if (!collectionType || !connectionType) continue
    const name = collection.name

    // Single document query: get{Collection}(relativePath: String!)
    queryFields[`get${pascalCase(name)}`] = {
      type: collectionType,
      args: {
        relativePath: { type: new GraphQLNonNull(GraphQLString) },
      },
      description: `Get a single ${collection.label} document`,
    }

    // List query: get{Collection}Connection(first: Int, after: String)
    queryFields[`get${pascalCase(name)}Connection`] = {
      type: connectionType,
      args: {
        first: { type: GraphQLInt },
        after: { type: GraphQLString },
        last: { type: GraphQLInt },
        before: { type: GraphQLString },
      },
      description: `List all ${collection.label} documents`,
    }
  }

  const queryType = new GraphQLObjectType({
    name: 'Query',
    fields: queryFields,
  })

  // Build Mutation type
  const mutationFields: Record<string, GraphQLFieldConfig<unknown, SchemaContext>> = {}

  for (const collection of config.collections) {
    const collectionType = collectionTypes.get(collection.name)
    if (!collectionType) continue
    const name = collection.name

    // Create mutation
    mutationFields[`create${pascalCase(name)}`] = {
      type: collectionType,
      args: {
        relativePath: { type: new GraphQLNonNull(GraphQLString) },
        data: { type: new GraphQLNonNull(GraphQLString) }, // JSON string for now
      },
      description: `Create a new ${collection.label} document`,
    }

    // Update mutation
    mutationFields[`update${pascalCase(name)}`] = {
      type: collectionType,
      args: {
        relativePath: { type: new GraphQLNonNull(GraphQLString) },
        data: { type: new GraphQLNonNull(GraphQLString) }, // JSON string for now
      },
      description: `Update an existing ${collection.label} document`,
    }

    // Delete mutation
    mutationFields[`delete${pascalCase(name)}`] = {
      type: GraphQLBoolean,
      args: {
        relativePath: { type: new GraphQLNonNull(GraphQLString) },
      },
      description: `Delete a ${collection.label} document`,
    }
  }

  const mutationType = new GraphQLObjectType({
    name: 'Mutation',
    fields: mutationFields,
  })

  return new GraphQLSchema({
    query: queryType,
    mutation: mutationType,
  })
}

// =============================================================================
// Utilities
// =============================================================================

function pascalCase(str: string): string {
  return str
    .split(/[-_\s]+/)
    .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('')
}
