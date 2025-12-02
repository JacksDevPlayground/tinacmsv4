"use client"

import type React from "react"
import { useState } from "react"
import { Button } from "./ui/button"
import { Badge } from "./ui/badge"
import { ScrollArea } from "./ui/scroll-area"
import { Input } from "./ui/input"
import {
  FileText,
  ImageIcon,
  Users,
  Search,
  Plus,
  Home,
  Calendar,
  Settings,
  Folder,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"

interface Collection {
  id: string
  name: string
  icon: React.ReactNode
  count: number
  category: "content" | "media" | "system"
}

interface CollectionsSidebarProps {
  isCollapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  onCollectionSelect?: (collectionId: string, collectionName: string) => void
}

export function CollectionsSidebar({
  isCollapsed = false,
  onCollapsedChange,
  onCollectionSelect,
}: CollectionsSidebarProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [activeCollection, setActiveCollection] = useState("posts")

  const collections: Collection[] = [
    // Content Collections
    { id: "posts", name: "Blog Posts", icon: <FileText size={16} />, count: 12, category: "content" },
    { id: "pages", name: "Pages", icon: <Home size={16} />, count: 8, category: "content" },
    { id: "events", name: "Events", icon: <Calendar size={16} />, count: 3, category: "content" },
    { id: "authors", name: "Authors", icon: <Users size={16} />, count: 5, category: "content" },

    // Media Collections
    { id: "media", name: "Used Media", icon: <ImageIcon size={16} />, count: 45, category: "media" },
    { id: "gallery", name: "Media Manager", icon: <Folder size={16} />, count: 12, category: "media" },
  ]

  const filteredCollections = collections.filter((collection) =>
    collection.name.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  const groupedCollections = {
    content: filteredCollections.filter((c) => c.category === "content"),
    media: filteredCollections.filter((c) => c.category === "media"),
  }

  return (
    <div
      className={`h-full bg-sidebar border-r border-sidebar-border flex flex-col transition-all duration-200 ${
        isCollapsed ? "flex-shrink-0" : "w-64"
      }`}
      style={{
        ...(isCollapsed ? {} : { minWidth: "256px", maxWidth: "256px" }),
      }}
    >
      {/* Header */}
      <div className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 bg-gradient-to-br from-orange to-orange-dark rounded-lg flex items-center justify-center shadow-sm bg-orange-500">
            <span className="text-white font-bold text-sm font-serif">T</span>
          </div>
          {!isCollapsed && <span className="font-serif font-semibold text-sidebar-foreground text-lg">TinaCMS</span>}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onCollapsedChange?.(!isCollapsed)}
            className="ml-auto h-6 w-6 p-0 text-muted-foreground hover:text-sidebar-foreground"
          >
            {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </Button>
        </div>

        {/* Search */}
        {!isCollapsed && (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={14} />
            <Input
              placeholder="Search collections..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 border-sidebar-border text-sm bg-slate-100"
            />
          </div>
        )}
      </div>

      <ScrollArea className="flex-1">
        <div className={`${isCollapsed ? "p-2 space-y-2" : "p-4 space-y-6"}`}>
          {/* Content Collections */}
          <div>
            {!isCollapsed && (
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-serif font-medium text-muted-foreground uppercase tracking-wider">
                  Content
                </h3>
                <Button size="sm" variant="ghost" className="h-5 w-5 p-0 text-muted-foreground hover:text-orange">
                  <Plus size={10} />
                </Button>
              </div>
            )}
            <div className="space-y-1">
              {groupedCollections.content.map((collection) => (
                <button
                  key={collection.id}
                  onClick={() => {
                    setActiveCollection(collection.id)
                    onCollectionSelect?.(collection.id, collection.name)
                  }}
                  className={`w-full flex items-center gap-3 p-2 rounded-lg transition-colors ${
                    activeCollection === collection.id
                      ? "bg-orange/10 text-orange border border-orange/20"
                      : "hover:bg-sidebar-accent/40 text-sidebar-foreground"
                  }`}
                  title={isCollapsed ? collection.name : undefined}
                >
                  <div className={`${activeCollection === collection.id ? "text-orange" : "text-muted-foreground"}`}>
                    {collection.icon}
                  </div>
                  {!isCollapsed && (
                    <>
                      <span className="text-sm flex-1 text-left">{collection.name}</span>
                      <Badge
                        variant="secondary"
                        className={`text-xs h-5 px-2 font-medium ${
                          activeCollection === collection.id
                            ? "bg-orange/20 text-orange border border-orange/30"
                            : "bg-muted/60 text-muted-foreground border border-muted"
                        }`}
                      >
                        {collection.count}
                      </Badge>
                    </>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Assets Collections */}
          <div>
            {!isCollapsed && (
              <h3 className="text-xs font-serif font-medium text-muted-foreground uppercase tracking-wider mb-3">
                Assets
              </h3>
            )}
            <div className="space-y-1">
              {groupedCollections.media.map((collection) => (
                <button
                  key={collection.id}
                  onClick={() => {
                    setActiveCollection(collection.id)
                    onCollectionSelect?.(collection.id, collection.name)
                  }}
                  className={`w-full flex items-center gap-3 p-2 rounded-lg transition-colors ${
                    activeCollection === collection.id
                      ? "bg-orange/10 text-orange border border-orange/20"
                      : "hover:bg-sidebar-accent/40 text-sidebar-foreground"
                  }`}
                  title={isCollapsed ? collection.name : undefined}
                >
                  <div className={`${activeCollection === collection.id ? "text-orange" : "text-muted-foreground"}`}>
                    {collection.icon}
                  </div>
                  {!isCollapsed && (
                    <>
                      <span className="text-sm flex-1 text-left">{collection.name}</span>
                      <Badge
                        variant="secondary"
                        className={`text-xs h-5 px-2 font-medium ${
                          activeCollection === collection.id
                            ? "bg-orange/20 text-orange border border-orange/30"
                            : "bg-muted/60 text-muted-foreground border border-muted"
                        }`}
                      >
                        {collection.count}
                      </Badge>
                    </>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="p-4 border-t border-sidebar-border">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-muted-foreground hover:text-sidebar-foreground hover:bg-sidebar-accent/40"
          title={isCollapsed ? "Settings" : undefined}
        >
          <Settings size={14} className={isCollapsed ? "" : "mr-2"} />
          {!isCollapsed && "Settings"}
        </Button>
      </div>
    </div>
  )
}
