import { defineFieldPlugin } from "@tinacms/core";
import type { ReferenceField } from "@tinacms/core";
import React, { useState, useCallback, useEffect, useMemo } from "react";
import {
  ChevronDown,
  Search,
  X,
  FileText,
  Loader2,
  ExternalLink,
} from "lucide-react";
import { useTinaStore, type DocumentInfo } from "../../store";

// Get API URL from window config (injected by CLI/app)
function getApiUrl(): string {
  if (typeof window === "undefined") return "http://localhost:4001/graphql";
  const config = (window as any).__TINA_CONFIG__;
  if (config?.apiUrl) return config.apiUrl;
  return "http://localhost:4001/graphql";
}

const API_URL = getApiUrl();

/**
 * Helper to make GraphQL requests with fetch
 */
async function graphqlRequest<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(`GraphQL request failed: ${response.statusText}`);
  }

  const result = await response.json();
  if (result.errors) {
    throw new Error(result.errors[0]?.message || "GraphQL error");
  }

  return result.data as T;
}

/**
 * ReferenceFieldPlugin - Brutalist Design
 *
 * Features:
 * - Dropdown to select documents from referenced collections
 * - Search/filter within the dropdown
 * - Shows document title or path
 * - Clear button to remove reference
 * - Uses store for caching document lists
 */
export const ReferenceFieldPlugin = defineFieldPlugin<string>({
  name: "reference",
  Component: ({ field, value, onChange, error, disabled }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedDocument, setSelectedDocument] =
      useState<DocumentInfo | null>(null);

    // Store access for caching
    const documentsByCollection = useTinaStore(
      (state) => state.documentsByCollection,
    );
    const setCollectionLoading = useTinaStore(
      (state) => state.setCollectionLoading,
    );
    const setCollectionDocuments = useTinaStore(
      (state) => state.setCollectionDocuments,
    );
    const setCollectionError = useTinaStore(
      (state) => state.setCollectionError,
    );
    const getCollectionDocuments = useTinaStore(
      (state) => state.getCollectionDocuments,
    );

    // Store actions for navigating to referenced document
    const selectCollection = useTinaStore((state) => state.selectCollection);
    const selectDocument = useTinaStore((state) => state.selectDocument);

    // Get the reference field definition with collections
    const referenceField = field as ReferenceField;
    const collections = referenceField.collections || [];

    // Compute combined documents from all referenced collections
    const allDocuments = useMemo(() => {
      const docs: DocumentInfo[] = [];
      for (const collectionName of collections) {
        const collectionData = documentsByCollection[collectionName];
        if (collectionData?.documents) {
          docs.push(...collectionData.documents);
        }
      }
      return docs;
    }, [documentsByCollection, collections]);

    // Check if any collection is loading
    const isLoading = useMemo(() => {
      return collections.some((collectionName) => {
        const collectionData = documentsByCollection[collectionName];
        return collectionData?.isLoading ?? false;
      });
    }, [documentsByCollection, collections]);

    // Load documents when dropdown opens
    useEffect(() => {
      if (!isOpen || collections.length === 0) return;

      async function loadCollectionDocuments(collectionName: string) {
        // Check if we have fresh cached data
        const cached = getCollectionDocuments(collectionName);
        if (cached && cached.documents.length > 0) {
          return; // Use cached data
        }

        setCollectionLoading(collectionName, true);

        try {
          // Use recursive=true to get all documents including those in subfolders
          const query = `
            query GetDocuments($collection: String!) {
              documents(collection: $collection, recursive: true) {
                edges {
                  node {
                    id
                    filename
                    basename
                    relativePath
                    title
                    isFolder
                  }
                }
              }
            }
          `;

          const result = await graphqlRequest<any>(query, {
            collection: collectionName,
          });

          // Filter out any folders (shouldn't have any with recursive=true, but just in case)
          const docs: DocumentInfo[] =
            result.documents?.edges
              ?.filter((edge: any) => !edge.node.isFolder)
              ?.map((edge: any) => ({
                id: `${collectionName}/${edge.node.relativePath}`,
                relativePath: edge.node.relativePath,
                title: edge.node.title,
                basename: edge.node.basename,
                collection: collectionName,
              })) || [];

          setCollectionDocuments(collectionName, docs);
        } catch (err) {
          console.error(`Failed to load documents for ${collectionName}:`, err);
          setCollectionError(
            collectionName,
            err instanceof Error ? err.message : "Failed to load documents",
          );
        }
      }

      // Load all collections in parallel
      Promise.all(
        collections.map((collectionName) =>
          loadCollectionDocuments(collectionName),
        ),
      );
    }, [
      isOpen,
      collections,
      getCollectionDocuments,
      setCollectionLoading,
      setCollectionDocuments,
      setCollectionError,
    ]);

    // Find the selected document from value
    useEffect(() => {
      if (!value) {
        setSelectedDocument(null);
        return;
      }

      // Try to find the document in loaded docs
      const found = allDocuments.find(
        (doc) => doc.id === value || doc.relativePath === value,
      );
      if (found) {
        setSelectedDocument(found);
      } else if (value) {
        // Create a placeholder for the value
        setSelectedDocument({
          id: value,
          relativePath: value,
          basename: value.split("/").pop() || value,
          collection: collections[0] || "",
        });
      }
    }, [value, allDocuments, collections]);

    // Filter documents by search
    const filteredDocuments = useMemo(() => {
      if (!searchQuery) return allDocuments;

      const query = searchQuery.toLowerCase();
      return allDocuments.filter(
        (doc) =>
          doc.basename.toLowerCase().includes(query) ||
          doc.title?.toLowerCase().includes(query) ||
          doc.relativePath.toLowerCase().includes(query),
      );
    }, [allDocuments, searchQuery]);

    const handleSelect = useCallback(
      (doc: DocumentInfo) => {
        onChange(doc.relativePath);
        setSelectedDocument(doc);
        setIsOpen(false);
        setSearchQuery("");
      },
      [onChange],
    );

    const handleClear = useCallback(() => {
      onChange("");
      setSelectedDocument(null);
    }, [onChange]);

    const handleToggle = useCallback(() => {
      if (!disabled) {
        setIsOpen((prev) => !prev);
      }
    }, [disabled]);

    // Navigate to the referenced document
    const handleGoToReference = useCallback(() => {
      if (!selectedDocument) return;

      // Select the collection first, then the document
      selectCollection(selectedDocument.collection);
      // Small delay to ensure collection is selected first
      setTimeout(() => {
        selectDocument(selectedDocument.relativePath);
      }, 50);
    }, [selectedDocument, selectCollection, selectDocument]);

    // Close dropdown when clicking outside
    useEffect(() => {
      if (!isOpen) return;

      const handleClickOutside = (e: MouseEvent) => {
        const target = e.target as Element;
        if (!target.closest("[data-reference-field]")) {
          setIsOpen(false);
        }
      };

      document.addEventListener("mousedown", handleClickOutside);
      return () =>
        document.removeEventListener("mousedown", handleClickOutside);
    }, [isOpen]);

    const hasValue = value && value.trim() !== "";

    return (
      <div style={styles.fieldWrapper} data-reference-field>
        <label style={styles.label}>
          {field.label || field.name}
          {field.required && <span style={styles.required}>*</span>}
        </label>
        {field.description && (
          <p style={styles.description}>{field.description}</p>
        )}

        {/* Collections info */}
        <div style={styles.collectionsInfo}>
          References: {collections.join(", ") || "No collections specified"}
        </div>

        {/* Dropdown trigger */}
        <div style={styles.dropdownContainer}>
          <div
            style={{
              ...styles.dropdownTrigger,
              ...(isOpen ? styles.dropdownTriggerOpen : {}),
              ...(error ? styles.dropdownTriggerError : {}),
              ...(disabled ? styles.dropdownTriggerDisabled : {}),
            }}
          >
            <div
              role="button"
              tabIndex={disabled ? -1 : 0}
              style={styles.dropdownClickArea}
              onClick={handleToggle}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleToggle();
                }
              }}
            >
              <div style={styles.dropdownValue}>
                {hasValue ? (
                  <>
                    <FileText
                      size={14}
                      style={{ opacity: 0.6, flexShrink: 0 }}
                    />
                    <span style={styles.selectedText}>
                      {selectedDocument?.title ||
                        selectedDocument?.basename ||
                        value}
                    </span>
                  </>
                ) : (
                  <span style={styles.placeholder}>Select a document...</span>
                )}
              </div>
              <ChevronDown
                size={16}
                style={{
                  transform: isOpen ? "rotate(180deg)" : "rotate(0)",
                  transition: "transform 0.15s ease",
                  opacity: 0.6,
                }}
              />
            </div>
            <div style={styles.dropdownActions}>
              {hasValue && !disabled && (
                <>
                  <button
                    type="button"
                    style={styles.goToButton}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleGoToReference();
                    }}
                    title="Go to referenced document"
                  >
                    <ExternalLink size={14} />
                  </button>
                  <button
                    type="button"
                    style={styles.clearButton}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleClear();
                    }}
                    title="Clear selection"
                  >
                    <X size={14} />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Dropdown menu */}
          {isOpen && (
            <div style={styles.dropdownMenu}>
              {/* Search input */}
              <div style={styles.searchContainer}>
                <Search size={14} style={{ opacity: 0.4, flexShrink: 0 }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search documents..."
                  style={styles.searchInput}
                  autoFocus
                />
                {searchQuery && (
                  <button
                    type="button"
                    style={styles.searchClear}
                    onClick={() => setSearchQuery("")}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              {/* Documents list */}
              <div style={styles.documentsList}>
                {isLoading ? (
                  <div style={styles.loadingState}>
                    <Loader2
                      size={18}
                      style={{ animation: "spin 1s linear infinite" }}
                    />
                    <span>Loading documents...</span>
                  </div>
                ) : filteredDocuments.length === 0 ? (
                  <div style={styles.emptyState}>
                    {searchQuery
                      ? "No documents match your search"
                      : "No documents found"}
                  </div>
                ) : (
                  filteredDocuments.map((doc) => {
                    const isSelected =
                      value === doc.relativePath || value === doc.id;

                    return (
                      <button
                        key={doc.id}
                        type="button"
                        style={{
                          ...styles.documentItem,
                          ...(isSelected ? styles.documentItemSelected : {}),
                        }}
                        onClick={() => handleSelect(doc)}
                      >
                        <FileText
                          size={14}
                          style={{ opacity: 0.5, flexShrink: 0 }}
                        />
                        <div style={styles.documentInfo}>
                          <span style={styles.documentTitle}>
                            {doc.title || doc.basename}
                          </span>
                          <span style={styles.documentPath}>
                            {doc.collection}/{doc.relativePath}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {error && <p style={styles.error}>{error}</p>}
      </div>
    );
  },
  validate: (value, field) => {
    if (field.required && !value) {
      return `${field.label || field.name} is required`;
    }
    return null;
  },
  defaultValue: "",
});

// Keyframe animation for spinner
const spinKeyframes = `
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
`;

// Inject keyframes into document
if (typeof document !== "undefined") {
  const styleId = "reference-field-styles";
  if (!document.getElementById(styleId)) {
    const style = document.createElement("style");
    style.id = styleId;
    style.textContent = spinKeyframes;
    document.head.appendChild(style);
  }
}

const styles: Record<string, React.CSSProperties> = {
  fieldWrapper: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    position: "relative",
  },
  label: {
    fontSize: "10px",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.1em",
    color: "#525252",
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
  required: {
    color: "#dc2626",
    marginLeft: "4px",
  },
  description: {
    fontSize: "12px",
    color: "#737373",
    margin: 0,
    lineHeight: 1.4,
  },
  collectionsInfo: {
    fontSize: "10px",
    color: "#a3a3a3",
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
  dropdownContainer: {
    position: "relative",
  },
  dropdownTrigger: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    fontSize: "13px",
    fontFamily: "inherit",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "#d4d4d4",
    borderRadius: "4px",
    backgroundColor: "#ffffff",
    color: "#0a0a0a",
    transition: "border-color 0.15s ease, box-shadow 0.15s ease",
    textAlign: "left",
  },
  dropdownClickArea: {
    flex: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "10px 12px",
    cursor: "pointer",
    minWidth: 0,
  },
  dropdownTriggerOpen: {
    borderColor: "#3b82f6",
    boxShadow: "0 0 0 3px rgba(59, 130, 246, 0.2)",
  },
  dropdownTriggerError: {
    borderColor: "#dc2626",
  },
  dropdownTriggerDisabled: {
    opacity: 0.5,
    backgroundColor: "#f5f5f5",
    pointerEvents: "none",
  },
  dropdownValue: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    flex: 1,
    minWidth: 0,
  },
  selectedText: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  placeholder: {
    color: "#a3a3a3",
  },
  dropdownActions: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    flexShrink: 0,
    paddingRight: "8px",
  },
  clearButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "20px",
    height: "20px",
    padding: 0,
    border: "none",
    backgroundColor: "#f5f5f5",
    color: "#737373",
    borderRadius: "4px",
    cursor: "pointer",
    transition: "background-color 0.15s ease, color 0.15s ease",
  },
  goToButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "20px",
    height: "20px",
    padding: 0,
    border: "none",
    backgroundColor: "#e0f2fe",
    color: "#0369a1",
    borderRadius: "4px",
    cursor: "pointer",
    transition: "background-color 0.15s ease, color 0.15s ease",
  },
  dropdownMenu: {
    position: "absolute",
    top: "100%",
    left: 0,
    right: 0,
    marginTop: "4px",
    backgroundColor: "#ffffff",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "#d4d4d4",
    borderRadius: "4px",
    boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
    zIndex: 100,
    overflow: "hidden",
  },
  searchContainer: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "8px 12px",
    borderBottom: "1px solid #e5e5e5",
  },
  searchInput: {
    flex: 1,
    padding: "4px 0",
    fontSize: "13px",
    border: "none",
    outline: "none",
    backgroundColor: "transparent",
  },
  searchClear: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "16px",
    height: "16px",
    padding: 0,
    border: "none",
    backgroundColor: "transparent",
    color: "#a3a3a3",
    cursor: "pointer",
  },
  documentsList: {
    maxHeight: "240px",
    overflowY: "auto",
  },
  documentItem: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    width: "100%",
    padding: "10px 12px",
    fontSize: "13px",
    border: "none",
    backgroundColor: "transparent",
    cursor: "pointer",
    textAlign: "left",
    transition: "background-color 0.1s ease",
  },
  documentItemSelected: {
    backgroundColor: "#fff7ed",
  },
  documentInfo: {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
    flex: 1,
    minWidth: 0,
  },
  documentTitle: {
    fontSize: "13px",
    fontWeight: 500,
    color: "#0a0a0a",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  documentPath: {
    fontSize: "10px",
    color: "#a3a3a3",
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  loadingState: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    padding: "24px",
    color: "#737373",
    fontSize: "12px",
  },
  emptyState: {
    padding: "24px",
    textAlign: "center",
    color: "#a3a3a3",
    fontSize: "12px",
  },
  error: {
    fontSize: "11px",
    color: "#dc2626",
    margin: 0,
    fontFamily: "ui-monospace, 'SF Mono', Monaco, 'Cascadia Mono', monospace",
  },
};
