import { z } from "zod";

// =============================================================================
// Framework Adapter Types
// =============================================================================
// These types define the contract for framework-specific implementations
// that power TinaCMS visual editing across React, Vue, Svelte, etc.

// =============================================================================
// useTina Hook Types
// =============================================================================

/**
 * Props passed to the useTina hook for reactive data binding
 */
export interface UseTinaProps<T extends object = Record<string, unknown>> {
  /** GraphQL query string */
  query: string;
  /** GraphQL query variables */
  variables: Record<string, unknown>;
  /** Initial data from SSR/SSG */
  data: T;
}

/**
 * Result returned from the useTina hook
 */
export interface UseTinaResult<T extends object = Record<string, unknown>> {
  /** Current document data (synced with editor when in edit mode) */
  data: T;
  /** Whether data is currently being loaded/refreshed */
  isLoading: boolean;
  /** Whether an error occurred */
  isError: boolean;
  /** Error details (if isError is true) */
  error?: {
    message: string;
    code?: string;
  };
  /** Whether the user is in edit mode */
  isEditing: boolean;
}

// =============================================================================
// Visual Editing Types
// =============================================================================

/**
 * Options for visual editing behavior
 */
export interface VisualEditingOptions {
  /** Whether visual editing is enabled (default: true) */
  enabled?: boolean;
  /** Custom CSS selector for editable elements */
  selector?: string;
  /** Callback when a field is clicked */
  onFieldClick?: (fieldName: string) => void;
}

/**
 * Result returned from the useVisualEditing hook
 */
export interface VisualEditingResult {
  /** Whether the user is in edit mode */
  isEditing: boolean;
  /** Currently selected field path (null if none) */
  selectedField: string | null;
  /** Handler to call when a field is clicked */
  onClick: (fieldName: string) => void;
}

// =============================================================================
// Router Integration Types
// =============================================================================

/**
 * Router instance returned by useRouter
 * Minimal interface that works across frameworks
 */
export interface RouterInstance {
  /** Current pathname */
  pathname: string;
  /** Current query parameters */
  query: Record<string, string | string[] | undefined>;
  /** Push a new route */
  push: (path: string) => void | Promise<void>;
  /** Replace current route */
  replace: (path: string) => void | Promise<void>;
  /** Go back in history */
  back: () => void;
}

/**
 * Props for Link component
 */
export interface LinkProps {
  /** Target URL */
  href: string;
  /** Child elements */
  children?: unknown;
  /** Additional class names */
  className?: string;
  /** Link target */
  target?: string;
  /** Link rel attribute */
  rel?: string;
}

/**
 * Router adapter for framework-specific navigation
 */
export interface RouterAdapter {
  /** Hook to get router instance */
  useRouter: () => RouterInstance;
  /** Link component for navigation */
  Link: unknown; // ComponentType varies by framework
  /** Programmatic navigation function */
  navigate: (path: string) => void | Promise<void>;
}

// =============================================================================
// Data Fetching Types
// =============================================================================

/**
 * Data fetching helpers for SSR/SSG scenarios
 */
export interface DataFetchingAdapter {
  /** Fetch data at build time (SSG) */
  getStaticProps?: <T>(
    query: string,
    variables?: Record<string, unknown>,
  ) => Promise<T>;
  /** Fetch data at request time (SSR) */
  getServerSideProps?: <T>(
    query: string,
    variables?: Record<string, unknown>,
  ) => Promise<T>;
}

// =============================================================================
// TinaMarkdown Types
// =============================================================================

/**
 * Props for TinaMarkdown component
 */
export interface TinaMarkdownProps {
  /** Rich text content from Tina */
  content: unknown;
  /** Custom component overrides */
  components?: Record<string, unknown>;
}

// =============================================================================
// Framework Adapter Definition
// =============================================================================

/**
 * Complete definition for a framework adapter
 * This is the input to defineFrameworkAdapter()
 */
export interface FrameworkAdapterDefinition {
  /** Unique name for the adapter (e.g., 'react', 'vue', 'svelte') */
  name: string;

  /**
   * Reactive data hook - framework-specific implementation
   * This is the core hook that connects content to the editor
   */
  useTina: <T extends object>(props: UseTinaProps<T>) => UseTinaResult<T>;

  /**
   * Visual editing hook - click-to-edit functionality
   * Optional: enables field selection in the preview
   */
  useVisualEditing?: (options?: VisualEditingOptions) => VisualEditingResult;

  /**
   * Router integration for admin navigation
   * Optional: provides navigation capabilities
   */
  router?: RouterAdapter;

  /**
   * SSR/SSG data fetching helpers
   * Optional: framework-specific data fetching patterns
   */
  dataFetching?: DataFetchingAdapter;

  /**
   * Framework-specific TinaMarkdown renderer
   * Optional: override the default markdown renderer
   */
  TinaMarkdown?: unknown; // ComponentType varies by framework
}

/**
 * The finalized framework adapter with metadata
 * This is what defineFrameworkAdapter() returns
 */
export interface FrameworkAdapter extends FrameworkAdapterDefinition {
  /** Adapter version for compatibility checks */
  readonly __version: string;
  /** Type discriminator for runtime checks */
  readonly __type: "framework-adapter";
}

// =============================================================================
// Zod Schemas for Validation
// =============================================================================

/**
 * Schema for validating adapter name
 */
export const AdapterNameSchema = z
  .string()
  .min(1, "Adapter name cannot be empty")
  .regex(
    /^[a-z][a-z0-9-]*$/,
    "Adapter name must start with a letter and contain only lowercase letters, numbers, and hyphens",
  );

/**
 * Partial schema for FrameworkAdapterDefinition
 * Full validation happens at runtime since functions can't be validated by Zod
 */
export const FrameworkAdapterDefinitionSchema = z.object({
  name: AdapterNameSchema,
  // Functions are validated at runtime, not with Zod
  useTina: z.function().optional(),
  useVisualEditing: z.function().optional(),
  router: z
    .object({
      useRouter: z.function(),
      Link: z.unknown(),
      navigate: z.function(),
    })
    .optional(),
  dataFetching: z
    .object({
      getStaticProps: z.function().optional(),
      getServerSideProps: z.function().optional(),
    })
    .optional(),
  TinaMarkdown: z.unknown().optional(),
});

// =============================================================================
// Iframe Communication Protocol
// =============================================================================
// TCP-like handshake and message protocol between iframe (site) and admin panel

/**
 * Protocol version for compatibility checking
 * v1.1.0 - Added branch awareness and loading/error states
 */
export const TINA_PROTOCOL_VERSION = "1.1.0";

/**
 * Message types for iframe <-> admin communication
 */
export type TinaMessageType =
  // Connection handshake (TCP-like SYN/SYN-ACK/ACK)
  | "tina:syn" // Site sends SYN to initiate connection
  | "tina:syn-ack" // Admin responds with SYN-ACK
  | "tina:ack" // Site confirms with ACK, connection established
  // Document routing
  | "tina:route-change" // Site notifies admin of route change
  | "tina:document-request" // Admin requests document info for current route
  | "tina:document-info" // Site responds with document info
  // Form synchronization
  | "tina:form-change" // Admin sends form changes to site
  | "tina:form-save" // Admin notifies site of save
  | "tina:form-reset" // Admin notifies site of reset
  // Field selection (visual editing)
  | "tina:field-select" // Site notifies admin of field click
  | "tina:field-focus" // Admin tells site to highlight field
  | "tina:field-blur" // Admin tells site to remove highlight
  // Status updates (v1.1.0)
  | "tina:status" // Site reports loading/error states
  // Branch management (v1.1.0)
  | "tina:branch-switch" // Admin notifies site to switch branches
  | "tina:branch-switched" // Site confirms branch switch complete
  // Errors
  | "tina:error"; // Error message

/**
 * Base message structure for all Tina messages
 */
export interface TinaMessageBase {
  /** Message type identifier */
  type: TinaMessageType;
  /** Protocol version for compatibility */
  version: string;
  /** Unique message ID for request/response matching */
  id: string;
  /** Timestamp of message creation */
  timestamp: number;
}

// -----------------------------------------------------------------------------
// Connection Handshake Messages
// -----------------------------------------------------------------------------

/**
 * SYN message - Site initiates connection
 */
export interface TinaSynMessage extends TinaMessageBase {
  type: "tina:syn";
  payload: {
    /** URL of the site */
    origin: string;
    /** Current pathname */
    pathname: string;
    /** Framework adapter name (e.g., 'react', 'vue') */
    framework: string;
  };
}

/**
 * SYN-ACK message - Admin acknowledges and confirms
 */
export interface TinaSynAckMessage extends TinaMessageBase {
  type: "tina:syn-ack";
  payload: {
    /** Admin panel origin */
    origin: string;
    /** Session ID for this connection */
    sessionId: string;
    /** Collections with routers configured */
    routerCollections: string[];
    /** Branch information (v1.1.0) */
    branch?: {
      /** Currently active branch */
      current: string;
      /** Available branches (for UI, optional) */
      available?: string[];
      /** Whether branching is enabled */
      enabled: boolean;
    };
  };
}

/**
 * ACK message - Site confirms connection
 */
export interface TinaAckMessage extends TinaMessageBase {
  type: "tina:ack";
  payload: {
    /** Session ID from SYN-ACK */
    sessionId: string;
    /** Connection is now established */
    connected: true;
  };
}

// -----------------------------------------------------------------------------
// Document Routing Messages
// -----------------------------------------------------------------------------

/**
 * Route change message - Site notifies admin of navigation
 */
export interface TinaRouteChangeMessage extends TinaMessageBase {
  type: "tina:route-change";
  payload: {
    /** New pathname */
    pathname: string;
    /** Search params */
    searchParams: Record<string, string>;
  };
}

/**
 * Document request - Admin asks site for document info
 */
export interface TinaDocumentRequestMessage extends TinaMessageBase {
  type: "tina:document-request";
  payload: {
    /** Current pathname to resolve */
    pathname: string;
  };
}

/**
 * Document info response - Site tells admin what document is loaded
 */
export interface TinaDocumentInfoMessage extends TinaMessageBase {
  type: "tina:document-info";
  payload: {
    /** Whether a document was found for this route */
    found: boolean;
    /** Collection name (if found) */
    collection?: string;
    /** Document slug/filename (if found) */
    document?: string;
    /** Folder path within collection (if applicable) */
    folder?: string;
    /** GraphQL query used */
    query?: string;
    /** GraphQL variables */
    variables?: Record<string, unknown>;
  };
}

// -----------------------------------------------------------------------------
// Form Synchronization Messages
// -----------------------------------------------------------------------------

/**
 * Form change message - Admin sends updates to site
 */
export interface TinaFormChangeMessage extends TinaMessageBase {
  type: "tina:form-change";
  payload: {
    /** Collection name */
    collection: string;
    /** Document identifier */
    document: string;
    /** Changed form data (partial or full) */
    data: Record<string, unknown>;
    /** Specific field path that changed (for targeted updates) */
    fieldPath?: string;
  };
}

/**
 * Form save message - Admin saved the document
 */
export interface TinaFormSaveMessage extends TinaMessageBase {
  type: "tina:form-save";
  payload: {
    /** Collection name */
    collection: string;
    /** Document identifier */
    document: string;
    /** Whether save was successful */
    success: boolean;
  };
}

/**
 * Form reset message - Admin reset the form
 */
export interface TinaFormResetMessage extends TinaMessageBase {
  type: "tina:form-reset";
  payload: {
    /** Collection name */
    collection: string;
    /** Document identifier */
    document: string;
  };
}

// -----------------------------------------------------------------------------
// Field Selection Messages
// -----------------------------------------------------------------------------

/**
 * Field select message - Site notifies admin of field click
 */
export interface TinaFieldSelectMessage extends TinaMessageBase {
  type: "tina:field-select";
  payload: {
    /** Field path (e.g., "title", "author.name", "blocks[0].heading") */
    fieldPath: string;
    /** Element bounding rect for positioning */
    rect?: {
      top: number;
      left: number;
      width: number;
      height: number;
    };
  };
}

/**
 * Field focus message - Admin tells site to highlight field
 */
export interface TinaFieldFocusMessage extends TinaMessageBase {
  type: "tina:field-focus";
  payload: {
    /** Field path to highlight */
    fieldPath: string;
  };
}

/**
 * Field blur message - Admin tells site to remove highlight
 */
export interface TinaFieldBlurMessage extends TinaMessageBase {
  type: "tina:field-blur";
  payload: {
    /** Field path to un-highlight */
    fieldPath: string;
  };
}

// -----------------------------------------------------------------------------
// Status Messages (v1.1.0)
// -----------------------------------------------------------------------------

/**
 * Status codes for site status updates
 */
export type TinaStatusCode =
  | "idle" // No pending operations
  | "loading" // Data is being fetched
  | "error" // An error occurred
  | "stale"; // Data may be out of date

/**
 * Status message - Site reports its current state
 * This allows the admin to show loading spinners, error messages, etc.
 */
export interface TinaStatusMessage extends TinaMessageBase {
  type: "tina:status";
  payload: {
    /** Current status code */
    status: TinaStatusCode;
    /** Whether data is currently loading */
    isLoading: boolean;
    /** Whether there's an error */
    isError: boolean;
    /** Error details (if isError is true) */
    error?: {
      /** Error message */
      message: string;
      /** Error code (e.g., 'NETWORK_ERROR', 'NOT_FOUND') */
      code?: string;
      /** Whether the error is recoverable */
      recoverable?: boolean;
    };
    /** Document context (what document this status applies to) */
    document?: {
      collection: string;
      relativePath: string;
    };
  };
}

// -----------------------------------------------------------------------------
// Branch Management Messages (v1.1.0)
// -----------------------------------------------------------------------------

/**
 * Branch switch message - Admin tells site to switch branches
 * The site should refetch its data from the new branch
 */
export interface TinaBranchSwitchMessage extends TinaMessageBase {
  type: "tina:branch-switch";
  payload: {
    /** Target branch to switch to */
    branch: string;
    /** Previous branch (for potential rollback) */
    previousBranch?: string;
    /** Whether to reload the page (vs. just refetch data) */
    reload?: boolean;
  };
}

/**
 * Branch switched confirmation - Site confirms branch switch complete
 */
export interface TinaBranchSwitchedMessage extends TinaMessageBase {
  type: "tina:branch-switched";
  payload: {
    /** The branch now active */
    branch: string;
    /** Whether the switch was successful */
    success: boolean;
    /** Error message if switch failed */
    error?: string;
  };
}

// -----------------------------------------------------------------------------
// Error Messages
// -----------------------------------------------------------------------------

/**
 * Error message
 */
export interface TinaErrorMessage extends TinaMessageBase {
  type: "tina:error";
  payload: {
    /** Error code */
    code: string;
    /** Human-readable error message */
    message: string;
    /** Related message ID (if error is response to a request) */
    relatedMessageId?: string;
  };
}

/**
 * Union of all Tina message types
 */
export type TinaMessage =
  | TinaSynMessage
  | TinaSynAckMessage
  | TinaAckMessage
  | TinaRouteChangeMessage
  | TinaDocumentRequestMessage
  | TinaDocumentInfoMessage
  | TinaFormChangeMessage
  | TinaFormSaveMessage
  | TinaFormResetMessage
  | TinaFieldSelectMessage
  | TinaFieldFocusMessage
  | TinaFieldBlurMessage
  | TinaStatusMessage
  | TinaBranchSwitchMessage
  | TinaBranchSwitchedMessage
  | TinaErrorMessage;

/**
 * Connection state for the iframe communication
 */
export type TinaConnectionState =
  | "disconnected" // No connection
  | "connecting" // SYN sent, waiting for SYN-ACK
  | "confirming" // SYN-ACK received, sending ACK
  | "connected" // Connection established
  | "error"; // Connection failed

/**
 * Connection info maintained by both sides
 */
export interface TinaConnectionInfo {
  /** Current connection state */
  state: TinaConnectionState;
  /** Session ID (set after SYN-ACK) */
  sessionId: string | null;
  /** Remote origin */
  remoteOrigin: string | null;
  /** Last activity timestamp */
  lastActivity: number;
  /** Number of retry attempts */
  retryCount: number;
  /** Branch info from admin (v1.1.0) */
  branch?: {
    current: string;
    available?: string[];
    enabled: boolean;
  };
}

// =============================================================================
// Helper Functions for Message Creation
// =============================================================================

/**
 * Generate a unique message ID
 */
export function generateMessageId(): string {
  return `tina_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Create a base message with common fields.
 * Use with spread operator to create specific message types.
 *
 * @example
 * ```ts
 * const synMessage: TinaSynMessage = {
 *   ...createMessageBase("tina:syn"),
 *   payload: { origin, pathname, framework },
 * };
 * ```
 */
export function createMessageBase<T extends TinaMessageType>(
  type: T,
): { type: T; version: string; id: string; timestamp: number } {
  return {
    type,
    version: TINA_PROTOCOL_VERSION,
    id: generateMessageId(),
    timestamp: Date.now(),
  };
}

/**
 * Type guard to check if a message is a Tina message
 */
export function isTinaMessage(data: unknown): data is TinaMessage {
  if (typeof data !== "object" || data === null) return false;
  const msg = data as Record<string, unknown>;
  return (
    typeof msg.type === "string" &&
    msg.type.startsWith("tina:") &&
    typeof msg.version === "string" &&
    typeof msg.id === "string" &&
    typeof msg.timestamp === "number"
  );
}
