import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { useMedia, useMediaPlugin } from "tinacms";
import type { MediaItem } from "tinacms";
import {
  Upload,
  Trash2,
  Image as ImageIcon,
  Search,
  Grid3X3,
  List,
  Filter,
  Copy,
  FileText,
  Film,
  Music,
  File,
  X,
  Check,
  CloudUpload,
  ArrowLeft,
  Maximize2,
  Minimize2,
  ZoomIn,
  Download,
  ChevronLeft,
  ChevronRight,
  FolderPlus,
  Folder,
  Lock,
  Shield,
} from "lucide-react";
import type { DragEvent } from "react";

// File type categories
const FILE_TYPE_CONFIG: Record<
  string,
  { label: string; color: string; bgColor: string; icon: typeof File }
> = {
  image: {
    label: "IMG",
    color: "text-green-600",
    bgColor: "bg-green-100",
    icon: ImageIcon,
  },
  video: {
    label: "VID",
    color: "text-purple-600",
    bgColor: "bg-purple-100",
    icon: Film,
  },
  audio: {
    label: "AUD",
    color: "text-orange-600",
    bgColor: "bg-orange-100",
    icon: Music,
  },
  document: {
    label: "DOC",
    color: "text-blue-600",
    bgColor: "bg-blue-100",
    icon: FileText,
  },
  other: {
    label: "FILE",
    color: "text-gray-600",
    bgColor: "bg-gray-100",
    icon: File,
  },
  folder: {
    label: "FOLDER",
    color: "text-sky-600",
    bgColor: "bg-sky-100",
    icon: Folder,
  },
  protected: {
    label: "PROTECTED",
    color: "text-amber-600",
    bgColor: "bg-amber-100",
    icon: Folder,
  },
};

// Image file extensions for fallback detection
const IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "gif",
  "webp",
  "avif",
  "svg",
  "ico",
  "bmp",
  "tiff",
  "tif",
]);

function getFileTypeCategory(mimeType: string, filename?: string): string {
  if (mimeType === "folder" || mimeType === "directory") return "folder";
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/")) return "video";
  if (mimeType.startsWith("audio/")) return "audio";
  if (
    mimeType.includes("pdf") ||
    mimeType.includes("document") ||
    mimeType.includes("text")
  )
    return "document";

  // Fallback: check file extension for images (handles cases where MIME type is generic)
  if (filename) {
    const ext = filename.split(".").pop()?.toLowerCase();
    if (ext && IMAGE_EXTENSIONS.has(ext)) return "image";
  }

  return "other";
}

function getFileExtension(filename: string): string {
  const parts = filename.split(".");
  return parts.length > 1 ? parts.pop()?.toUpperCase() || "" : "";
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

type ViewMode = "grid" | "list";
type SortOption = "newest" | "oldest" | "name" | "size";
type FilterType = "all" | "image" | "video" | "document" | "audio";

interface MediaCardProps {
  item: MediaItem;
  viewMode: ViewMode;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onCopyLink: () => void;
  onPreview: () => void;
  onFolderClick?: () => void;
}

function MediaCard({
  item,
  viewMode,
  isSelected,
  onSelect,
  onDelete,
  onCopyLink,
  onPreview,
  onFolderClick,
}: MediaCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const category = getFileTypeCategory(item.type, item.filename);
  const typeConfig = FILE_TYPE_CONFIG[category];
  const extension = getFileExtension(item.filename);
  const TypeIcon = typeConfig?.icon || File;
  const isFolder = category === "folder";
  const isProtected = (item as any).isProtected === true;

  // Handle click based on item type
  const handleClick = () => {
    if (isFolder && onFolderClick) {
      onFolderClick();
    } else if (category === "image") {
      onPreview();
    }
  };

  if (viewMode === "list") {
    return (
      <div
        className={`flex items-center gap-4 p-3 border-b border-gray-200 transition-colors cursor-pointer ${isProtected ? "bg-amber-50/30 hover:bg-amber-50/50" : "hover:bg-gray-50"} ${isSelected ? "bg-orange-50" : ""}`}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onClick={handleClick}
      >
        {/* Checkbox - hidden for protected items */}
        {!isProtected && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
            className={`w-5 h-5 border-2 flex items-center justify-center transition-all ${
              isSelected
                ? "bg-[#EC4815] border-[#EC4815]"
                : "border-gray-300 hover:border-gray-400"
            } ${isHovered || isSelected ? "opacity-100" : "opacity-0"}`}
          >
            {isSelected && <Check className="h-3 w-3 text-white" />}
          </button>
        )}

        {/* Protected lock icon */}
        {isProtected && (
          <div className="w-5 h-5 flex items-center justify-center">
            <Lock className="h-4 w-4 text-amber-600" />
          </div>
        )}

        {/* Thumbnail */}
        <div className="w-12 h-12 flex-shrink-0 overflow-hidden bg-gray-100">
          {category === "image" ? (
            <img
              src={item.src}
              alt={item.filename}
              className="w-full h-full object-cover"
            />
          ) : (
            <div
              className={`w-full h-full flex items-center justify-center ${typeConfig?.bgColor || "bg-gray-100"}`}
            >
              <TypeIcon
                className={`h-5 w-5 ${typeConfig?.color || "text-gray-600"}`}
              />
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900 truncate">
            {item.filename}
          </p>
          <p className="text-xs text-gray-500 font-mono">
            {formatFileSize(item.size || 0)} · {formatDate(item.createdAt)}
          </p>
        </div>

        {/* Type badge */}
        <span
          className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${typeConfig?.bgColor || "bg-gray-100"} ${typeConfig?.color || "text-gray-600"}`}
        >
          {extension || typeConfig?.label || "FILE"}
        </span>

        {/* Actions */}
        <div
          className={`flex items-center gap-1 transition-opacity ${isHovered ? "opacity-100" : "opacity-0"}`}
        >
          {category === "image" && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onPreview();
              }}
              className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              title="Preview"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          )}
          {!isProtected && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onCopyLink();
                }}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                title="Copy link"
              >
                <Copy className="h-4 w-4" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                title="Delete"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  // Grid view
  return (
    <div
      className={`relative group bg-white border-2 ${isProtected ? "border-amber-200" : isSelected ? "border-[#EC4815]" : "border-gray-200"} overflow-hidden transition-all ${isProtected ? "hover:border-amber-300" : "hover:border-gray-400"} cursor-pointer`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={handleClick}
    >
      {/* Protected lock icon - always visible for protected items */}
      {isProtected && (
        <div className="absolute top-2 left-2 z-10 w-6 h-6 bg-amber-100 border-2 border-amber-300 rounded flex items-center justify-center">
          <Lock className="h-3.5 w-3.5 text-amber-700" />
        </div>
      )}

      {/* Checkbox - hide for protected folders */}
      {!isProtected && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          className={`absolute top-2 left-2 z-10 w-5 h-5 border-2 flex items-center justify-center transition-all ${
            isSelected
              ? "bg-[#EC4815] border-[#EC4815]"
              : "bg-white border-gray-300 hover:border-gray-400"
          } ${isHovered || isSelected ? "opacity-100" : "opacity-0"}`}
        >
          {isSelected && <Check className="h-3 w-3 text-white" />}
        </button>
      )}

      {/* Type badge */}
      <span
        className={`absolute top-2 right-2 z-10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${isProtected ? "bg-amber-100 text-amber-700 border border-amber-300" : (typeConfig?.bgColor || "bg-gray-100") + " " + (typeConfig?.color || "text-gray-600")}`}
      >
        {isProtected ? "PROTECTED" : extension || typeConfig?.label || "FILE"}
      </span>

      {/* Image/Placeholder */}
      <div className="aspect-square">
        {category === "image" ? (
          <img
            src={item.src}
            alt={item.filename}
            className="w-full h-full object-cover"
          />
        ) : (
          <div
            className={`w-full h-full flex items-center justify-center ${typeConfig?.bgColor || "bg-gray-100"}`}
          >
            <TypeIcon
              className={`h-10 w-10 ${typeConfig?.color || "text-gray-600"}`}
            />
          </div>
        )}
      </div>

      {/* Hover overlay - simplified to just show preview icon for images */}
      {category === "image" && (
        <div
          className={`absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity ${isHovered ? "opacity-100" : "opacity-0"}`}
        >
          <div className="p-3 rounded-full bg-white/90 text-gray-700">
            <ZoomIn className="h-6 w-6" />
          </div>
        </div>
      )}

      {/* Folder hover overlay */}
      {isFolder && (
        <div
          className={`absolute inset-0 ${isProtected ? "bg-amber-500/20" : "bg-black/40"} flex items-center justify-center transition-opacity ${isHovered ? "opacity-100" : "opacity-0"}`}
        >
          <div
            className={`p-3 rounded-full ${isProtected ? "bg-amber-100" : "bg-white/90"} ${isProtected ? "text-amber-700" : "text-gray-700"}`}
          >
            {isProtected ? (
              <Shield className="h-6 w-6" />
            ) : (
              <Folder className="h-6 w-6" />
            )}
          </div>
        </div>
      )}

      {/* Filename footer */}
      <div
        className={`p-2 border-t ${isProtected ? "border-amber-200 bg-amber-50/30" : "border-gray-200"}`}
      >
        <div className="flex items-center gap-1">
          <p className="text-xs font-medium text-gray-900 truncate flex-1">
            {item.filename}
          </p>
          {isProtected && (
            <Lock className="h-3 w-3 text-amber-600 flex-shrink-0" />
          )}
        </div>
        <p className="text-[10px] text-gray-500 font-mono">
          {isFolder
            ? isProtected
              ? "Protected Folder"
              : "Folder"
            : formatFileSize(item.size || 0)}
        </p>
      </div>
    </div>
  );
}

// =============================================================================
// Image Preview Modal
// =============================================================================

interface ImagePreviewModalProps {
  item: MediaItem | null;
  items: MediaItem[];
  onClose: () => void;
  onNavigate: (item: MediaItem) => void;
  onCopyLink: (item: MediaItem) => void;
  onDelete: (item: MediaItem) => void;
}

function ImagePreviewModal({
  item,
  items,
  onClose,
  onNavigate,
  onCopyLink,
  onDelete,
}: ImagePreviewModalProps) {
  // Filter to only images for navigation
  const imageItems = useMemo(
    () =>
      items.filter((i) => getFileTypeCategory(i.type, i.filename) === "image"),
    [items],
  );

  const currentIndex = item
    ? imageItems.findIndex((i) => i.id === item.id)
    : -1;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < imageItems.length - 1;

  const handlePrev = useCallback(() => {
    if (hasPrev && imageItems[currentIndex - 1]) {
      onNavigate(imageItems[currentIndex - 1]!);
    }
  }, [hasPrev, currentIndex, imageItems, onNavigate]);

  const handleNext = useCallback(() => {
    if (hasNext && imageItems[currentIndex + 1]) {
      onNavigate(imageItems[currentIndex + 1]!);
    }
  }, [hasNext, currentIndex, imageItems, onNavigate]);

  // Keyboard navigation
  useEffect(() => {
    if (!item) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft") {
        handlePrev();
      } else if (e.key === "ArrowRight") {
        handleNext();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [item, onClose, handlePrev, handleNext]);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
      onClick={onClose}
    >
      {/* Top bar with info and actions */}
      <div className="absolute top-0 left-0 right-0 flex items-center justify-between p-4 bg-gradient-to-b from-black/50 to-transparent z-10">
        <div className="text-white">
          <p className="font-medium">{item.filename}</p>
          <p className="text-sm text-white/70">
            {formatFileSize(item.size || 0)} · {formatDate(item.createdAt)}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onCopyLink(item);
            }}
            className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded transition-colors"
            title="Copy link"
          >
            <Copy className="h-5 w-5" />
          </button>
          <a
            href={item.src}
            download={item.filename}
            onClick={(e) => e.stopPropagation()}
            className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded transition-colors"
            title="Download"
          >
            <Download className="h-5 w-5" />
          </a>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(item);
              onClose();
            }}
            className="p-2 text-white/80 hover:text-red-400 hover:bg-white/10 rounded transition-colors"
            title="Delete"
          >
            <Trash2 className="h-5 w-5" />
          </button>
          {/* Divider */}
          <div className="w-px h-6 bg-white/20 mx-1" />
          {/* Close button */}
          <button
            onClick={onClose}
            className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded transition-colors"
            title="Close (Esc)"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Navigation arrows */}
      {hasPrev && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            handlePrev();
          }}
          className="absolute left-4 top-1/2 -translate-y-1/2 p-3 text-white/80 hover:text-white hover:bg-white/10 rounded-full transition-colors"
          title="Previous (←)"
        >
          <ChevronLeft className="h-8 w-8" />
        </button>
      )}
      {hasNext && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleNext();
          }}
          className="absolute right-4 top-1/2 -translate-y-1/2 p-3 text-white/80 hover:text-white hover:bg-white/10 rounded-full transition-colors"
          title="Next (→)"
        >
          <ChevronRight className="h-8 w-8" />
        </button>
      )}

      {/* Image */}
      <img
        src={item.src}
        alt={item.filename}
        className="max-w-[90vw] max-h-[85vh] object-contain"
        onClick={(e) => e.stopPropagation()}
      />

      {/* Image counter */}
      {imageItems.length > 1 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-black/50 text-white text-sm rounded-full">
          {currentIndex + 1} / {imageItems.length}
        </div>
      )}
    </div>
  );
}

// =============================================================================
// Drop Zone
// =============================================================================

// Supported file formats configuration
const SUPPORTED_FORMATS = {
  images: ["JPG", "PNG", "GIF", "WebP", "AVIF", "SVG", "ICO"],
  videos: ["MP4", "WebM", "MOV"],
  audio: ["MP3", "WAV", "OGG"],
  documents: ["PDF", "DOC", "DOCX", "TXT"],
};

interface DropZoneProps {
  onFilesDropped: (files: File[]) => void;
  isDragging: boolean;
}

function DropZone({ onFilesDropped, isDragging }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className={`flex flex-col items-center justify-center h-64 border-2 border-dashed cursor-pointer transition-colors ${
        isDragging
          ? "border-[#EC4815] bg-orange-50"
          : "border-gray-300 hover:border-gray-400 bg-gray-50"
      }`}
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length > 0) onFilesDropped(files);
        }}
        className="hidden"
      />
      <CloudUpload
        className={`h-12 w-12 mb-4 ${isDragging ? "text-[#EC4815]" : "text-gray-400"}`}
        strokeWidth={1.5}
      />
      <p className="text-sm font-semibold text-gray-700 mb-1">
        {isDragging ? "Drop files here" : "Drop files here or click to upload"}
      </p>
      <p className="text-xs text-gray-500 mb-3">
        Supports images, videos, audio, and documents
      </p>
      {/* Allowed formats */}
      <div className="text-[10px] text-gray-400 text-center max-w-md">
        <span className="font-semibold">Allowed:</span>{" "}
        {SUPPORTED_FORMATS.images.join(", ")},{" "}
        {SUPPORTED_FORMATS.videos.join(", ")},{" "}
        {SUPPORTED_FORMATS.audio.join(", ")},{" "}
        {SUPPORTED_FORMATS.documents.join(", ")}
      </div>
    </div>
  );
}

// =============================================================================
// Create Folder Dialog
// =============================================================================

interface CreateFolderDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (folderName: string) => void;
  isCreating: boolean;
}

function CreateFolderDialog({
  isOpen,
  onClose,
  onCreate,
  isCreating,
}: CreateFolderDialogProps) {
  const [folderName, setFolderName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset and focus when opening
  useEffect(() => {
    if (isOpen) {
      setFolderName("");
      // Focus after a short delay to ensure the modal is rendered
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Handle keyboard events
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "Enter" && folderName.trim()) {
        onCreate(folderName.trim());
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, onCreate, folderName]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (folderName.trim()) {
      onCreate(folderName.trim());
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-md mx-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-bold uppercase tracking-wide text-gray-900">
            New Folder
          </h2>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-4">
          <label className="block text-xs font-semibold uppercase tracking-wide text-gray-700 mb-2">
            Folder Name
          </label>
          <input
            ref={inputRef}
            type="text"
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            placeholder="my-folder"
            className="w-full px-3 py-2 text-sm border-2 border-gray-200 focus:border-[#EC4815] focus:outline-none"
            disabled={isCreating}
          />
          <p className="text-xs text-gray-500 mt-2">
            Use letters, numbers, and hyphens. No spaces allowed.
          </p>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-gray-200 bg-gray-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-gray-700 hover:bg-gray-200 transition-colors"
            disabled={isCreating}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => folderName.trim() && onCreate(folderName.trim())}
            disabled={!folderName.trim() || isCreating}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white bg-[#EC4815] hover:bg-[#d63d0f] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isCreating ? (
              <>
                <span className="w-4 h-4 border-2 border-white/30 border-t-white animate-spin rounded-full" />
                Creating...
              </>
            ) : (
              <>
                <FolderPlus className="h-4 w-4" />
                Create Folder
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

interface MediaManagerProps {
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

export function MediaManager({
  isFullscreen = false,
  onToggleFullscreen,
}: MediaManagerProps) {
  const { items, isLoading, setMediaItems, addMediaItem, removeMediaItem } =
    useMedia();
  const { mediaPlugin } = useMediaPlugin();

  // State
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<FilterType>("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [isDragging, setIsDragging] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [previewItem, setPreviewItem] = useState<MediaItem | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [currentPath, setCurrentPath] = useState<string>("/");

  // Fetch media files from server on mount and when path changes
  useEffect(() => {
    async function fetchMedia() {
      if (!mediaPlugin) return;

      try {
        const pathToFetch = currentPath === "/" ? undefined : currentPath;
        const files = await mediaPlugin.list(pathToFetch);
        const mediaItems: MediaItem[] = files.map((file) => ({
          id: file.id,
          filename: file.filename,
          // Preserve folder type, otherwise use the file's type or fallback
          type:
            file.type === "folder"
              ? "folder"
              : file.type === "file"
                ? "application/octet-stream"
                : file.type,
          src: file.src,
          directory: currentPath,
          createdAt: new Date(),
          size: file.size || 0,
          // Pass through isProtected flag
          ...((file as any).isProtected !== undefined && {
            isProtected: (file as any).isProtected,
          }),
        }));
        setMediaItems(mediaItems);
      } catch (error) {
        console.error("Failed to fetch media:", error);
      }
    }
    fetchMedia();
  }, [mediaPlugin, setMediaItems, currentPath]);

  // Handle file upload via media plugin
  const handleFilesDropped = useCallback(
    async (files: File[]) => {
      if (!mediaPlugin) {
        console.error("No media plugin registered");
        return;
      }

      setIsUploading(true);

      for (const file of files) {
        try {
          const uploadedFile = await mediaPlugin.upload(file, currentPath);
          const mediaItem: MediaItem = {
            id: uploadedFile.id,
            filename: uploadedFile.filename,
            type: file.type || "application/octet-stream",
            src: uploadedFile.src,
            directory: currentPath,
            createdAt: new Date(),
            size: uploadedFile.size || file.size,
          };
          addMediaItem(mediaItem);
        } catch (error) {
          console.error("Upload error:", error);
        }
      }

      setIsUploading(false);
    },
    [mediaPlugin, addMediaItem, currentPath],
  );

  // Handle delete via media plugin
  const handleDeleteItem = useCallback(
    async (item: MediaItem) => {
      if (!mediaPlugin) {
        console.error("No media plugin registered");
        return;
      }

      try {
        await mediaPlugin.delete(item.filename);
        removeMediaItem(item.id);
      } catch (error) {
        console.error("Delete error:", error);
      }
    },
    [mediaPlugin, removeMediaItem],
  );

  // Handle folder creation via media plugin
  const handleCreateFolder = useCallback(
    async (folderName: string) => {
      if (!mediaPlugin) {
        console.error("No media plugin registered");
        return;
      }

      if (!mediaPlugin.createFolder) {
        console.error("Media plugin does not support folder creation");
        return;
      }

      setIsCreatingFolder(true);

      try {
        // Create folder in the current path
        const folderPath =
          currentPath === "/" ? folderName : `${currentPath}/${folderName}`;
        await mediaPlugin.createFolder(folderPath);

        // Re-fetch the current directory to show the new folder
        const pathToFetch = currentPath === "/" ? undefined : currentPath;
        const files = await mediaPlugin.list(pathToFetch);
        const mediaItems: MediaItem[] = files.map((file) => ({
          id: file.id,
          filename: file.filename,
          type:
            file.type === "folder"
              ? "folder"
              : file.type === "file"
                ? "application/octet-stream"
                : file.type,
          src: file.src,
          directory: currentPath,
          createdAt: new Date(),
          size: file.size || 0,
          // Pass through isProtected flag
          ...((file as any).isProtected !== undefined && {
            isProtected: (file as any).isProtected,
          }),
        }));
        setMediaItems(mediaItems);
        setShowCreateFolder(false);
      } catch (error) {
        console.error("Create folder error:", error);
      } finally {
        setIsCreatingFolder(false);
      }
    },
    [mediaPlugin, currentPath, setMediaItems],
  );

  // Navigate into a folder
  const handleNavigateToFolder = useCallback(
    (folderName: string) => {
      const newPath =
        currentPath === "/" ? folderName : `${currentPath}/${folderName}`;
      setCurrentPath(newPath);
    },
    [currentPath],
  );

  // Navigate back to parent folder
  const handleNavigateBack = useCallback(() => {
    if (currentPath === "/") return;
    const parts = currentPath.split("/").filter(Boolean);
    parts.pop();
    setCurrentPath(parts.length === 0 ? "/" : parts.join("/"));
  }, [currentPath]);

  // Get breadcrumb parts for the current path
  const breadcrumbs = useMemo(() => {
    if (currentPath === "/") return [];
    return currentPath.split("/").filter(Boolean);
  }, [currentPath]);

  // Drag and drop handlers
  const handleDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) handleFilesDropped(files);
    },
    [handleFilesDropped],
  );

  // Filter and sort items
  const filteredItems = useMemo(() => {
    let result = [...items];

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter((item) =>
        item.filename.toLowerCase().includes(query),
      );
    }

    // Type filter
    if (filterType !== "all") {
      result = result.filter(
        (item) => getFileTypeCategory(item.type, item.filename) === filterType,
      );
    }

    // Sort - always keep folders first, then apply the selected sort
    result.sort((a, b) => {
      const aIsFolder = getFileTypeCategory(a.type, a.filename) === "folder";
      const bIsFolder = getFileTypeCategory(b.type, b.filename) === "folder";

      // Folders always come first
      if (aIsFolder && !bIsFolder) return -1;
      if (!aIsFolder && bIsFolder) return 1;

      // If both are folders, sort by name
      if (aIsFolder && bIsFolder) {
        return a.filename.localeCompare(b.filename);
      }

      // For files, apply the selected sort
      switch (sortBy) {
        case "newest":
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        case "oldest":
          return (
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );
        case "name":
          return a.filename.localeCompare(b.filename);
        case "size":
          return (b.size || 0) - (a.size || 0);
        default:
          return 0;
      }
    });

    return result;
  }, [items, searchQuery, filterType, sortBy]);

  // Selection handlers
  const toggleSelection = useCallback((id: string) => {
    setSelectedItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleCopyLink = useCallback((item: MediaItem) => {
    navigator.clipboard.writeText(item.src);
    // TODO: Show toast notification
  }, []);

  const handleDeleteSelected = useCallback(async () => {
    for (const id of selectedItems) {
      const item = items.find((i) => i.id === id);
      if (item) {
        await handleDeleteItem(item);
      }
    }
    setSelectedItems(new Set());
  }, [selectedItems, items, handleDeleteItem]);

  return (
    <div
      className="flex flex-col h-full bg-white overflow-hidden"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Header */}
      <header className="flex flex-col border-b border-gray-200 bg-white">
        {/* Title row */}
        <div className="flex items-start justify-between px-4 pt-4 pb-2">
          <div>
            <h1 className="text-sm font-bold uppercase tracking-wide text-gray-900">
              Media Manager
            </h1>
            <p className="text-[10px] text-gray-500 font-mono">
              {items.length} files
            </p>
          </div>
          {onToggleFullscreen && (
            <button
              onClick={onToggleFullscreen}
              className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors rounded"
              title={isFullscreen ? "Exit fullscreen" : "Expand to fullscreen"}
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Breadcrumb navigation */}
        {currentPath !== "/" && (
          <div className="flex items-center gap-1 px-4 py-2 bg-gray-50 border-b border-gray-200">
            <button
              onClick={handleNavigateBack}
              className="flex items-center gap-1 px-2 py-1 text-xs font-semibold text-gray-600 hover:text-gray-900 hover:bg-gray-200 transition-colors rounded"
            >
              <ArrowLeft className="h-3 w-3" />
              Back
            </button>
            <span className="text-gray-300 mx-1">/</span>
            <div className="flex items-center gap-1 text-xs text-gray-600 overflow-x-auto">
              <button
                onClick={() => setCurrentPath("/")}
                className="hover:text-[#EC4815] transition-colors"
              >
                Media
              </button>
              {breadcrumbs.map((part, index) => (
                <span key={index} className="flex items-center gap-1">
                  <span className="text-gray-300">/</span>
                  {index === breadcrumbs.length - 1 ? (
                    <span className="font-semibold text-gray-900">{part}</span>
                  ) : (
                    <button
                      onClick={() =>
                        setCurrentPath(
                          breadcrumbs.slice(0, index + 1).join("/"),
                        )
                      }
                      className="hover:text-[#EC4815] transition-colors"
                    >
                      {part}
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Toolbar rows */}
        <div className="flex flex-col gap-3 px-4 pb-3">
          {/* Search row - full width */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search files..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-sm border-2 border-gray-200 focus:border-[#EC4815] focus:outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-gray-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Actions row - filter, sort, view, upload */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Filter button */}
            <div className="relative">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-1 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide border-2 transition-colors ${
                  showFilters || filterType !== "all"
                    ? "border-[#EC4815] text-[#EC4815]"
                    : "border-gray-200 text-gray-700 hover:border-gray-300"
                }`}
              >
                <Filter className="h-4 w-4" />
                <span className="hidden sm:inline">FILTER</span>
              </button>

              {/* Filter dropdown */}
              {showFilters && (
                <div className="absolute top-full left-0 mt-1 z-20 bg-white border-2 border-gray-200 shadow-lg min-w-[160px]">
                  <div className="p-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-2 px-2">
                      File Type
                    </p>
                    {(
                      ["all", "image", "video", "document", "audio"] as const
                    ).map((type) => (
                      <button
                        key={type}
                        onClick={() => {
                          setFilterType(type);
                          setShowFilters(false);
                        }}
                        className={`flex items-center justify-between w-full px-2 py-1.5 text-xs text-left transition-colors ${
                          filterType === type
                            ? "bg-gray-100 text-[#EC4815]"
                            : "text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        {type === "all"
                          ? "All Files"
                          : type.charAt(0).toUpperCase() + type.slice(1) + "s"}
                        {filterType === type && <Check className="h-3 w-3" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Sort dropdown */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide border-2 border-gray-200 text-gray-700 focus:border-[#EC4815] focus:outline-none bg-white"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="name">Name</option>
              <option value="size">Size</option>
            </select>

            {/* View toggle */}
            <div className="flex border-2 border-gray-200">
              <button
                onClick={() => setViewMode("grid")}
                className={`p-1.5 transition-colors ${
                  viewMode === "grid"
                    ? "bg-gray-900 text-white"
                    : "text-gray-500 hover:bg-gray-100"
                }`}
                title="Grid view"
              >
                <Grid3X3 className="h-4 w-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`p-1.5 transition-colors ${
                  viewMode === "list"
                    ? "bg-gray-900 text-white"
                    : "text-gray-500 hover:bg-gray-100"
                }`}
                title="List view"
              >
                <List className="h-4 w-4" />
              </button>
            </div>

            {/* Spacer to push upload to the right */}
            <div className="flex-1" />

            {/* New Folder button */}
            <button
              onClick={() => setShowCreateFolder(true)}
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-gray-700 border-2 border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition-colors"
              title="Create new folder"
            >
              <FolderPlus className="h-4 w-4" />
              <span className="hidden sm:inline">NEW FOLDER</span>
            </button>

            {/* Upload button */}
            <label className="cursor-pointer">
              <input
                type="file"
                multiple
                accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  if (files.length > 0) handleFilesDropped(files);
                }}
                className="hidden"
                disabled={isLoading}
              />
              <span className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-white bg-[#EC4815] hover:bg-[#d63d0f] transition-colors">
                <Upload className="h-4 w-4" />
                <span className="hidden sm:inline">UPLOAD</span>
              </span>
            </label>
          </div>
        </div>

        {/* Selection bar */}
        {selectedItems.size > 0 && (
          <div className="flex items-center justify-between px-4 py-2 bg-orange-50 border-t border-orange-200">
            <span className="text-xs font-semibold text-orange-800">
              {selectedItems.size} selected
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSelectedItems(new Set())}
                className="px-3 py-1 text-xs font-semibold uppercase tracking-wide text-gray-700 hover:bg-orange-100 transition-colors"
              >
                CLEAR
              </button>
              <button
                onClick={handleDeleteSelected}
                className="flex items-center gap-1 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-red-600 hover:bg-red-100 transition-colors"
              >
                <Trash2 className="h-3 w-3" />
                DELETE
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 bg-gray-50 relative">
        {filteredItems.length === 0 ? (
          items.length === 0 ? (
            <DropZone
              onFilesDropped={handleFilesDropped}
              isDragging={isDragging}
            />
          ) : (
            <div className="flex flex-col items-center justify-center h-64">
              <Search
                className="h-12 w-12 text-gray-300 mb-4"
                strokeWidth={1.5}
              />
              <h2 className="text-sm font-semibold text-gray-900 mb-1">
                No files found
              </h2>
              <p className="text-xs text-gray-500 mb-4">
                Try adjusting your search or filters
              </p>
              <button
                onClick={() => {
                  setSearchQuery("");
                  setFilterType("all");
                }}
                className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white bg-[#EC4815] hover:bg-[#d63d0f] transition-colors"
              >
                CLEAR FILTERS
              </button>
            </div>
          )
        ) : (
          <>
            {viewMode === "grid" ? (
              <div
                className="grid gap-4"
                style={{
                  gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
                }}
              >
                {filteredItems.map((item) => (
                  <MediaCard
                    key={item.id}
                    item={item}
                    viewMode={viewMode}
                    isSelected={selectedItems.has(item.id)}
                    onSelect={() => toggleSelection(item.id)}
                    onDelete={() => handleDeleteItem(item)}
                    onCopyLink={() => handleCopyLink(item)}
                    onPreview={() => setPreviewItem(item)}
                    onFolderClick={
                      getFileTypeCategory(item.type, item.filename) === "folder"
                        ? () => handleNavigateToFolder(item.filename)
                        : undefined
                    }
                  />
                ))}
              </div>
            ) : (
              <div className="bg-white border-2 border-gray-200">
                {filteredItems.map((item) => (
                  <MediaCard
                    key={item.id}
                    item={item}
                    viewMode={viewMode}
                    isSelected={selectedItems.has(item.id)}
                    onSelect={() => toggleSelection(item.id)}
                    onDelete={() => handleDeleteItem(item)}
                    onCopyLink={() => handleCopyLink(item)}
                    onPreview={() => setPreviewItem(item)}
                    onFolderClick={
                      getFileTypeCategory(item.type, item.filename) === "folder"
                        ? () => handleNavigateToFolder(item.filename)
                        : undefined
                    }
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* Drag overlay */}
        {isDragging && items.length > 0 && (
          <div className="absolute inset-0 bg-orange-50/90 flex flex-col items-center justify-center border-2 border-dashed border-[#EC4815]">
            <CloudUpload
              className="h-12 w-12 text-[#EC4815] mb-2"
              strokeWidth={1.5}
            />
            <p className="text-sm font-semibold text-[#EC4815]">
              Drop files to upload
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      {filteredItems.length > 0 && (
        <footer className="flex items-center justify-between px-4 py-2 border-t border-gray-200 bg-white">
          <p className="text-xs text-gray-500">
            Showing {filteredItems.length} of {items.length} files
          </p>
        </footer>
      )}

      {/* Image Preview Modal */}
      <ImagePreviewModal
        item={previewItem}
        items={filteredItems}
        onClose={() => setPreviewItem(null)}
        onNavigate={setPreviewItem}
        onCopyLink={handleCopyLink}
        onDelete={handleDeleteItem}
      />

      {/* Create Folder Dialog */}
      <CreateFolderDialog
        isOpen={showCreateFolder}
        onClose={() => setShowCreateFolder(false)}
        onCreate={handleCreateFolder}
        isCreating={isCreatingFolder}
      />
    </div>
  );
}
