import {
  ArrayFieldPlugin,
  BooleanFieldPlugin,
  DatetimeFieldPlugin,
  ImageFieldPlugin,
  NumberFieldPlugin,
  ObjectFieldPlugin,
  ReferenceFieldPlugin,
  SelectFieldPlugin,
  StringFieldPlugin,
  TextareaFieldPlugin,
} from './plugins/fields'
import { LocalMediaPlugin } from './plugins/media'
import { useTinaStore } from './store'

/**
 * Initialize TinaCMS with default plugins and configuration
 */
export function initializeTinaCMS() {
  const store = useTinaStore.getState()

  // Register field plugins
  store.registerFieldPlugin(StringFieldPlugin)
  store.registerFieldPlugin(NumberFieldPlugin)
  store.registerFieldPlugin(BooleanFieldPlugin)
  store.registerFieldPlugin(DatetimeFieldPlugin)
  store.registerFieldPlugin(SelectFieldPlugin)
  store.registerFieldPlugin(TextareaFieldPlugin)
  store.registerFieldPlugin(ArrayFieldPlugin)
  store.registerFieldPlugin(ImageFieldPlugin)
  store.registerFieldPlugin(ObjectFieldPlugin)
  store.registerFieldPlugin(ReferenceFieldPlugin)

  // Register media plugin (default to local storage)
  store.registerMediaPlugin(LocalMediaPlugin)

  // Additional initialization can go here
}

// Auto-initialize if not already done
if (typeof window !== 'undefined') {
  // Check if we've already initialized
  const store = useTinaStore.getState()
  if (Object.keys(store.fieldPlugins).length === 0) {
    initializeTinaCMS()
  }
}
