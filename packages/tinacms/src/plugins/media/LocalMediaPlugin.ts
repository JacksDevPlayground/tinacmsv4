import { type MediaItem, defineMediaPlugin } from '@tinacms/core'

interface MediaFileResponse {
  id: string
  filename: string
  src: string
  size: number
  isFolder: boolean
  isProtected?: boolean
}

interface MediaListResponse {
  files: MediaFileResponse[]
}

interface MediaUploadResponse {
  file: MediaFileResponse
}

/**
 * Get the API URL from the window config (injected by CLI)
 */
function getApiUrl(): string {
  if (typeof window === 'undefined') {
    return 'http://localhost:4001'
  }
  // biome-ignore lint/suspicious/noExplicitAny: Window config is dynamically injected by CLI
  const config = (window as any).__TINA_CONFIG__
  if (config?.apiUrl) {
    // Extract base URL from GraphQL endpoint
    return config.apiUrl.replace('/graphql', '')
  }
  return 'http://localhost:4001'
}

/**
 * Local Media Plugin
 *
 * Uses the TinaCMS CLI's media API endpoints for local file storage.
 * Files are stored in the configured media directory (default: public/).
 */
export const LocalMediaPlugin = defineMediaPlugin({
  name: 'local',

  /**
   * Upload a file to the local media directory
   */
  async upload(file: File, directory?: string): Promise<MediaItem> {
    const apiUrl = getApiUrl()

    const formData = new FormData()
    formData.append('file', file)
    if (directory && directory !== '/') {
      formData.append('directory', directory)
    }

    const response = await fetch(`${apiUrl}/api/media`, {
      method: 'POST',
      body: formData,
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Upload failed: ${errorText}`)
    }

    const data = (await response.json()) as MediaUploadResponse

    return {
      id: data.file.id,
      filename: data.file.filename,
      src: data.file.src,
      type: 'file',
      size: data.file.size,
      previewSrc: data.file.src,
    }
  },

  /**
   * List files in the media directory
   */
  async list(path?: string): Promise<MediaItem[]> {
    const apiUrl = getApiUrl()

    const queryParams = path ? `?path=${encodeURIComponent(path)}` : ''
    const response = await fetch(`${apiUrl}/api/media${queryParams}`)

    if (!response.ok) {
      console.error('Failed to list media:', await response.text())
      return []
    }

    const data = (await response.json()) as MediaListResponse

    return data.files.map((file: MediaFileResponse) => ({
      id: file.id,
      filename: file.filename,
      src: file.src,
      type: file.isFolder ? 'folder' : 'file',
      size: file.size,
      previewSrc: file.src,
      // Pass through isProtected flag if present
      ...(file.isProtected !== undefined && { isProtected: file.isProtected }),
    }))
  },

  /**
   * Delete a file from the media directory
   */
  async delete(path: string): Promise<void> {
    const apiUrl = getApiUrl()

    // Extract filename from path (the path is the filename in local storage)
    const filename = path.split('/').pop() || path

    const response = await fetch(`${apiUrl}/api/media`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Delete failed: ${errorText}`)
    }
  },

  /**
   * Create a folder in the media directory
   */
  async createFolder(folderPath: string): Promise<MediaItem> {
    const apiUrl = getApiUrl()

    const response = await fetch(`${apiUrl}/api/media/folder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: folderPath }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Create folder failed: ${errorText}`)
    }

    const data = await response.json()

    return {
      id: `folder:${data.folder.path}`,
      filename: data.folder.name,
      src: '',
      type: 'folder',
    }
  },
})
