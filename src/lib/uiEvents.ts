export const OPEN_ATLAS_EVENT = 'open-atlas-navigator'
export const OPEN_PORTRAIT_GALLERY_EVENT = 'open-portrait-gallery'
export const OPEN_GLOBAL_SEARCH_EVENT = 'open-global-search'
export const OPEN_SAME_YEAR_ASIA_EVENT = 'open-same-year-asia'

export function openAtlasNavigator() {
  window.dispatchEvent(new Event(OPEN_ATLAS_EVENT))
}

export function openPortraitGallery() {
  window.dispatchEvent(new Event(OPEN_PORTRAIT_GALLERY_EVENT))
}

export function openGlobalSearch() {
  window.dispatchEvent(new Event(OPEN_GLOBAL_SEARCH_EVENT))
}

export function openSameYearAsia() {
  window.dispatchEvent(new Event(OPEN_SAME_YEAR_ASIA_EVENT))
}
