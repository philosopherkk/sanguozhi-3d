export const OPEN_ATLAS_EVENT = 'open-atlas-navigator'
export const OPEN_PORTRAIT_GALLERY_EVENT = 'open-portrait-gallery'
export const OPEN_GLOBAL_SEARCH_EVENT = 'open-global-search'
export const OPEN_SAME_YEAR_ASIA_EVENT = 'open-same-year-asia'
export const OPEN_PERSON_DOSSIER_EVENT = 'open-person-dossier'
export const OPEN_DOCUMENTARY_EVENT = 'open-documentary'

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

/** 開啟人物檔案抽屜；detail.name 為人物姓名（比對時經索引的 s2t 正規化）。 */
export function openPersonDossier(name: string) {
  window.dispatchEvent(
    new CustomEvent<{ name: string }>(OPEN_PERSON_DOSSIER_EVENT, {
      detail: { name },
    }),
  )
}

/** 開啟智慧紀錄片播放（底欄「紀錄片」按鈕與快捷鍵 P 共用）。 */
export function openDocumentary() {
  window.dispatchEvent(new Event(OPEN_DOCUMENTARY_EVENT))
}
