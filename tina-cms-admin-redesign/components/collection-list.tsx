"use client"

import { useState } from "react"
import { Button } from "./ui/button"
import { Card } from "./ui/card"
import { Input } from "./ui/input"
import { Badge } from "./ui/badge"
import { ScrollArea } from "./ui/scroll-area"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "./ui/dropdown-menu"
import {
  Search,
  Filter,
  Plus,
  Calendar,
  User,
  Eye,
  Edit,
  Trash2,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  FileText,
  Clock,
  Star,
  MessageCircle,
} from "lucide-react"

interface BlogPost {
  id: string
  title: string
  excerpt: string
  author: string
  publishDate: string
  status: "published" | "draft" | "scheduled"
  featured: boolean
  category: string
  readingTime: number
  comments: number
  views: number
}

interface CollectionListProps {
  collectionName: string
  onSelectPost: (postId: string) => void
  onBack: () => void
}

export function CollectionList({ collectionName, onSelectPost, onBack }: CollectionListProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedStatus, setSelectedStatus] = useState<string>("all")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [postsPerPage, setPostsPerPage] = useState(25)

  const blogPosts: BlogPost[] = [
    {
      id: "1",
      title: "Getting Started with TinaCMS",
      excerpt: "Learn how to get started with TinaCMS and build amazing content management experiences.",
      author: "John Doe",
      publishDate: "2024-01-15",
      status: "published",
      featured: true,
      category: "Tutorial",
      readingTime: 5,
      comments: 12,
      views: 1250,
    },
    {
      id: "2",
      title: "Advanced TinaCMS Configuration",
      excerpt: "Deep dive into advanced configuration options and customization techniques.",
      author: "Jane Smith",
      publishDate: "2024-01-12",
      status: "published",
      featured: false,
      category: "Guide",
      readingTime: 8,
      comments: 7,
      views: 890,
    },
    {
      id: "3",
      title: "Building Custom Components",
      excerpt: "Create powerful custom components for your TinaCMS-powered website.",
      author: "Mike Johnson",
      publishDate: "2024-01-10",
      status: "draft",
      featured: false,
      category: "Tutorial",
      readingTime: 12,
      comments: 0,
      views: 0,
    },
    {
      id: "4",
      title: "TinaCMS vs Other Headless CMS",
      excerpt: "Compare TinaCMS with other popular headless CMS solutions in the market.",
      author: "Sarah Wilson",
      publishDate: "2024-01-20",
      status: "scheduled",
      featured: true,
      category: "Comparison",
      readingTime: 15,
      comments: 0,
      views: 0,
    },
    {
      id: "5",
      title: "Optimizing Performance with TinaCMS",
      excerpt: "Best practices for optimizing your TinaCMS site for speed and performance.",
      author: "David Brown",
      publishDate: "2024-01-08",
      status: "published",
      featured: false,
      category: "Guide",
      readingTime: 10,
      comments: 15,
      views: 2100,
    },
  ]

  const categories = ["Tutorial", "Guide", "Comparison", "News", "Announcement"]
  const statuses = ["published", "draft", "scheduled"]

  const filteredPosts = blogPosts.filter((post) => {
    const matchesSearch =
      post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.excerpt.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesStatus = selectedStatus === "all" || post.status === selectedStatus
    const matchesCategory = selectedCategory === "all" || post.category === selectedCategory
    return matchesSearch && matchesStatus && matchesCategory
  })

  const totalPages = Math.ceil(filteredPosts.length / postsPerPage)
  const startIndex = (currentPage - 1) * postsPerPage
  const paginatedPosts = filteredPosts.slice(startIndex, startIndex + postsPerPage)

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "published":
        return <Badge className="bg-green-100 text-green-800 border-green-200">Published</Badge>
      case "draft":
        return (
          <Badge variant="secondary" className="bg-gray-100 text-gray-800 border-gray-200">
            Draft
          </Badge>
        )
      case "scheduled":
        return <Badge className="bg-blue-100 text-blue-800 border-blue-200">Scheduled</Badge>
      default:
        return null
    }
  }

  const handlePostClick = (postId: string) => {
    if (collectionName === "Pages") {
      // For pages, we want to show the blocks editor instead of regular content editor
      onSelectPost(postId)
    } else {
      // For other collections like blog posts, show regular content editor
      onSelectPost(postId)
    }
  }

  return (
    <div className="h-full bg-background flex flex-col">
      <div className="p-6 border-b border-border">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={onBack} className="text-muted-foreground hover:text-foreground">
              <ChevronLeft size={16} className="mr-1" />
              Back
            </Button>
            <div className="flex items-center gap-2">
              <FileText size={20} className="text-primary" />
              <h1 className="text-2xl font-serif font-bold text-foreground">{collectionName}</h1>
            </div>
          </div>

          <Button
            size="sm"
            className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm h-8 w-8 p-0"
            title={`New ${collectionName.slice(0, -1)}`}
          >
            <Plus size={16} />
          </Button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={16} />
            <Input
              placeholder={`Search ${collectionName.toLowerCase()}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-input border-border shadow-sm"
            />
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="default" className="border-border bg-background shadow-sm min-w-[120px]">
                <Filter size={16} className="mr-2" />
                Filters
                {(selectedStatus !== "all" || selectedCategory !== "all") && (
                  <Badge variant="secondary" className="ml-2 h-4 w-4 p-0 text-xs">
                    {(selectedStatus !== "all" ? 1 : 0) + (selectedCategory !== "all" ? 1 : 0)}
                  </Badge>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <div className="px-2 py-1.5 text-sm font-medium text-muted-foreground">Status</div>
              <DropdownMenuItem
                onClick={() => setSelectedStatus("all")}
                className={selectedStatus === "all" ? "bg-accent" : ""}
              >
                All Statuses
              </DropdownMenuItem>
              {statuses.map((status) => (
                <DropdownMenuItem
                  key={status}
                  onClick={() => setSelectedStatus(status)}
                  className={selectedStatus === status ? "bg-accent" : ""}
                >
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </DropdownMenuItem>
              ))}

              <DropdownMenuSeparator />

              <div className="px-2 py-1.5 text-sm font-medium text-muted-foreground">Category</div>
              <DropdownMenuItem
                onClick={() => setSelectedCategory("all")}
                className={selectedCategory === "all" ? "bg-accent" : ""}
              >
                All Categories
              </DropdownMenuItem>
              {categories.map((category) => (
                <DropdownMenuItem
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  className={selectedCategory === category ? "bg-accent" : ""}
                >
                  {category}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <p className="text-sm text-muted-foreground">
              Showing {startIndex + 1}-{Math.min(startIndex + postsPerPage, filteredPosts.length)} of{" "}
              {filteredPosts.length} posts
            </p>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Posts per page:</span>
              <select
                value={postsPerPage}
                onChange={(e) => {
                  setPostsPerPage(Number(e.target.value))
                  setCurrentPage(1)
                }}
                className="px-3 py-2 text-sm border border-border rounded bg-background"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {paginatedPosts.map((post) => (
              <Card
                key={post.id}
                className="p-4 bg-card border-border hover:shadow-md transition-shadow cursor-pointer group"
                onClick={() => handlePostClick(post.id)}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        {post.featured && <Star size={12} className="text-accent fill-accent flex-shrink-0" />}
                        {getStatusBadge(post.status)}
                      </div>
                      <h3 className="text-sm font-serif font-semibold text-card-foreground group-hover:text-primary transition-colors line-clamp-2">
                        {post.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                        onClick={(e) => {
                          e.stopPropagation()
                          onSelectPost(post.id)
                        }}
                      >
                        <Edit size={12} />
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <MoreVertical size={12} />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>
                            <Eye size={12} className="mr-2" />
                            Preview
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Edit size={12} className="mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-destructive">
                            <Trash2 size={12} className="mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-muted-foreground">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <User size={10} />
                        <span className="truncate">{post.author}</span>
                      </div>
                      <Badge variant="outline" className="text-xs px-1 py-0 border-border">
                        {post.category}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <Calendar size={10} />
                        <span>{new Date(post.publishDate).toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Clock size={10} />
                        <span>{post.readingTime}m</span>
                      </div>
                    </div>

                    {post.status === "published" && (
                      <div className="flex items-center justify-between pt-1 border-t border-border/50">
                        <div className="flex items-center gap-1">
                          <Eye size={10} />
                          <span>{post.views > 999 ? `${(post.views / 1000).toFixed(1)}k` : post.views}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <MessageCircle size={10} />
                          <span>{post.comments}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="border-border"
              >
                <ChevronLeft size={14} className="mr-1" />
                Previous
              </Button>

              <div className="flex items-center gap-2">
                {totalPages <= 7 ? (
                  Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <Button
                      key={page}
                      variant={currentPage === page ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCurrentPage(page)}
                      className={currentPage === page ? "bg-primary text-primary-foreground" : "border-border"}
                    >
                      {page}
                    </Button>
                  ))
                ) : (
                  <>
                    <Button
                      variant={currentPage === 1 ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCurrentPage(1)}
                      className={currentPage === 1 ? "bg-primary text-primary-foreground" : "border-border"}
                    >
                      1
                    </Button>
                    {currentPage > 3 && <span className="text-muted-foreground">...</span>}
                    {Array.from({ length: 3 }, (_, i) => {
                      const page = Math.max(2, Math.min(totalPages - 1, currentPage - 1 + i))
                      if (page === 1 || page === totalPages) return null
                      return (
                        <Button
                          key={page}
                          variant={currentPage === page ? "default" : "outline"}
                          size="sm"
                          onClick={() => setCurrentPage(page)}
                          className={currentPage === page ? "bg-primary text-primary-foreground" : "border-border"}
                        >
                          {page}
                        </Button>
                      )
                    })}
                    {currentPage < totalPages - 2 && <span className="text-muted-foreground">...</span>}
                    <Button
                      variant={currentPage === totalPages ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCurrentPage(totalPages)}
                      className={currentPage === totalPages ? "bg-primary text-primary-foreground" : "border-border"}
                    >
                      {totalPages}
                    </Button>
                  </>
                )}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="border-border"
              >
                Next
                <ChevronRight size={14} className="ml-1" />
              </Button>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
