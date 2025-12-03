/**
 * TinaCMS GraphQL Queries
 * Auto-generated - do not edit
 *
 * Individual .graphql files are also generated for IDE tooling.
 */

export const PostsQuery = `query GetPosts($relativePath: String!) {
  getPosts(relativePath: $relativePath) {
    _sys {
      filename
      basename
      path
      relativePath
      extension
    }
    title
    description
    date
    status
    tags
  }
}`;

export const PostsConnectionQuery = `query GetPostsConnection($first: Int, $after: String) {
  getPostsConnection(first: $first, after: $after) {
    totalCount
    edges {
      cursor
      node {
        _sys {
          filename
          basename
          path
          relativePath
          extension
        }
        title
        description
        date
        status
        tags
      }
    }
    pageInfo {
      hasNextPage
      hasPreviousPage
      startCursor
      endCursor
    }
  }
}`;

export const ComplexQuery = `query GetComplex($relativePath: String!) {
  getComplex(relativePath: $relativePath) {
    _sys {
      filename
      basename
      path
      relativePath
      extension
    }
    title
    slug
    subtitle
    priority
    rating
    price
    featured
    published
    allowComments
    publishedAt
    updatedAt
    expiresAt
    status
    category
    difficulty
    heroImage
    thumbnail
    ogImage
    author
    relatedPost
    body
    excerpt
    tags
    keywords
    scores
    productDetails
    seo
    author_info
    settings
    gallery
    team
    faqs
    sections
    pricingPlans
    tessssst
    timeline
    test
  }
}`;

export const ComplexConnectionQuery = `query GetComplexConnection($first: Int, $after: String) {
  getComplexConnection(first: $first, after: $after) {
    totalCount
    edges {
      cursor
      node {
        _sys {
          filename
          basename
          path
          relativePath
          extension
        }
        title
        slug
        subtitle
        priority
        rating
        price
        featured
        published
        allowComments
        publishedAt
        updatedAt
        expiresAt
        status
        category
        difficulty
        heroImage
        thumbnail
        ogImage
        author
        relatedPost
        body
        excerpt
        tags
        keywords
        scores
        productDetails
        seo
        author_info
        settings
        gallery
        team
        faqs
        sections
        pricingPlans
        tessssst
        timeline
        test
      }
    }
    pageInfo {
      hasNextPage
      hasPreviousPage
      startCursor
      endCursor
    }
  }
}`;
