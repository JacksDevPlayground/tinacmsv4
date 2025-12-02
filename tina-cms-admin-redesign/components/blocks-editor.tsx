"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "./ui/button"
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
  Plus,
  MoreVertical,
  Copy,
  Trash2,
  Settings,
  ChevronLeft,
  Home,
  ChevronRight,
  Type,
  ImageIcon,
  Layout,
  Mail,
  Quote,
  Video,
  Code,
  Users,
  Star,
  Grid3X3,
  Zap,
  MessageCircle,
  Calendar,
  MapPin,
} from "lucide-react"

interface Block {
  id: string
  type: string
  name: string
  icon: React.ReactNode
  description: string
  category: "content" | "media" | "layout" | "interactive"
  preview?: React.ReactNode
}

interface BlocksEditorProps {
  pageName: string
  onBack: () => void
  onEditBlock: (blockId: string, blockType: string) => void
}

export function BlocksEditor({ pageName, onBack, onEditBlock }: BlocksEditorProps) {
  const [blocks, setBlocks] = useState<Block[]>([
    {
      id: "hero-1",
      type: "hero",
      name: "Hero Section",
      icon: <Layout size={16} />,
      description: "Large banner with title, subtitle, and CTA",
      category: "layout",
      preview: (
        <div className="bg-gradient-to-r from-tina-blue/10 to-orange/10 p-4 rounded text-center">
          <h3 className="font-bold text-sm mb-1">Welcome to Our Platform</h3>
          <p className="text-xs text-muted-foreground mb-2">Build amazing experiences</p>
          <div className="w-16 h-6 bg-tina-blue/20 rounded mx-auto"></div>
        </div>
      ),
    },
    {
      id: "text-1",
      type: "text",
      name: "Rich Text",
      icon: <Type size={16} />,
      description: "Formatted text content with headings and paragraphs",
      category: "content",
      preview: (
        <div className="p-4">
          <div className="h-3 bg-foreground/80 rounded mb-2 w-3/4"></div>
          <div className="h-2 bg-muted-foreground/60 rounded mb-1 w-full"></div>
          <div className="h-2 bg-muted-foreground/60 rounded mb-1 w-5/6"></div>
          <div className="h-2 bg-muted-foreground/60 rounded w-2/3"></div>
        </div>
      ),
    },
    {
      id: "newsletter-1",
      type: "newsletter",
      name: "Newsletter CTA",
      icon: <Mail size={16} />,
      description: "Email signup form with customizable styling",
      category: "interactive",
      preview: (
        <div className="p-4 bg-orange/5 border border-orange/20 rounded">
          <div className="h-2 bg-orange/60 rounded mb-2 w-2/3"></div>
          <div className="h-2 bg-muted-foreground/40 rounded mb-2 w-full"></div>
          <div className="h-6 bg-orange/20 rounded w-20"></div>
        </div>
      ),
    },
    {
      id: "image-1",
      type: "image",
      name: "Image Gallery",
      icon: <ImageIcon size={16} />,
      description: "Responsive image gallery with lightbox",
      category: "media",
      preview: (
        <div className="p-4">
          <div className="grid grid-cols-3 gap-1">
            <div className="aspect-square bg-muted-foreground/30 rounded"></div>
            <div className="aspect-square bg-muted-foreground/30 rounded"></div>
            <div className="aspect-square bg-muted-foreground/30 rounded"></div>
          </div>
        </div>
      ),
    },
  ])

  const availableBlocks: Omit<Block, "id">[] = [
    {
      type: "hero",
      name: "Hero Section",
      icon: <Layout size={16} />,
      description: "Large banner with title, subtitle, and CTA",
      category: "layout",
    },
    {
      type: "text",
      name: "Rich Text",
      icon: <Type size={16} />,
      description: "Formatted text content",
      category: "content",
    },
    {
      type: "newsletter",
      name: "Newsletter CTA",
      icon: <Mail size={16} />,
      description: "Email signup form",
      category: "interactive",
    },
    {
      type: "image",
      name: "Image Gallery",
      icon: <ImageIcon size={16} />,
      description: "Responsive image gallery",
      category: "media",
    },
    {
      type: "testimonials",
      name: "Testimonials",
      icon: <Quote size={16} />,
      description: "Customer testimonials carousel",
      category: "content",
    },
    {
      type: "video",
      name: "Video Player",
      icon: <Video size={16} />,
      description: "Embedded video with controls",
      category: "media",
    },
    {
      type: "code",
      name: "Code Block",
      icon: <Code size={16} />,
      description: "Syntax highlighted code",
      category: "content",
    },
    {
      type: "team",
      name: "Team Grid",
      icon: <Users size={16} />,
      description: "Team member profiles",
      category: "layout",
    },
    {
      type: "features",
      name: "Feature Grid",
      icon: <Grid3X3 size={16} />,
      description: "Product features showcase",
      category: "layout",
    },
    {
      type: "pricing",
      name: "Pricing Table",
      icon: <Star size={16} />,
      description: "Subscription pricing plans",
      category: "interactive",
    },
    {
      type: "contact",
      name: "Contact Form",
      icon: <MessageCircle size={16} />,
      description: "Contact form with validation",
      category: "interactive",
    },
    {
      type: "events",
      name: "Events Calendar",
      icon: <Calendar size={16} />,
      description: "Upcoming events display",
      category: "interactive",
    },
    {
      type: "map",
      name: "Location Map",
      icon: <MapPin size={16} />,
      description: "Interactive location map",
      category: "media",
    },
    {
      type: "cta",
      name: "Call to Action",
      icon: <Zap size={16} />,
      description: "Prominent action button",
      category: "interactive",
    },
  ]

  const addBlock = (blockType: string) => {
    const blockTemplate = availableBlocks.find((b) => b.type === blockType)
    if (!blockTemplate) return

    const newBlock: Block = {
      ...blockTemplate,
      id: `${blockType}-${Date.now()}`,
      preview: getBlockPreview(blockType),
    }

    setBlocks([...blocks, newBlock])
  }

  const getBlockPreview = (type: string): React.ReactNode => {
    switch (type) {
      case "hero":
        return (
          <div className="bg-gradient-to-r from-tina-blue/10 to-orange/10 p-4 rounded text-center">
            <h3 className="font-bold text-sm mb-1">Welcome to Our Platform</h3>
            <p className="text-xs text-muted-foreground mb-2">Build amazing experiences</p>
            <div className="w-16 h-6 bg-tina-blue/20 rounded mx-auto"></div>
          </div>
        )
      case "text":
        return (
          <div className="p-4">
            <div className="h-3 bg-foreground/80 rounded mb-2 w-3/4"></div>
            <div className="h-2 bg-muted-foreground/60 rounded mb-1 w-full"></div>
            <div className="h-2 bg-muted-foreground/60 rounded mb-1 w-5/6"></div>
            <div className="h-2 bg-muted-foreground/60 rounded w-2/3"></div>
          </div>
        )
      case "newsletter":
        return (
          <div className="p-4 bg-orange/5 border border-orange/20 rounded">
            <div className="h-2 bg-orange/60 rounded mb-2 w-2/3"></div>
            <div className="h-2 bg-muted-foreground/40 rounded mb-2 w-full"></div>
            <div className="h-6 bg-orange/20 rounded w-20"></div>
          </div>
        )
      case "image":
        return (
          <div className="p-4">
            <div className="grid grid-cols-3 gap-1">
              <div className="aspect-square bg-muted-foreground/30 rounded"></div>
              <div className="aspect-square bg-muted-foreground/30 rounded"></div>
              <div className="aspect-square bg-muted-foreground/30 rounded"></div>
            </div>
          </div>
        )
      case "testimonials":
        return (
          <div className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-6 h-6 bg-muted-foreground/30 rounded-full"></div>
              <div className="h-2 bg-muted-foreground/60 rounded w-16"></div>
            </div>
            <div className="h-2 bg-muted-foreground/40 rounded mb-1 w-full"></div>
            <div className="h-2 bg-muted-foreground/40 rounded w-3/4"></div>
          </div>
        )
      case "pricing":
        return (
          <div className="p-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="border border-muted-foreground/20 rounded p-2">
                <div className="h-2 bg-muted-foreground/60 rounded mb-1 w-12"></div>
                <div className="h-3 bg-foreground/80 rounded w-8"></div>
              </div>
              <div className="border border-orange/40 bg-orange/5 rounded p-2">
                <div className="h-2 bg-orange/60 rounded mb-1 w-12"></div>
                <div className="h-3 bg-orange/80 rounded w-8"></div>
              </div>
            </div>
          </div>
        )
      default:
        return (
          <div className="p-4">
            <div className="h-3 bg-muted-foreground/40 rounded mb-2 w-2/3"></div>
            <div className="h-2 bg-muted-foreground/30 rounded w-full"></div>
          </div>
        )
    }
  }

  const duplicateBlock = (blockId: string) => {
    const block = blocks.find((b) => b.id === blockId)
    if (!block) return

    const newBlock: Block = {
      ...block,
      id: `${block.type}-${Date.now()}`,
    }

    const blockIndex = blocks.findIndex((b) => b.id === blockId)
    const newBlocks = [...blocks]
    newBlocks.splice(blockIndex + 1, 0, newBlock)
    setBlocks(newBlocks)
  }

  const deleteBlock = (blockId: string) => {
    setBlocks(blocks.filter((b) => b.id !== blockId))
  }

  const moveBlock = (blockId: string, direction: "up" | "down") => {
    const blockIndex = blocks.findIndex((b) => b.id === blockId)
    if (blockIndex === -1) return

    const newBlocks = [...blocks]
    const targetIndex = direction === "up" ? blockIndex - 1 : blockIndex + 1

    if (targetIndex >= 0 && targetIndex < blocks.length) {
      ;[newBlocks[blockIndex], newBlocks[targetIndex]] = [newBlocks[targetIndex], newBlocks[blockIndex]]
      setBlocks(newBlocks)
    }
  }

  const getCategoryColor = (category: string) => {
    switch (category) {
      case "content":
        return "bg-tina-blue/10 text-tina-blue border-tina-blue/20"
      case "media":
        return "bg-green/10 text-green border-green/20"
      case "layout":
        return "bg-orange/10 text-orange border-orange/20"
      case "interactive":
        return "bg-yellow/10 text-yellow border-yellow/20"
      default:
        return "bg-muted/10 text-muted-foreground border-muted/20"
    }
  }

  return (
    <div className="h-full bg-background flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-border">
        <div className="flex items-center gap-3 mb-4">
          <Button variant="ghost" size="sm" onClick={onBack} className="text-muted-foreground hover:text-foreground">
            <ChevronLeft size={16} className="mr-1" />
            Back
          </Button>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Home size={14} />
            <ChevronRight size={12} />
            <span>Pages</span>
            <ChevronRight size={12} />
            <span className="text-foreground font-medium">{pageName}</span>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layout size={20} className="text-primary" />
            <h1 className="text-2xl font-serif font-bold text-foreground">Page Blocks</h1>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button className="bg-primary hover:bg-primary/90 text-primary-foreground">
                <Plus size={14} className="mr-2" />
                Add Block
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <div className="p-2">
                <div className="text-xs font-medium text-muted-foreground mb-2">CONTENT</div>
                {availableBlocks
                  .filter((block) => block.category === "content")
                  .map((block) => (
                    <DropdownMenuItem
                      key={block.type}
                      onClick={() => addBlock(block.type)}
                      className="flex items-start gap-3 p-2"
                    >
                      <div className="text-muted-foreground mt-0.5">{block.icon}</div>
                      <div>
                        <div className="font-medium text-sm">{block.name}</div>
                        <div className="text-xs text-muted-foreground">{block.description}</div>
                      </div>
                    </DropdownMenuItem>
                  ))}
              </div>
              <DropdownMenuSeparator />
              <div className="p-2">
                <div className="text-xs font-medium text-muted-foreground mb-2">LAYOUT</div>
                {availableBlocks
                  .filter((block) => block.category === "layout")
                  .map((block) => (
                    <DropdownMenuItem
                      key={block.type}
                      onClick={() => addBlock(block.type)}
                      className="flex items-start gap-3 p-2"
                    >
                      <div className="text-muted-foreground mt-0.5">{block.icon}</div>
                      <div>
                        <div className="font-medium text-sm">{block.name}</div>
                        <div className="text-xs text-muted-foreground">{block.description}</div>
                      </div>
                    </DropdownMenuItem>
                  ))}
              </div>
              <DropdownMenuSeparator />
              <div className="p-2">
                <div className="text-xs font-medium text-muted-foreground mb-2">INTERACTIVE</div>
                {availableBlocks
                  .filter((block) => block.category === "interactive")
                  .map((block) => (
                    <DropdownMenuItem
                      key={block.type}
                      onClick={() => addBlock(block.type)}
                      className="flex items-start gap-3 p-2"
                    >
                      <div className="text-muted-foreground mt-0.5">{block.icon}</div>
                      <div>
                        <div className="font-medium text-sm">{block.name}</div>
                        <div className="text-xs text-muted-foreground">{block.description}</div>
                      </div>
                    </DropdownMenuItem>
                  ))}
              </div>
              <DropdownMenuSeparator />
              <div className="p-2">
                <div className="text-xs font-medium text-muted-foreground mb-2">MEDIA</div>
                {availableBlocks
                  .filter((block) => block.category === "media")
                  .map((block) => (
                    <DropdownMenuItem
                      key={block.type}
                      onClick={() => addBlock(block.type)}
                      className="flex items-start gap-3 p-2"
                    >
                      <div className="text-muted-foreground mt-0.5">{block.icon}</div>
                      <div>
                        <div className="font-medium text-sm">{block.name}</div>
                        <div className="text-xs text-muted-foreground">{block.description}</div>
                      </div>
                    </DropdownMenuItem>
                  ))}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Blocks List */}
      <ScrollArea className="flex-1">
        <div className="p-6">
          {blocks.length === 0 ? (
            <div className="text-center py-12">
              <Layout size={48} className="mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium text-foreground mb-2">No blocks yet</h3>
              <p className="text-muted-foreground mb-4">Start building your page by adding some blocks</p>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button className="bg-primary hover:bg-primary/90 text-primary-foreground">
                    <Plus size={14} className="mr-2" />
                    Add Your First Block
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" className="w-64">
                  {availableBlocks.slice(0, 6).map((block) => (
                    <DropdownMenuItem
                      key={block.type}
                      onClick={() => addBlock(block.type)}
                      className="flex items-start gap-3 p-2"
                    >
                      <div className="text-muted-foreground mt-0.5">{block.icon}</div>
                      <div>
                        <div className="font-medium text-sm">{block.name}</div>
                        <div className="text-xs text-muted-foreground">{block.description}</div>
                      </div>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <div className="relative">
              {/* Page Structure Header */}
              <div className="flex items-center gap-2 mb-6 pb-3 border-b border-border">
                <div className="w-3 h-3 rounded-full bg-green"></div>
                <span className="text-sm font-medium text-foreground">Page Structure</span>
                <span className="text-xs text-muted-foreground">({blocks.length} blocks)</span>
              </div>

              {/* Connected Block Structure */}
              <div className="relative">
                {/* Vertical connection line */}
                <div className="absolute left-6 top-0 bottom-0 w-px bg-border"></div>

                <div className="space-y-0">
                  {blocks.map((block, index) => (
                    <div key={block.id} className="relative group">
                      {/* Connection node */}
                      <div className="absolute left-4 top-6 w-5 h-5 bg-background border-2 border-border rounded-full flex items-center justify-center group-hover:border-primary transition-colors z-10">
                        <div className="w-2 h-2 bg-muted-foreground rounded-full group-hover:bg-primary transition-colors"></div>
                      </div>

                      {/* Block Content */}
                      <div className="ml-12 mb-4 cursor-pointer" onClick={() => onEditBlock(block.id, block.type)}>
                        {/* Block Header */}
                        <div className="flex items-center justify-between mb-2 group-hover:bg-muted/30 p-2 rounded-lg transition-colors">
                          <div className="flex items-center gap-3">
                            <div className="text-muted-foreground group-hover:text-primary transition-colors">
                              {block.icon}
                            </div>
                            <div>
                              <h3 className="font-medium text-foreground group-hover:text-primary transition-colors text-sm">
                                {block.name}
                              </h3>
                              <p className="text-xs text-muted-foreground">{block.description}</p>
                            </div>
                            <Badge variant="outline" className={`text-xs ${getCategoryColor(block.category)}`}>
                              {block.category}
                            </Badge>
                          </div>

                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            {/* Move buttons */}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                              onClick={(e) => {
                                e.stopPropagation()
                                moveBlock(block.id, "up")
                              }}
                              disabled={index === 0}
                            >
                              ↑
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                              onClick={(e) => {
                                e.stopPropagation()
                                moveBlock(block.id, "down")
                              }}
                              disabled={index === blocks.length - 1}
                            >
                              ↓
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
                                <DropdownMenuItem
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    onEditBlock(block.id, block.type)
                                  }}
                                >
                                  <Settings size={12} className="mr-2" />
                                  Edit Block
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    duplicateBlock(block.id)
                                  }}
                                >
                                  <Copy size={12} className="mr-2" />
                                  Duplicate
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    deleteBlock(block.id)
                                  }}
                                >
                                  <Trash2 size={12} className="mr-2" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>

                        {/* Block Preview - Integrated into page flow */}
                        <div className="bg-background border border-border rounded-lg overflow-hidden shadow-sm group-hover:shadow-md transition-shadow">
                          {block.preview}
                        </div>
                      </div>

                      {/* Add block between sections */}
                      {index < blocks.length - 1 && (
                        <div className="relative ml-12 mb-4">
                          <div className="flex justify-center">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0 rounded-full border-2 border-dashed border-muted-foreground/30 bg-background hover:border-primary hover:bg-primary/5 text-muted-foreground hover:text-primary opacity-0 group-hover:opacity-100 transition-all"
                                >
                                  <Plus size={12} />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="center" className="w-64">
                                {availableBlocks.slice(0, 6).map((availableBlock) => (
                                  <DropdownMenuItem
                                    key={availableBlock.type}
                                    onClick={() => {
                                      const blockTemplate = availableBlocks.find((b) => b.type === availableBlock.type)
                                      if (!blockTemplate) return

                                      const newBlock: Block = {
                                        ...blockTemplate,
                                        id: `${availableBlock.type}-${Date.now()}`,
                                        preview: getBlockPreview(availableBlock.type),
                                      }

                                      const newBlocks = [...blocks]
                                      newBlocks.splice(index + 1, 0, newBlock)
                                      setBlocks(newBlocks)
                                    }}
                                    className="flex items-start gap-3 p-2"
                                  >
                                    <div className="text-muted-foreground mt-0.5">{availableBlock.icon}</div>
                                    <div>
                                      <div className="font-medium text-sm">{availableBlock.name}</div>
                                      <div className="text-xs text-muted-foreground">{availableBlock.description}</div>
                                    </div>
                                  </DropdownMenuItem>
                                ))}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Add Block at End */}
                <div className="relative ml-12 mt-6">
                  <div className="absolute left-[-26px] top-3 w-5 h-5 bg-background border-2 border-dashed border-muted-foreground/30 rounded-full flex items-center justify-center">
                    <Plus size={10} className="text-muted-foreground" />
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full border-dashed border-2 border-muted-foreground/30 bg-transparent hover:border-primary hover:bg-primary/5 text-muted-foreground hover:text-primary"
                      >
                        <Plus size={14} className="mr-2" />
                        Add Block to End
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="center" className="w-64">
                      {availableBlocks.slice(0, 8).map((block) => (
                        <DropdownMenuItem
                          key={block.type}
                          onClick={() => addBlock(block.type)}
                          className="flex items-start gap-3 p-2"
                        >
                          <div className="text-muted-foreground mt-0.5">{block.icon}</div>
                          <div>
                            <div className="font-medium text-sm">{block.name}</div>
                            <div className="text-xs text-muted-foreground">{block.description}</div>
                          </div>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
