import { useTinaStore, type TinaStore, type NavigationSegment } from "tinacms";
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@tinacms/ui";
import { ChevronLeft, CornerDownRight } from "lucide-react";

interface FormBreadcrumbsProps {
  /** The root label to show (e.g., document name) */
  rootLabel?: string;
  /** Called when root is clicked */
  onRootClick?: () => void;
}

/**
 * Format a filename/label for display
 * - Removes file extensions
 * - Converts to title case
 * - Handles kebab-case and snake_case
 */
function formatLabel(label: string): string {
  // Remove file extension if present
  const withoutExt = label.replace(/\.[^/.]+$/, "");

  // Replace hyphens and underscores with spaces, then title case
  return withoutExt
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Breadcrumb navigation for nested form editing
 * Shows a "Back" button + breadcrumb path when nested
 * Shows: < Back | Root > ... (dropdown with middle segments) > Current
 * The dropdown contains all segments with visual hierarchy indication
 */
export function FormBreadcrumbs({
  rootLabel = "Document",
  onRootClick,
}: FormBreadcrumbsProps) {
  const navigationPath = useTinaStore(
    (state: TinaStore) => state.navigationPath,
  );
  const navigateToRoot = useTinaStore(
    (state: TinaStore) => state.navigateToRoot,
  );
  const navigateToIndex = useTinaStore(
    (state: TinaStore) => state.navigateToIndex,
  );
  const navigateBack = useTinaStore((state: TinaStore) => state.navigateBack);

  // Don't render if we're at the root level
  if (navigationPath.length === 0) {
    return null;
  }

  const handleRootClick = () => {
    navigateToRoot();
    onRootClick?.();
  };

  const handleBackClick = () => {
    navigateBack();
  };

  const handleSegmentClick = (index: number) => {
    navigateToIndex(index);
  };

  const getSegmentLabel = (segment: NavigationSegment): string => {
    // For array items, show preview (e.g., item title) if available, else label + index
    if (segment.index !== undefined) {
      if (segment.preview) {
        return segment.preview;
      }
      return `${segment.label} [${segment.index + 1}]`;
    }

    // For object fields, always show the field label
    return segment.label;
  };

  // Format the root label for display
  const formattedRootLabel = formatLabel(rootLabel);

  // Current segment is always the last one
  const currentSegment = navigationPath[navigationPath.length - 1]!;

  // Middle segments go in the dropdown (all except the last)
  const middleSegments = navigationPath.slice(0, -1);
  const hasMiddleSegments = middleSegments.length > 0;

  return (
    <div className="flex items-center border-b border-gray-200 bg-white">
      {/* Back Button */}
      <button
        type="button"
        onClick={handleBackClick}
        className="flex items-center gap-1.5 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors border-r border-gray-200"
      >
        <ChevronLeft className="h-4 w-4" />
        Back
      </button>

      {/* Breadcrumb Path */}
      <Breadcrumb className="px-4 py-3">
        <BreadcrumbList>
          {/* Root/Home item */}
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <button
                type="button"
                onClick={handleRootClick}
                className="text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline underline-offset-2 transition-colors"
              >
                {formattedRootLabel}
              </button>
            </BreadcrumbLink>
          </BreadcrumbItem>

          {/* Ellipsis dropdown with middle segments (if any) */}
          {hasMiddleSegments && (
            <>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <DropdownMenu>
                  <DropdownMenuTrigger className="flex items-center gap-1 text-blue-600 hover:text-blue-800 hover:underline underline-offset-2">
                    <BreadcrumbEllipsis className="size-4" />
                    <span className="sr-only">Toggle menu</span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="min-w-[200px]">
                    <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
                      Navigation Path
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {/* Root item in dropdown */}
                    <DropdownMenuItem
                      onClick={handleRootClick}
                      className="font-medium"
                    >
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <span className="w-4 text-center text-[10px] font-mono">
                          0
                        </span>
                      </span>
                      {formattedRootLabel}
                    </DropdownMenuItem>
                    {/* Middle segments with visual hierarchy */}
                    {middleSegments.map((segment, index) => (
                      <DropdownMenuItem
                        key={`${segment.name}-${segment.index ?? index}`}
                        onClick={() => handleSegmentClick(index)}
                        className="group"
                      >
                        <span className="flex items-center gap-2 text-muted-foreground">
                          <span className="w-4 text-center text-[10px] font-mono">
                            {index + 1}
                          </span>
                          <CornerDownRight className="size-3 opacity-40" />
                        </span>
                        <span className="truncate">
                          {getSegmentLabel(segment)}
                        </span>
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    {/* Current segment (highlighted) */}
                    <div className="px-2 py-1.5 text-sm flex items-center gap-2 bg-accent/50 rounded-sm mx-1 mb-1">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <span className="w-4 text-center text-[10px] font-mono">
                          {middleSegments.length + 1}
                        </span>
                        <CornerDownRight className="size-3 opacity-40" />
                      </span>
                      <span className="font-medium truncate">
                        {getSegmentLabel(currentSegment)}
                      </span>
                      <span className="ml-auto text-[10px] uppercase tracking-wider text-muted-foreground">
                        current
                      </span>
                    </div>
                  </DropdownMenuContent>
                </DropdownMenu>
              </BreadcrumbItem>
            </>
          )}

          {/* Current segment (always visible) */}
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="text-sm font-medium text-gray-900">
              {getSegmentLabel(currentSegment)}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  );
}
