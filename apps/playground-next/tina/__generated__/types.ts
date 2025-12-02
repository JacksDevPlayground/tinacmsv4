/**
 * TinaCMS Types
 * Auto-generated - do not edit
 */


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
