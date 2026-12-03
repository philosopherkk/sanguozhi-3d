export const OPEN_ATLAS_EVENT = 'open-atlas-navigator'
export const OPEN_PORTRAIT_GALLERY_EVENT = 'open-portrait-gallery'

export function openAtlasNavigator() {
  window.dispatchEvent(new Event(OPEN_ATLAS_EVENT))
}

export function openPortraitGallery() {
  window.dispatchEvent(new Event(OPEN_PORTRAIT_GALLERY_EVENT))
}
