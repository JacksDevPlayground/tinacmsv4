/**
 * TinaCMS Types
 * Auto-generated - do not edit
 */


// =============================================================================
// Posts
// =============================================================================

export interface Posts {
  _sys: {
    filename: string;
    basename: string;
    path: string;
    relativePath: string;
    extension: string;
  };
  title: string;
  description?: string;
  date: string;
  status: unknown;
  tags?: string[];
}

export interface PostsConnection {
  totalCount: number;
  edges: Array<{
    cursor: string;
    node: Posts;
  }>;
  pageInfo: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    startCursor?: string;
    endCursor?: string;
  };
}

// Query variable types
export interface PostsQueryVariables {
  relativePath: string;
}

export interface PostsConnectionQueryVariables {
  first?: number;
  after?: string;
}

// Query result types
export interface PostsQueryResult {
  getPosts: Posts;
}

export interface PostsConnectionQueryResult {
  getPostsConnection: PostsConnection;
}

// Client props types for useTina hook
export interface PostsClientProps {
  data: PostsQueryResult;
  query: string;
  variables: PostsQueryVariables;
}

export interface PostsConnectionClientProps {
  data: PostsConnectionQueryResult;
  query: string;
  variables: PostsConnectionQueryVariables;
}

// =============================================================================
// Complex
// =============================================================================

export interface Complex {
  _sys: {
    filename: string;
    basename: string;
    path: string;
    relativePath: string;
    extension: string;
  };
  title: string;
  slug?: string;
  subtitle?: string;
  priority: number;
  rating?: number;
  price?: number;
  featured: boolean;
  published?: boolean;
  allowComments?: boolean;
  publishedAt: string;
  updatedAt?: string;
  expiresAt?: string;
  status: unknown;
  category?: unknown;
  difficulty?: unknown;
  heroImage: string;
  thumbnail?: string;
  ogImage?: string;
  author?: string;
  relatedPost?: string;
  body?: any;
  excerpt?: any;
  tags?: string[];
  keywords?: string[];
  scores?: number[];
  productDetails?: Record<string, unknown>;
  seo?: Record<string, unknown>;
  author_info?: Record<string, unknown>;
  settings?: Record<string, unknown>;
  gallery?: Record<string, unknown>[];
  team?: Record<string, unknown>[];
  faqs?: Record<string, unknown>[];
  sections?: Record<string, unknown>[];
  pricingPlans?: Record<string, unknown>[];
  tessssst?: Record<string, unknown>[];
  timeline?: Record<string, unknown>[];
  test?: string[][];
}

export interface ComplexConnection {
  totalCount: number;
  edges: Array<{
    cursor: string;
    node: Complex;
  }>;
  pageInfo: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    startCursor?: string;
    endCursor?: string;
  };
}

// Query variable types
export interface ComplexQueryVariables {
  relativePath: string;
}

export interface ComplexConnectionQueryVariables {
  first?: number;
  after?: string;
}

// Query result types
export interface ComplexQueryResult {
  getComplex: Complex;
}

export interface ComplexConnectionQueryResult {
  getComplexConnection: ComplexConnection;
}

// Client props types for useTina hook
export interface ComplexClientProps {
  data: ComplexQueryResult;
  query: string;
  variables: ComplexQueryVariables;
}

export interface ComplexConnectionClientProps {
  data: ComplexConnectionQueryResult;
  query: string;
  variables: ComplexConnectionQueryVariables;
}
