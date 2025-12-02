"use client"
import { useState, useEffect } from "react"
import { Button } from "./ui/button"
import { Card } from "./ui/card"
import { Input } from "./ui/input"
import { Label } from "./ui/label"
import { Textarea } from "./ui/textarea"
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
  Save,
  Trash2,
  Plus,
  Calendar,
  User,
  Tag,
  ImageIcon,
  FileText,
  ChevronRight,
  Home,
  MoreVertical,
  Copy,
  Archive,
  Eye,
  RotateCcw,
  ChevronLeft,
  Settings,
  Mail,
} from "lucide-react"

export function TinaCMSSidebar({
  onBack,
  editingBlock,
}: { onBack?: () => void; editingBlock?: { id: string; type: string } | null }) {
  const [activeTab, setActiveTab] = useState<"content" | "meta" | "media">("content")
  const [formState, setFormState] = useState<"clean" | "current-changed" | "other-changed">("clean")
  const [hasCurrentFormChanges, setHasCurrentFormChanges] = useState(false)
  const [hasOtherFormChanges, setHasOtherFormChanges] = useState(false)
  const [currentView, setCurrentView] = useState<"main" | "component">("main")
  const [editingComponent, setEditingComponent] = useState<string | null>(null)

  useEffect(() => {
    if (hasCurrentFormChanges) {
      setFormState("current-changed")
    } else if (hasOtherFormChanges) {
      setFormState("other-changed")
    } else {
      setFormState("clean")
    }
  }, [hasCurrentFormChanges, hasOtherFormChanges])

  const navigateToComponent = (componentType: string) => {
    setCurrentView("component")
    setEditingComponent(componentType)
  }

  const navigateBack = () => {
    setCurrentView("main")
    setEditingComponent(null)
  }

  const FormStateIndicator = () => {
    const getStateColor = () => {
      switch (formState) {
        case "clean":
          return "bg-green-500"
        case "other-changed":
          return "bg-tina-blue"
        case "current-changed":
          return "bg-red-500"
        default:
          return "bg-gray-500"
      }
    }

    const getStateTitle = () => {
      switch (formState) {
        case "clean":
          return "No changes"
        case "other-changed":
          return "Changes in other forms"
        case "current-changed":
          return "Changes in current form"
        default:
          return "Unknown state"
      }
    }

    return <div className={`w-2 h-2 rounded-full ${getStateColor()}`} title={getStateTitle()} />
  }

  return (
    <div className="h-full bg-sidebar flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2 mb-3 text-sm text-muted-foreground">
          <button
            className="flex items-center gap-1 hover:text-sidebar-foreground transition-colors"
            onClick={() => {
              if (currentView === "component") {
                navigateBack()
              }
            }}
          >
            <Home size={14} />
          </button>
          <ChevronRight size={12} />
          <button
            className="hover:text-sidebar-foreground transition-colors"
            onClick={() => {
              if (currentView === "component") {
                navigateBack()
              }
            }}
          >
            Blog Posts
          </button>
          <ChevronRight size={12} />
          <button
            className={`hover:text-sidebar-foreground transition-colors ${currentView === "main" ? "text-sidebar-foreground font-medium" : ""}`}
            onClick={() => {
              if (currentView === "component") {
                navigateBack()
              }
            }}
          >
            Getting Started with TinaCMS
          </button>
          {currentView === "component" && (
            <>
              <ChevronRight size={12} />
              <span className="text-sidebar-foreground font-medium">{editingComponent}</span>
            </>
          )}
          {editingBlock && (
            <>
              <ChevronRight size={12} />
              <span className="text-sidebar-foreground font-medium">{editingBlock.type}</span>
            </>
          )}
        </div>

        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            {currentView === "component" ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={navigateBack}
                className="h-8 w-8 p-0 text-muted-foreground hover:text-sidebar-foreground mr-2"
              >
                <ChevronLeft size={16} />
              </Button>
            ) : onBack ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={onBack}
                className="h-8 w-8 p-0 text-muted-foreground hover:text-sidebar-foreground mr-2"
              >
                <ChevronLeft size={16} />
              </Button>
            ) : null}
            <h2 className="text-lg font-serif font-semibold text-sidebar-foreground">
              {currentView === "main"
                ? editingBlock
                  ? `Edit ${editingBlock.type}`
                  : "Edit Content"
                : `Edit ${editingComponent}`}
            </h2>
            <FormStateIndicator />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="sm"
                variant="ghost"
                className="h-8 w-8 p-0 text-muted-foreground hover:text-sidebar-foreground"
              >
                <MoreVertical size={14} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem className="text-muted-foreground">
                <Eye size={14} className="mr-2" />
                Preview
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-muted-foreground">
                <Copy size={14} className="mr-2" />
                Duplicate Content
              </DropdownMenuItem>
              <DropdownMenuItem className="text-muted-foreground">
                <Archive size={14} className="mr-2" />
                Archive
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-red-500 focus:text-red-500">
                <Trash2 size={14} className="mr-2" />
                Delete Content
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Content Type Tabs - Only show in main view */}
        {currentView === "main" && (
          <div className="flex gap-1 p-1 rounded-lg bg-slate-100">
            {[
              { id: "content", label: "Content", icon: <FileText size={14} /> },
              { id: "meta", label: "Meta", icon: <Tag size={14} /> },
              { id: "media", label: "Media", icon: <ImageIcon size={14} /> },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? "bg-white text-sidebar-foreground shadow-sm"
                    : "text-muted-foreground hover:text-sidebar-foreground"
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Content Editor */}
      <ScrollArea className="flex-1">
        <div className="p-4 space-y-6">
          {currentView === "component" && editingComponent === "Newsletter CTA" && (
            <Card className="p-4 bg-card/50 border-sidebar-border">
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <Mail size={16} className="text-orange" />
                  <span className="text-sm font-medium text-sidebar-foreground">Newsletter CTA Component</span>
                </div>

                <div>
                  <Label htmlFor="cta-headline" className="text-sm font-medium text-sidebar-foreground">
                    Headline
                  </Label>
                  <Input
                    id="cta-headline"
                    defaultValue="Sign up for our newsletter to stay up to date"
                    className="mt-2 bg-background border-sidebar-border"
                    onChange={() => setHasCurrentFormChanges(true)}
                  />
                </div>

                <div>
                  <Label htmlFor="cta-description" className="text-sm font-medium text-sidebar-foreground">
                    Description
                  </Label>
                  <Textarea
                    id="cta-description"
                    defaultValue="Get the latest updates, tutorials, and insights delivered directly to your inbox."
                    className="mt-2 bg-background border-sidebar-border resize-none"
                    rows={3}
                    onChange={() => setHasCurrentFormChanges(true)}
                  />
                </div>

                <div>
                  <Label htmlFor="cta-form" className="text-sm font-medium text-sidebar-foreground">
                    Connected Form
                  </Label>
                  <select
                    id="cta-form"
                    className="mt-2 w-full px-3 py-2 bg-background border border-sidebar-border rounded-md text-sm"
                    defaultValue="newsletter-signup"
                    onChange={() => setHasCurrentFormChanges(true)}
                  >
                    <option value="newsletter-signup">Newsletter Signup</option>
                    <option value="contact-form">Contact Form</option>
                    <option value="feedback-form">Feedback Form</option>
                    <option value="waitlist">Waitlist</option>
                  </select>
                </div>

                <div>
                  <Label htmlFor="cta-button-text" className="text-sm font-medium text-sidebar-foreground">
                    Button Text
                  </Label>
                  <Input
                    id="cta-button-text"
                    defaultValue="Subscribe Now"
                    className="mt-2 bg-background border-sidebar-border"
                    onChange={() => setHasCurrentFormChanges(true)}
                  />
                </div>

                <div>
                  <Label htmlFor="cta-style" className="text-sm font-medium text-sidebar-foreground">
                    Style
                  </Label>
                  <select
                    id="cta-style"
                    className="mt-2 w-full px-3 py-2 bg-background border border-sidebar-border rounded-md text-sm"
                    defaultValue="default"
                    onChange={() => setHasCurrentFormChanges(true)}
                  >
                    <option value="default">Default</option>
                    <option value="minimal">Minimal</option>
                    <option value="bold">Bold</option>
                    <option value="gradient">Gradient</option>
                  </select>
                </div>

                <div className="flex items-center space-x-2">
                  <input type="checkbox" id="cta-show-image" className="rounded border-sidebar-border" />
                  <Label htmlFor="cta-show-image" className="text-sm font-medium text-sidebar-foreground">
                    Show background image
                  </Label>
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="cta-required-email"
                    defaultChecked
                    className="rounded border-sidebar-border"
                  />
                  <Label htmlFor="cta-required-email" className="text-sm font-medium text-sidebar-foreground">
                    Email field required
                  </Label>
                </div>
              </div>
            </Card>
          )}

          {currentView === "main" && activeTab === "content" && (
            <>
              {/* Basic Content Fields */}
              <Card className="p-4 bg-card/50 border-sidebar-border">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="title" className="text-sm font-medium text-sidebar-foreground">
                      Title
                    </Label>
                    <Input
                      id="title"
                      defaultValue="Getting Started with TinaCMS"
                      className="mt-2 bg-background border-sidebar-border"
                      onChange={() => setHasCurrentFormChanges(true)}
                    />
                  </div>

                  <div>
                    <Label htmlFor="slug" className="text-sm font-medium text-sidebar-foreground">
                      Slug
                    </Label>
                    <Input
                      id="slug"
                      defaultValue="getting-started-with-tinacms"
                      className="mt-2 bg-background border-sidebar-border font-mono text-sm"
                      onChange={() => setHasCurrentFormChanges(true)}
                    />
                  </div>

                  <div>
                    <Label htmlFor="excerpt" className="text-sm font-medium text-sidebar-foreground">
                      Excerpt
                    </Label>
                    <Textarea
                      id="excerpt"
                      defaultValue="Learn how to get started with TinaCMS and build amazing content management experiences."
                      className="mt-2 bg-background border-sidebar-border resize-none"
                      rows={4}
                      onChange={() => setHasCurrentFormChanges(true)}
                    />
                  </div>

                  {/* Additional Content Fields */}
                  <div>
                    <Label htmlFor="category" className="text-sm font-medium text-sidebar-foreground">
                      Category
                    </Label>
                    <select
                      id="category"
                      className="mt-2 w-full px-3 py-2 bg-background border border-sidebar-border rounded-md text-sm"
                      defaultValue="tutorial"
                      onChange={() => setHasCurrentFormChanges(true)}
                    >
                      <option value="tutorial">Tutorial</option>
                      <option value="guide">Guide</option>
                      <option value="news">News</option>
                      <option value="announcement">Announcement</option>
                    </select>
                  </div>

                  <div>
                    <Label htmlFor="tags" className="text-sm font-medium text-sidebar-foreground">
                      Tags
                    </Label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Badge variant="secondary" className="bg-muted/60 text-muted-foreground">
                        tinacms
                      </Badge>
                      <Badge variant="secondary" className="bg-muted/60 text-muted-foreground">
                        cms
                      </Badge>
                      <Badge variant="secondary" className="bg-muted/60 text-muted-foreground">
                        tutorial
                      </Badge>
                      <Button size="sm" variant="ghost" className="h-6 px-2 text-muted-foreground">
                        <Plus size={12} />
                      </Button>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="readingTime" className="text-sm font-medium text-sidebar-foreground">
                      Reading Time (minutes)
                    </Label>
                    <Input
                      id="readingTime"
                      type="number"
                      defaultValue="5"
                      className="mt-2 bg-background border-sidebar-border"
                      min="1"
                      max="60"
                      onChange={() => setHasCurrentFormChanges(true)}
                    />
                  </div>

                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="featured" defaultChecked className="rounded border-sidebar-border" />
                    <Label htmlFor="featured" className="text-sm font-medium text-sidebar-foreground">
                      Featured Article
                    </Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="allowComments"
                      defaultChecked
                      className="rounded border-sidebar-border"
                    />
                    <Label htmlFor="allowComments" className="text-sm font-medium text-sidebar-foreground">
                      Allow Comments
                    </Label>
                  </div>
                </div>
              </Card>

              {/* Rich Content Editor */}
              <Card className="p-4 bg-card/50 border-sidebar-border">
                <div className="flex items-center justify-between mb-2">
                  <Label className="text-sm font-medium text-sidebar-foreground">Content</Label>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs border-sidebar-border bg-transparent"
                      >
                        <Plus size={14} className="mr-1" />
                        Add Component
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuItem
                        className="text-muted-foreground"
                        onClick={() => navigateToComponent("Newsletter CTA")}
                      >
                        <FileText size={14} className="mr-2" />
                        Newsletter CTA
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-muted-foreground">
                        <ImageIcon size={14} className="mr-2" />
                        Image Gallery
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-muted-foreground">
                        <User size={14} className="mr-2" />
                        Author Bio
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-muted-foreground">
                        <Tag size={14} className="mr-2" />
                        Code Block
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {/* Rich Text Content */}
                <div className="mt-2 min-h-[400px] bg-background border border-sidebar-border rounded-md overflow-hidden">
                  <div className="p-4 space-y-4">
                    {/* Editable Heading */}
                    <div className="group relative">
                      <h1
                        className="text-2xl font-bold text-foreground leading-tight focus:outline-none focus:ring-2 focus:ring-tina-blue/20 rounded px-1 -mx-1"
                        contentEditable
                        suppressContentEditableWarning={true}
                        onInput={() => setHasCurrentFormChanges(true)}
                      >
                        Introducing the New Rich Text Editor for TinaCMS
                      </h1>
                    </div>

                    {/* Editable Paragraph */}
                    <div className="group relative">
                      <p
                        className="text-muted-foreground leading-relaxed focus:outline-none focus:ring-2 focus:ring-tina-blue/20 rounded px-1 -mx-1"
                        contentEditable
                        suppressContentEditableWarning={true}
                        onInput={() => setHasCurrentFormChanges(true)}
                      >
                        Over the next few months, we'll be undergoing an overhaul of the rich text editor to make the
                        experience of creating powerful, rich content more performant and intuitive for both developers
                        and editors. This will involve an evaluation of which editor to build upon, improve the
                        extensibility of the editor with blocks and custom elements, improving the user experience and
                        adding interactive features, and exploring ways to introduce AI capabilities for content
                        editing.
                      </p>
                    </div>

                    <div className="group relative border border-dashed border-orange/30 bg-orange/5 rounded-lg p-4 hover:border-orange/50 transition-colors">
                      {/* Component Header */}
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-orange rounded-full"></div>
                          <span className="text-xs font-medium text-orange bg-orange/10 px-2 py-1 rounded">
                            Newsletter CTA
                          </span>
                        </div>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                          >
                            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="cursor-move">
                              <circle cx="2" cy="2" r="1" fill="currentColor" />
                              <circle cx="6" cy="2" r="1" fill="currentColor" />
                              <circle cx="10" cy="2" r="1" fill="currentColor" />
                              <circle cx="2" cy="6" r="1" fill="currentColor" />
                              <circle cx="6" cy="6" r="1" fill="currentColor" />
                              <circle cx="10" cy="6" r="1" fill="currentColor" />
                              <circle cx="2" cy="10" r="1" fill="currentColor" />
                              <circle cx="6" cy="10" r="1" fill="currentColor" />
                              <circle cx="10" cy="10" r="1" fill="currentColor" />
                            </svg>
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                              >
                                <MoreVertical size={12} />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-32">
                              <DropdownMenuItem className="text-xs">
                                <Copy size={10} className="mr-2" />
                                Duplicate
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-xs text-red-500">
                                <Trash2 size={10} className="mr-2" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>

                      {/* Component Preview */}
                      <div className="space-y-3">
                        <div className="text-sm font-medium text-foreground">
                          Sign up for our newsletter to stay up to date
                        </div>
                        <div className="text-xs text-muted-foreground">Connected to: Newsletter Signup Form</div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs border-orange bg-orange/10 text-orange hover:bg-orange/20"
                          onClick={() => navigateToComponent("Newsletter CTA")}
                        >
                          <Settings size={12} className="mr-1" />
                          Edit Component
                        </Button>
                      </div>
                    </div>

                    {/* More Editable Content */}
                    <div className="group relative">
                      <h2
                        className="text-xl font-semibold text-foreground mt-6 mb-2 focus:outline-none focus:ring-2 focus:ring-tina-blue/20 rounded px-1 -mx-1"
                        contentEditable
                        suppressContentEditableWarning={true}
                        onInput={() => setHasCurrentFormChanges(true)}
                      >
                        Key Features
                      </h2>
                    </div>

                    <div className="group relative">
                      <ul className="space-y-2 text-muted-foreground">
                        <li
                          className="focus:outline-none focus:ring-2 focus:ring-tina-blue/20 rounded px-1 -mx-1"
                          contentEditable
                          suppressContentEditableWarning={true}
                          onInput={() => setHasCurrentFormChanges(true)}
                        >
                          • Drag and drop custom components
                        </li>
                        <li
                          className="focus:outline-none focus:ring-2 focus:ring-tina-blue/20 rounded px-1 -mx-1"
                          contentEditable
                          suppressContentEditableWarning={true}
                          onInput={() => setHasCurrentFormChanges(true)}
                        >
                          • Inline editing of component properties
                        </li>
                        <li
                          className="focus:outline-none focus:ring-2 focus:ring-tina-blue/20 rounded px-1 -mx-1"
                          contentEditable
                          suppressContentEditableWarning={true}
                          onInput={() => setHasCurrentFormChanges(true)}
                        >
                          • Real-time preview and validation
                        </li>
                      </ul>
                    </div>

                    {/* Add Component Button */}
                    <div className="flex justify-center pt-4">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-dashed border-2 border-muted-foreground/30 bg-transparent hover:border-tina-blue hover:bg-tina-blue/5 text-muted-foreground hover:text-tina-blue"
                          >
                            <Plus size={14} className="mr-2" />
                            Add Component
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="center" className="w-48">
                          <DropdownMenuItem
                            className="text-muted-foreground"
                            onClick={() => navigateToComponent("Newsletter CTA")}
                          >
                            <FileText size={14} className="mr-2" />
                            Newsletter CTA
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-muted-foreground">
                            <ImageIcon size={14} className="mr-2" />
                            Image Gallery
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-muted-foreground">
                            <User size={14} className="mr-2" />
                            Author Bio
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-muted-foreground">
                            <Tag size={14} className="mr-2" />
                            Code Block
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </div>
              </Card>
            </>
          )}

          {currentView === "main" && activeTab === "meta" && (
            <>
              {/* Publishing Options */}
              <Card className="p-4 bg-card/50 border-sidebar-border">
                <h3 className="text-sm font-medium text-sidebar-foreground mb-4">Publishing</h3>
                <div className="space-y-4">
                  <div>
                    <Label className="text-sm font-medium text-sidebar-foreground">Status</Label>
                    <div className="mt-2 flex gap-2">
                      <Badge variant="default" className="bg-green text-white">
                        Published
                      </Badge>
                      <Badge variant="outline" className="border-orange text-orange">
                        Featured
                      </Badge>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="publishDate" className="text-sm font-medium text-sidebar-foreground">
                      Publish Date
                    </Label>
                    <div className="mt-2 flex items-center gap-2">
                      <Calendar size={16} className="text-muted-foreground" />
                      <Input
                        id="publishDate"
                        type="datetime-local"
                        defaultValue="2024-01-15T10:00"
                        className="bg-background border-sidebar-border"
                        onChange={() => setHasCurrentFormChanges(true)}
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="author" className="text-sm font-medium text-sidebar-foreground">
                      Author
                    </Label>
                    <div className="mt-2 flex items-center gap-2">
                      <User size={16} className="text-muted-foreground" />
                      <Input
                        id="author"
                        defaultValue="John Doe"
                        className="bg-background border-sidebar-border"
                        onChange={() => setHasCurrentFormChanges(true)}
                      />
                    </div>
                  </div>
                </div>
              </Card>

              {/* SEO Options */}
              <Card className="p-4 bg-card/50 border-sidebar-border">
                <h3 className="text-sm font-medium text-sidebar-foreground mb-4">SEO</h3>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="metaTitle" className="text-sm font-medium text-sidebar-foreground">
                      Meta Title
                    </Label>
                    <Input
                      id="metaTitle"
                      defaultValue="Getting Started with TinaCMS - Complete Guide"
                      className="mt-2 bg-background border-sidebar-border"
                      onChange={() => setHasCurrentFormChanges(true)}
                    />
                  </div>

                  <div>
                    <Label htmlFor="metaDescription" className="text-sm font-medium text-sidebar-foreground">
                      Meta Description
                    </Label>
                    <Textarea
                      id="metaDescription"
                      defaultValue="Learn how to get started with TinaCMS, the Git-based headless CMS. Complete guide with examples and best practices."
                      className="mt-2 bg-background border-sidebar-border resize-none"
                      rows={3}
                      onChange={() => setHasCurrentFormChanges(true)}
                    />
                  </div>
                </div>
              </Card>
            </>
          )}

          {currentView === "main" && activeTab === "media" && (
            <>
              {/* Featured Image */}
              <Card className="p-4 bg-card/50 border-sidebar-border">
                <h3 className="text-sm font-medium text-sidebar-foreground mb-4">Featured Image</h3>
                <div className="space-y-4">
                  <div className="border-2 border-dashed border-sidebar-border rounded-lg p-8 text-center">
                    <ImageIcon size={32} className="mx-auto text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground mb-2">Drop an image here or click to browse</p>
                    <Button size="sm" variant="outline" className="border-sidebar-border bg-transparent">
                      Choose Image
                    </Button>
                  </div>

                  <div>
                    <Label htmlFor="altText" className="text-sm font-medium text-sidebar-foreground">
                      Alt Text
                    </Label>
                    <Input
                      id="altText"
                      placeholder="Describe the image for accessibility"
                      className="mt-2 bg-background border-sidebar-border"
                      onChange={() => setHasCurrentFormChanges(true)}
                    />
                  </div>
                </div>
              </Card>

              {/* Gallery */}
              <Card className="p-4 bg-card/50 border-sidebar-border">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-medium text-sidebar-foreground">Gallery</h3>
                  <Button size="sm" variant="outline" className="border-sidebar-border bg-transparent">
                    <Plus size={14} className="mr-1" />
                    Add Image
                  </Button>
                </div>
                <div className="text-sm text-muted-foreground text-center py-8">No images in gallery</div>
              </Card>
            </>
          )}
        </div>
      </ScrollArea>

      {/* Footer Actions */}
      <div className="p-4 border-t border-sidebar-border">
        <div className="flex gap-2">
          {/* Fixed Save Button Text Visibility */}
          <Button className="flex-1 bg-tina-blue hover:bg-tina-blue-dark font-medium text-white border-blue-500 bg-blue-500 border-0">
            <Save size={16} className="mr-2" />
            Save Changes
          </Button>
          <Button
            variant="outline"
            className={`border-sidebar-border bg-transparent hover:bg-sidebar-accent/40 ${
              hasCurrentFormChanges
                ? "text-sidebar-foreground hover:text-red-500"
                : "text-muted-foreground cursor-not-allowed opacity-50"
            }`}
            disabled={!hasCurrentFormChanges}
          >
            <RotateCcw size={16} className="mr-2" />
            Discard Changes
          </Button>
        </div>
      </div>
    </div>
  )
}
