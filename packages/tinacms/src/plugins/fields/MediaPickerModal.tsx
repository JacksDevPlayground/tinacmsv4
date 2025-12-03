import { useState, useCallback, useMemo, useEffect } from "react";
import { useTinaStore } from "../../store";
import {
  Upload,
  Image as ImageIcon,
  Search,
  Grid3X3,
  List,
  X,
  Check,
  CloudUpload,
  ArrowLeft,
  ChevronRight,
  Folder,
  File,
  Loader2,
} from "lucide-react";
import React from "react";

// =============================================================================
// Types
// =============================================================================

interface MediaItem {
  id: string;
  filename: string;
  src: string;
  type: string;
  size?: number;
  directory?: string;
  createdAt?: Date;
}

// =============================================================================
// Utils
// =============================================================================

const FILE_TYPE_CONFIG: Record<
  string,
  { label: string; color: string; bgColor: string; icon: typeof File }
> = {
  image: {
    label: "IMG",
    color: "#16a34a",
    bgColor: "#dcfce7",
    icon: ImageIcon,
  },
  folder: {
    label: "FOLDER",
    color: "#0284c7",
    bgColor: "#e0f2fe",
    icon: Folder,
  },
  other: {
    label: "FILE",
    color: "#525252",
    bgColor: "#f5f5f5",
    icon: File,
  },
};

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

  if (filename) {
    const ext = filename.split(".").pop()?.toLowerCase();
    if (ext && IMAGE_EXTENSIONS.has(ext)) return "image";
  }

  return "other";
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

// =============================================================================
// Styles
// =============================================================================

const styles: Record<string, React.CSSProperties> = {
  modalOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 50,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  modal: {
    backgroundColor: "#ffffff",
    width: "100%",
    maxWidth: "56rem",
    maxHeight: "85vh",
    margin: "0 1rem",
    boxShadow:
      "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
    display: "flex",
    flexDirection: "column",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "12px 16px",
    borderBottom: "1px solid #e5e5e5",
  },
  headerTitle: {
    fontSize: "12px",
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    color: "#171717",
    margin: 0,
  },
  closeButton: {
    padding: "4px",
    color: "#a3a3a3",
    backgroundColor: "transparent",
    border: "none",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  breadcrumb: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    padding: "8px 16px",
    backgroundColor: "#fafafa",
    borderBottom: "1px solid #e5e5e5",
  },
  breadcrumbBackButton: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    padding: "4px 8px",
    fontSize: "11px",
    fontWeight: 600,
    color: "#525252",
    backgroundColor: "transparent",
    border: "none",
    cursor: "pointer",
    borderRadius: "4px",
  },
  breadcrumbSeparator: {
    color: "#d4d4d4",
    margin: "0 4px",
  },
  breadcrumbItem: {
    fontSize: "11px",
    color: "#525252",
    padding: "4px 8px",
    backgroundColor: "transparent",
    border: "none",
    cursor: "pointer",
  },
  breadcrumbCurrent: {
    fontSize: "11px",
    fontWeight: 600,
    color: "#171717",
  },
  toolbar: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "12px 16px",
    borderBottom: "1px solid #e5e5e5",
  },
  searchContainer: {
    position: "relative",
    flex: 1,
  },
  searchIcon: {
    position: "absolute",
    left: "12px",
    top: "50%",
    transform: "translateY(-50%)",
    color: "#a3a3a3",
  },
  searchInput: {
    width: "100%",
    paddingLeft: "36px",
    paddingRight: "32px",
    paddingTop: "8px",
    paddingBottom: "8px",
    fontSize: "13px",
    border: "2px solid #e5e5e5",
    outline: "none",
    backgroundColor: "#ffffff",
  },
  searchClear: {
    position: "absolute",
    right: "8px",
    top: "50%",
    transform: "translateY(-50%)",
    padding: "2px",
    color: "#a3a3a3",
    backgroundColor: "transparent",
    border: "none",
    cursor: "pointer",
  },
  viewToggle: {
    display: "flex",
    border: "2px solid #e5e5e5",
  },
  viewButton: {
    padding: "6px",
    backgroundColor: "#ffffff",
    border: "none",
    cursor: "pointer",
    color: "#737373",
    transition: "all 0.15s ease",
  },
  viewButtonActive: {
    backgroundColor: "#171717",
    color: "#ffffff",
  },
  uploadLabel: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "6px 12px",
    fontSize: "11px",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    color: "#ffffff",
    backgroundColor: "#EC4815",
    border: "none",
    cursor: "pointer",
  },
  content: {
    flex: 1,
    overflow: "auto",
    padding: "16px",
    backgroundColor: "#fafafa",
    position: "relative",
    minHeight: "300px",
  },
  loadingContainer: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    height: "100%",
  },
  loadingSpinner: {
    width: "32px",
    height: "32px",
    border: "2px solid #e5e5e5",
    borderTopColor: "#EC4815",
    borderRadius: "50%",
    animation: "spin 1s linear infinite",
    marginBottom: "12px",
  },
  loadingText: {
    fontSize: "13px",
    color: "#737373",
  },
  emptyContainer: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    height: "100%",
  },
  emptyIcon: {
    marginBottom: "16px",
    color: "#d4d4d4",
  },
  emptyTitle: {
    fontSize: "13px",
    fontWeight: 600,
    color: "#525252",
    marginBottom: "4px",
  },
  emptySubtitle: {
    fontSize: "12px",
    color: "#737373",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
    gap: "16px",
  },
  listContainer: {
    backgroundColor: "#ffffff",
    border: "2px solid #e5e5e5",
  },
  // Grid item styles
  gridItem: {
    position: "relative",
    backgroundColor: "#ffffff",
    border: "2px solid #e5e5e5",
    overflow: "hidden",
    cursor: "pointer",
    transition: "border-color 0.15s ease",
  },
  gridItemSelected: {
    borderColor: "#EC4815",
    boxShadow: "0 0 0 3px rgba(236, 72, 21, 0.2)",
  },
  gridItemThumbnail: {
    aspectRatio: "1/1",
    position: "relative",
  },
  gridItemImage: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  gridItemPlaceholder: {
    width: "100%",
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  gridItemSelectedBadge: {
    position: "absolute",
    top: "8px",
    left: "8px",
    zIndex: 10,
    width: "24px",
    height: "24px",
    backgroundColor: "#EC4815",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  gridItemHoverOverlay: {
    position: "absolute",
    inset: 0,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  gridItemHoverText: {
    padding: "6px 12px",
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    fontSize: "11px",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    color: "#171717",
  },
  gridItemFooter: {
    padding: "8px",
    borderTop: "1px solid #e5e5e5",
  },
  gridItemFilename: {
    fontSize: "11px",
    fontWeight: 500,
    color: "#171717",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    margin: 0,
  },
  gridItemSize: {
    fontSize: "10px",
    color: "#737373",
    fontFamily: "ui-monospace, monospace",
    margin: 0,
  },
  // List item styles
  listItem: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
    padding: "12px",
    borderBottom: "1px solid #e5e5e5",
    cursor: "pointer",
    transition: "background-color 0.15s ease",
  },
  listItemSelected: {
    backgroundColor: "#fff7ed",
    borderLeft: "4px solid #EC4815",
  },
  listItemThumbnail: {
    width: "48px",
    height: "48px",
    flexShrink: 0,
    overflow: "hidden",
    backgroundColor: "#f5f5f5",
  },
  listItemImage: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  listItemPlaceholder: {
    width: "100%",
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  listItemInfo: {
    flex: 1,
    minWidth: 0,
  },
  listItemFilename: {
    fontSize: "13px",
    fontWeight: 500,
    color: "#171717",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    margin: 0,
  },
  listItemSize: {
    fontSize: "11px",
    color: "#737373",
    fontFamily: "ui-monospace, monospace",
    margin: 0,
  },
  listItemSelectedBadge: {
    width: "24px",
    height: "24px",
    backgroundColor: "#EC4815",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  listItemFolderArrow: {
    color: "#a3a3a3",
  },
  // Footer styles
  footer: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "12px 16px",
    borderTop: "1px solid #e5e5e5",
    backgroundColor: "#ffffff",
  },
  footerSelection: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },
  footerSelectionThumbnail: {
    width: "40px",
    height: "40px",
    backgroundColor: "#f5f5f5",
    overflow: "hidden",
  },
  footerSelectionImage: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  footerSelectionInfo: {},
  footerSelectionFilename: {
    fontSize: "13px",
    fontWeight: 500,
    color: "#171717",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    maxWidth: "200px",
    margin: 0,
  },
  footerSelectionSize: {
    fontSize: "11px",
    color: "#737373",
    margin: 0,
  },
  footerNoSelection: {
    fontSize: "13px",
    color: "#737373",
  },
  footerActions: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  footerCancelButton: {
    padding: "8px 16px",
    fontSize: "11px",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    color: "#525252",
    backgroundColor: "transparent",
    border: "none",
    cursor: "pointer",
  },
  footerSelectButton: {
    padding: "8px 16px",
    fontSize: "11px",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    color: "#ffffff",
    backgroundColor: "#EC4815",
    border: "none",
    cursor: "pointer",
  },
  footerSelectButtonDisabled: {
    opacity: 0.5,
    cursor: "not-allowed",
  },
  // Drag overlay
  dragOverlay: {
    position: "absolute",
    inset: 0,
    backgroundColor: "rgba(255, 247, 237, 0.9)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    border: "2px dashed #EC4815",
  },
  dragOverlayIcon: {
    color: "#EC4815",
    marginBottom: "8px",
  },
  dragOverlayText: {
    fontSize: "13px",
    fontWeight: 600,
    color: "#EC4815",
  },
  // Uploading overlay
  uploadingOverlay: {
    position: "absolute",
    inset: 0,
    backgroundColor: "rgba(255, 255, 255, 0.8)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
  },
  uploadingText: {
    fontSize: "13px",
    fontWeight: 500,
    color: "#525252",
  },
};

// Add keyframes for spinner
if (typeof document !== "undefined") {
  const existingStyle = document.getElementById("media-picker-modal-styles");
  if (!existingStyle) {
    const style = document.createElement("style");
    style.id = "media-picker-modal-styles";
    style.textContent = `
      @keyframes spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
    `;
    document.head.appendChild(style);
  }
}

// =============================================================================
// Components
// =============================================================================

type ViewMode = "grid" | "list";

interface MediaPickerItemProps {
  item: MediaItem;
  viewMode: ViewMode;
  isSelected: boolean;
  onSelect: () => void;
  onFolderClick?: () => void;
}

function MediaPickerItem({
  item,
  viewMode,
  isSelected,
  onSelect,
  onFolderClick,
}: MediaPickerItemProps) {
  const [isHovered, setIsHovered] = useState(false);
  const category = getFileTypeCategory(item.type, item.filename);
  const typeConfig = FILE_TYPE_CONFIG[category] || FILE_TYPE_CONFIG.other!;
  const isFolder = category === "folder";
  const isImage = category === "image";
  const TypeIcon = typeConfig.icon;

  const handleClick = () => {
    if (isFolder && onFolderClick) {
      onFolderClick();
    } else if (isImage) {
      onSelect();
    }
  };

  if (viewMode === "list") {
    return (
      <div
        style={{
          ...styles.listItem,
          ...(isSelected ? styles.listItemSelected : {}),
          ...(isHovered && !isSelected ? { backgroundColor: "#fafafa" } : {}),
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onClick={handleClick}
      >
        <div style={styles.listItemThumbnail}>
          {isImage ? (
            <img
              src={item.src}
              alt={item.filename}
              style={styles.listItemImage}
            />
          ) : (
            <div
              style={{
                ...styles.listItemPlaceholder,
                backgroundColor: typeConfig.bgColor,
              }}
            >
              <TypeIcon size={20} color={typeConfig.color} />
            </div>
          )}
        </div>

        <div style={styles.listItemInfo}>
          <p style={styles.listItemFilename}>{item.filename}</p>
          <p style={styles.listItemSize}>
            {isFolder ? "Folder" : formatFileSize(item.size || 0)}
          </p>
        </div>

        {isSelected && (
          <div style={styles.listItemSelectedBadge}>
            <Check size={14} color="#ffffff" />
          </div>
        )}

        {isFolder && (
          <ChevronRight size={20} style={styles.listItemFolderArrow} />
        )}
      </div>
    );
  }

  // Grid view
  return (
    <div
      style={{
        ...styles.gridItem,
        ...(isSelected ? styles.gridItemSelected : {}),
        ...(isHovered && !isSelected ? { borderColor: "#a3a3a3" } : {}),
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={handleClick}
    >
      {isSelected && (
        <div style={styles.gridItemSelectedBadge}>
          <Check size={14} color="#ffffff" />
        </div>
      )}

      <div style={styles.gridItemThumbnail}>
        {isImage ? (
          <img
            src={item.src}
            alt={item.filename}
            style={styles.gridItemImage}
          />
        ) : (
          <div
            style={{
              ...styles.gridItemPlaceholder,
              backgroundColor: typeConfig.bgColor,
            }}
          >
            <TypeIcon size={40} color={typeConfig.color} />
          </div>
        )}

        {/* Hover overlay for images */}
        {isImage && !isSelected && isHovered && (
          <div style={styles.gridItemHoverOverlay}>
            <div style={styles.gridItemHoverText}>Select</div>
          </div>
        )}

        {/* Folder hover overlay */}
        {isFolder && isHovered && (
          <div style={styles.gridItemHoverOverlay}>
            <div
              style={{
                padding: "12px",
                borderRadius: "50%",
                backgroundColor: "rgba(255, 255, 255, 0.9)",
              }}
            >
              <Folder size={24} color="#525252" />
            </div>
          </div>
        )}
      </div>

      <div style={styles.gridItemFooter}>
        <p style={styles.gridItemFilename}>{item.filename}</p>
        <p style={styles.gridItemSize}>
          {isFolder ? "Folder" : formatFileSize(item.size || 0)}
        </p>
      </div>
    </div>
  );
}

// =============================================================================
// Main Component
// =============================================================================

export interface MediaPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (src: string) => void;
  /** Initial directory to open (default: "/") */
  initialPath?: string;
  /**
   * Directory to upload files to. If specified, uploads go here instead of the current folder.
   * The user can still browse anywhere, but uploads always go to this directory.
   */
  uploadDir?: string;
  /** Title for the modal */
  title?: string;
  /** Filter to only show images */
  imagesOnly?: boolean;
}

export function MediaPickerModal({
  isOpen,
  onClose,
  onSelect,
  initialPath = "/",
  uploadDir,
  title = "Select Image",
  imagesOnly = true,
}: MediaPickerModalProps) {
  const mediaPlugin = useTinaStore((state) => state.mediaPlugin);

  // State
  const [items, setItems] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItem, setSelectedItem] = useState<MediaItem | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [currentPath, setCurrentPath] = useState<string>(initialPath);

  // Determine where uploads should go
  const effectiveUploadDir = uploadDir || currentPath;

  // Reset path when initialPath changes or modal opens
  useEffect(() => {
    if (isOpen) {
      setCurrentPath(initialPath);
      setSelectedItem(null);
      setSearchQuery("");
    }
  }, [isOpen, initialPath]);

  // Fetch media files when path changes
  useEffect(() => {
    if (!isOpen || !mediaPlugin) return;

    async function fetchMedia() {
      setIsLoading(true);
      try {
        const pathToFetch = currentPath === "/" ? undefined : currentPath;
        const files = await mediaPlugin!.list(pathToFetch);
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
        }));
        setItems(mediaItems);
      } catch (error) {
        console.error("Failed to fetch media:", error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchMedia();
  }, [isOpen, mediaPlugin, currentPath]);

  // Handle file upload
  const handleFilesDropped = useCallback(
    async (files: File[]) => {
      if (!mediaPlugin) return;

      setIsUploading(true);

      for (const file of files) {
        // Only allow images if imagesOnly is true
        if (imagesOnly && !file.type.startsWith("image/")) {
          continue;
        }

        try {
          // Upload to effectiveUploadDir (either explicit uploadDir or current folder)
          const uploadedFile = await mediaPlugin.upload(
            file,
            effectiveUploadDir,
          );
          const mediaItem: MediaItem = {
            id: uploadedFile.id,
            filename: uploadedFile.filename,
            type: file.type || "application/octet-stream",
            src: uploadedFile.src,
            directory: effectiveUploadDir,
            createdAt: new Date(),
            size: uploadedFile.size || file.size,
          };

          // Only add to current view if we're in the upload directory
          if (effectiveUploadDir === currentPath || currentPath === "/") {
            setItems((prev) => [...prev, mediaItem]);
          }
          // Auto-select the uploaded file
          setSelectedItem(mediaItem);
        } catch (error) {
          console.error("Upload error:", error);
        }
      }

      setIsUploading(false);
    },
    [mediaPlugin, effectiveUploadDir, currentPath, imagesOnly],
  );

  // Navigation
  const handleNavigateToFolder = useCallback(
    (folderName: string) => {
      const newPath =
        currentPath === "/" ? folderName : `${currentPath}/${folderName}`;
      setCurrentPath(newPath);
      setSelectedItem(null);
    },
    [currentPath],
  );

  const handleNavigateBack = useCallback(() => {
    if (currentPath === "/") return;
    const parts = currentPath.split("/").filter(Boolean);
    parts.pop();
    setCurrentPath(parts.length === 0 ? "/" : parts.join("/"));
    setSelectedItem(null);
  }, [currentPath]);

  // Breadcrumbs
  const breadcrumbs = useMemo(() => {
    if (currentPath === "/") return [];
    return currentPath.split("/").filter(Boolean);
  }, [currentPath]);

  // Drag and drop
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) handleFilesDropped(files);
    },
    [handleFilesDropped],
  );

  // Filter items
  const filteredItems = useMemo(() => {
    let result = [...items];

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter((item) =>
        item.filename.toLowerCase().includes(query),
      );
    }

    // Filter to images and folders only if imagesOnly
    if (imagesOnly) {
      result = result.filter((item) => {
        const category = getFileTypeCategory(item.type, item.filename);
        return category === "image" || category === "folder";
      });
    }

    // Sort: folders first, then by name
    result.sort((a, b) => {
      const aIsFolder = getFileTypeCategory(a.type, a.filename) === "folder";
      const bIsFolder = getFileTypeCategory(b.type, b.filename) === "folder";

      if (aIsFolder && !bIsFolder) return -1;
      if (!aIsFolder && bIsFolder) return 1;
      return a.filename.localeCompare(b.filename);
    });

    return result;
  }, [items, searchQuery, imagesOnly]);

  // Handle selection
  const handleItemSelect = useCallback((item: MediaItem) => {
    setSelectedItem(item);
  }, []);

  // Handle confirm
  const handleConfirm = useCallback(() => {
    if (selectedItem) {
      onSelect(selectedItem.src);
      onClose();
    }
  }, [selectedItem, onSelect, onClose]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "Enter" && selectedItem) {
        handleConfirm();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, selectedItem, handleConfirm]);

  if (!isOpen) return null;

  return (
    <div style={styles.modalOverlay} onClick={onClose}>
      <div
        style={styles.modal}
        onClick={(e) => e.stopPropagation()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {/* Header */}
        <div style={styles.header}>
          <h2 style={styles.headerTitle}>{title}</h2>
          <button style={styles.closeButton} onClick={onClose} type="button">
            <X size={20} />
          </button>
        </div>

        {/* Breadcrumb navigation */}
        {currentPath !== "/" && (
          <div style={styles.breadcrumb}>
            <button
              style={styles.breadcrumbBackButton}
              onClick={handleNavigateBack}
              type="button"
            >
              <ArrowLeft size={12} />
              Back
            </button>
            <span style={styles.breadcrumbSeparator}>/</span>
            <button
              style={styles.breadcrumbItem}
              onClick={() => setCurrentPath("/")}
              type="button"
            >
              Media
            </button>
            {breadcrumbs.map((part, index) => (
              <span
                key={index}
                style={{ display: "flex", alignItems: "center" }}
              >
                <span style={styles.breadcrumbSeparator}>/</span>
                {index === breadcrumbs.length - 1 ? (
                  <span style={styles.breadcrumbCurrent}>{part}</span>
                ) : (
                  <button
                    style={styles.breadcrumbItem}
                    onClick={() =>
                      setCurrentPath(breadcrumbs.slice(0, index + 1).join("/"))
                    }
                    type="button"
                  >
                    {part}
                  </button>
                )}
              </span>
            ))}
          </div>
        )}

        {/* Toolbar */}
        <div style={styles.toolbar}>
          {/* Search */}
          <div style={styles.searchContainer}>
            <Search size={16} style={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search files..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={styles.searchInput}
            />
            {searchQuery && (
              <button
                style={styles.searchClear}
                onClick={() => setSearchQuery("")}
                type="button"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* View toggle */}
          <div style={styles.viewToggle}>
            <button
              style={{
                ...styles.viewButton,
                ...(viewMode === "grid" ? styles.viewButtonActive : {}),
              }}
              onClick={() => setViewMode("grid")}
              title="Grid view"
              type="button"
            >
              <Grid3X3 size={16} />
            </button>
            <button
              style={{
                ...styles.viewButton,
                ...(viewMode === "list" ? styles.viewButtonActive : {}),
              }}
              onClick={() => setViewMode("list")}
              title="List view"
              type="button"
            >
              <List size={16} />
            </button>
          </div>

          {/* Upload button */}
          <label style={styles.uploadLabel}>
            <input
              type="file"
              multiple
              accept={imagesOnly ? "image/*" : "*/*"}
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                if (files.length > 0) handleFilesDropped(files);
              }}
              style={{ display: "none" }}
              disabled={isLoading || isUploading}
            />
            <Upload size={16} />
            <span>UPLOAD</span>
          </label>
        </div>

        {/* Content */}
        <div style={styles.content}>
          {isLoading ? (
            <div style={styles.loadingContainer}>
              <Loader2
                size={32}
                style={{
                  animation: "spin 1s linear infinite",
                  marginBottom: "12px",
                }}
                color="#EC4815"
              />
              <p style={styles.loadingText}>Loading...</p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div style={styles.emptyContainer}>
              <CloudUpload
                size={48}
                style={styles.emptyIcon}
                strokeWidth={1.5}
              />
              <p style={styles.emptyTitle}>
                {searchQuery ? "No files found" : "No images in this folder"}
              </p>
              <p style={styles.emptySubtitle}>
                {searchQuery
                  ? "Try a different search term"
                  : "Drop files here or click Upload"}
              </p>
            </div>
          ) : viewMode === "grid" ? (
            <div style={styles.grid}>
              {filteredItems.map((item) => (
                <MediaPickerItem
                  key={item.id}
                  item={item}
                  viewMode={viewMode}
                  isSelected={selectedItem?.id === item.id}
                  onSelect={() => handleItemSelect(item)}
                  onFolderClick={
                    getFileTypeCategory(item.type, item.filename) === "folder"
                      ? () => handleNavigateToFolder(item.filename)
                      : undefined
                  }
                />
              ))}
            </div>
          ) : (
            <div style={styles.listContainer}>
              {filteredItems.map((item) => (
                <MediaPickerItem
                  key={item.id}
                  item={item}
                  viewMode={viewMode}
                  isSelected={selectedItem?.id === item.id}
                  onSelect={() => handleItemSelect(item)}
                  onFolderClick={
                    getFileTypeCategory(item.type, item.filename) === "folder"
                      ? () => handleNavigateToFolder(item.filename)
                      : undefined
                  }
                />
              ))}
            </div>
          )}

          {/* Drag overlay */}
          {isDragging && (
            <div style={styles.dragOverlay}>
              <CloudUpload
                size={48}
                style={styles.dragOverlayIcon}
                strokeWidth={1.5}
              />
              <p style={styles.dragOverlayText}>Drop files to upload</p>
            </div>
          )}

          {/* Uploading indicator */}
          {isUploading && (
            <div style={styles.uploadingOverlay}>
              <Loader2
                size={32}
                style={{
                  animation: "spin 1s linear infinite",
                  marginBottom: "12px",
                }}
                color="#EC4815"
              />
              <p style={styles.uploadingText}>Uploading...</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={styles.footer}>
          {/* Selected file info */}
          <div style={styles.footerSelection}>
            {selectedItem ? (
              <>
                <div style={styles.footerSelectionThumbnail}>
                  <img
                    src={selectedItem.src}
                    alt={selectedItem.filename}
                    style={styles.footerSelectionImage}
                  />
                </div>
                <div style={styles.footerSelectionInfo}>
                  <p style={styles.footerSelectionFilename}>
                    {selectedItem.filename}
                  </p>
                  <p style={styles.footerSelectionSize}>
                    {formatFileSize(selectedItem.size || 0)}
                  </p>
                </div>
              </>
            ) : (
              <p style={styles.footerNoSelection}>No image selected</p>
            )}
          </div>

          {/* Actions */}
          <div style={styles.footerActions}>
            <button
              style={styles.footerCancelButton}
              onClick={onClose}
              type="button"
            >
              Cancel
            </button>
            <button
              style={{
                ...styles.footerSelectButton,
                ...(!selectedItem ? styles.footerSelectButtonDisabled : {}),
              }}
              onClick={handleConfirm}
              disabled={!selectedItem}
              type="button"
            >
              Select Image
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
