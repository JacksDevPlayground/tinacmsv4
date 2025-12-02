"use client"

import React from "react"

import { useState } from "react"
import { TinaCMSSidebar } from "./tinacms-sidebar"
import { CollectionsSidebar } from "./collections-sidebar"
import { CollectionList } from "./collection-list"
import { BlocksEditor } from "./blocks-editor"
import { Button } from "./ui/button"
import { PanelLeftClose, PanelLeftOpen, Menu, Maximize2, Minimize2 } from "lucide-react"

export function TinaCMSInterface() {
  const [contentSidebarOpen, setContentSidebarOpen] = useState(true)
  const [collectionsSidebarOpen, setCollectionsSidebarOpen] = useState(true)
  const [collectionsSidebarCollapsed, setCollectionsSidebarCollapsed] = useState(false)
  const [contentSidebarWidth, setContentSidebarWidth] = useState(400)
  const [isResizing, setIsResizing] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [currentView, setCurrentView] = useState<"collections" | "list" | "edit" | "blocks">("collections")
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null)
  const [selectedPost, setSelectedPost] = useState<string | null>(null)
  const [selectedPage, setSelectedPage] = useState<string | null>(null)
  const [editingBlock, setEditingBlock] = useState<{ id: string; type: string } | null>(null)

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsResizing(true)
    e.preventDefault()
  }

  const handleMouseMove = (e: MouseEvent) => {
    if (!isResizing) return
    const collectionsSidebarWidth = collectionsSidebarOpen ? (collectionsSidebarCollapsed ? 64 : 240) : 0
    const newWidth = Math.max(300, Math.min(600, e.clientX - collectionsSidebarWidth))
    setContentSidebarWidth(newWidth)
  }

  const handleMouseUp = () => {
    setIsResizing(false)
  }

  const handleCollectionSelect = (collectionId: string, collectionName: string) => {
    setSelectedCollection(collectionName)
    setCurrentView("list")
  }

  const handlePostSelect = (postId: string) => {
    setSelectedPost(postId)
    if (selectedCollection === "Pages") {
      setSelectedPage(postId)
      setCurrentView("blocks")
    } else {
      setCurrentView("edit")
    }
  }

  const handleEditBlock = (blockId: string, blockType: string) => {
    setEditingBlock({ id: blockId, type: blockType })
    setCurrentView("edit")
  }

  const handleBackToCollections = () => {
    setCurrentView("collections")
    setSelectedCollection(null)
    setSelectedPost(null)
    setSelectedPage(null)
    setEditingBlock(null)
  }

  const handleBackToList = () => {
    setCurrentView("list")
    setSelectedPost(null)
    setSelectedPage(null)
    setEditingBlock(null)
  }

  const handleBackToBlocks = () => {
    setCurrentView("blocks")
    setEditingBlock(null)
  }

  React.useEffect(() => {
    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove)
      document.addEventListener("mouseup", handleMouseUp)
      return () => {
        document.removeEventListener("mousemove", handleMouseMove)
        document.removeEventListener("mouseup", handleMouseUp)
      }
    }
  }, [isResizing, collectionsSidebarOpen, collectionsSidebarCollapsed])

  const getBreadcrumbs = () => {
    const breadcrumbs = ["Collections"]
    if (selectedCollection) {
      breadcrumbs.push(selectedCollection)
    }
    if (selectedPost && (currentView === "edit" || currentView === "blocks")) {
      breadcrumbs.push("Getting Started with TinaCMS")
    }
    if (editingBlock && currentView === "edit") {
      breadcrumbs.push(editingBlock.type)
    }
    return breadcrumbs
  }

  return (
    <div className="flex h-screen bg-slate-200">
      <div
        className={`transition-all duration-300 ${
          collectionsSidebarOpen ? (collectionsSidebarCollapsed ? "w-16" : "w-60") : "w-0"
        } overflow-hidden border-r border-sidebar-border`}
      >
        <CollectionsSidebar
          isCollapsed={collectionsSidebarCollapsed}
          onCollapsedChange={setCollectionsSidebarCollapsed}
          onCollectionSelect={handleCollectionSelect}
        />
      </div>

      <div
        className={`transition-all duration-300 ${contentSidebarOpen ? "" : "w-0"} overflow-hidden relative border-r border-sidebar-border`}
        style={{ width: contentSidebarOpen ? (isFullscreen ? "100%" : `${contentSidebarWidth}px`) : "0px" }}
      >
        {contentSidebarOpen && (currentView === "edit" || currentView === "blocks") && (
          <div className="absolute top-4 right-4 z-10">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="text-muted-foreground hover:text-foreground bg-white/80 backdrop-blur-sm border border-border/50"
            >
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </Button>
          </div>
        )}

        {currentView === "collections" && (
          <div className="p-6 h-full flex flex-col items-center justify-center text-center bg-white">
            <div className="max-w-sm space-y-4">
              <div className="w-16 h-16 bg-orange/10 rounded-full flex items-center justify-center mx-auto">
                <svg className="w-8 h-8 text-orange" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-serif font-semibold text-foreground">Visual Editing</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Connect your collections to enable visual editing. Navigate to a page in the preview to automatically
                load the corresponding content for editing.
              </p>
              <div className="pt-2">
                <Button variant="outline" size="sm" className="text-xs bg-transparent">
                  Learn More
                </Button>
              </div>
            </div>
          </div>
        )}
        {currentView === "edit" && (
          <TinaCMSSidebar onBack={editingBlock ? handleBackToBlocks : handleBackToList} editingBlock={editingBlock} />
        )}
        {currentView === "list" && selectedCollection && (
          <CollectionList
            collectionName={selectedCollection}
            onSelectPost={handlePostSelect}
            onBack={handleBackToCollections}
          />
        )}
        {currentView === "blocks" && selectedPage && (
          <BlocksEditor
            pageName="Getting Started with TinaCMS"
            onBack={handleBackToList}
            onEditBlock={handleEditBlock}
          />
        )}

        {contentSidebarOpen && !isFullscreen && (
          <div
            className="absolute top-0 right-0 w-1 h-full cursor-col-resize bg-transparent hover:bg-orange/20 transition-colors"
            onMouseDown={handleMouseDown}
          />
        )}
      </div>

      {!isFullscreen && (
        <div className="flex-1 flex flex-col">
          <div className="h-12 bg-card border-b border-sidebar-border flex items-center px-4 gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCollectionsSidebarOpen(!collectionsSidebarOpen)}
              className="text-muted-foreground hover:text-foreground"
            >
              <Menu size={16} />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setContentSidebarOpen(!contentSidebarOpen)}
              className="text-muted-foreground hover:text-foreground"
            >
              {contentSidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
            </Button>

            <div className="flex items-center gap-2 text-sm">
              {getBreadcrumbs().map((crumb, index) => (
                <React.Fragment key={crumb}>
                  {index > 0 && <span className="text-muted-foreground">/</span>}
                  <span
                    className={
                      index === getBreadcrumbs().length - 1 ? "text-foreground font-medium" : "text-muted-foreground"
                    }
                  >
                    {crumb}
                  </span>
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="flex-1 bg-muted p-4">
            <div className="w-full h-full bg-white rounded-lg shadow-sm border border-border overflow-hidden">
              <iframe src="https://example.com" className="w-full h-full" title="Website Preview" />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
