# UI 優化交接文件（Antigravity 接手指南）

> **交接狀態（2026-12-03）**：四支內容與地圖本機代理（`accuracy`／`enrich`／`map`／`march`）與接力／收割排程已**全部暫停**，待 Antigravity 完成 UI／UX 優化並併入 `main` 後，再統一恢復排程。

---

## 一、開工前必讀（工作區與分支紀律）

1. **從最新 `origin/main` 開工作分支（勿用舊分支）**
   - 注意：`~/Project/historyfirst-1/historyfirst` 若仍停在舊分支 `feat/kid-phase0`，**切勿在該舊分支上開發**（簡易版 `kid` 模式已於 #266 正式移除，全站統一為詳細版）。
   - 建議做法（任選其一）：
     ```sh
     cd ~/Project/historyfirst-1/historyfirst
     git fetch origin --prune
     git worktree add -b ui/antigravity-polish ../wt-antigravity-ui origin/main
     ln -s ../harvest-run/node_modules ../wt-antigravity-ui/node_modules
     cd ../wt-antigravity-ui
     ```
2. **禁止觸動的範圍（保留給四支本機代理）**
   - **勿修改資料檔內容**：`src/data/*.ts|json`（UI 顯示邏輯除外）、`src/imperial/data/*`、`src/countries/*`、`src/japanEras/packs/*`、`src/zhou/data/*`、`src/qinhan/data/*`、`src/heian/data/*`、`src/sengoku/data/*`、`src/bakumatsu/data/*`、`src/chengyu/data/*`、`src/geo/*`、`public/portraits/*`。
   - **勿修改閘門與排程基線**：`reports/gate-baseline.json`、`reports/chars-allowlist.json`、`scripts/audit*`、`scripts/gate-ci.mjs`、`scripts/harvest-agents.mjs`、`scripts/relay-dispatch.mjs`、`vercel.json`、`docs/plans/*`。
   - **勿擅自更動既定產品決策**：
     - 預設地圖圖層開關（`useMapLayers`：`territory`／`routes` 桌機開・手機關、`places` 關）與 `MARCH_ROUTE_SAME_YEAR = 0`（只顯示當年行軍線）**不得更改**。
     - **不得刪除** `factionRows.ts` 之 `withLandlessFactions`（「無區」勢力列必須保留）。
     - **頭像路徑一律經 `withBase()`**（`src/components/PersonPortrait.tsx`；Vite `base` 於 GitHub Pages 為 `/sanguozhi-3d/`、Vercel 為 `/`，寫死 `/portraits/...` 上 Pages 會 404）。

---

## 二、現有 UI 架構全景

全站為 **React + TypeScript + Vite** 單頁應用，依 `?c=<國別>&e=<時代>&y=<年份>` 路由（見 `src/state/TopicContext.tsx`）：

| 層級 | 核心檔案 | 職責與現況 |
|---|---|---|
| **總外殼與路由** | `src/App.tsx`、`src/state/TopicContext.tsx`、`src/lib/timelineUrl.ts` | 6 個國家（中／日／韓／泰／越／馬）、共 45 個時代槽；`UrlBridge` 同步 `?c`/`?e`/`?y`/`?mo` |
| **共用頂欄／時代列／底欄** | `src/components/TopicSwitcher.tsx`、`src/components/EraBar.tsx`、`src/components/BottomBar.tsx` | 國家切換、橫向滾動時代條、底部閱讀偏好（字級／主題／程度／書籤） |
| **各時代殼層（注意多套並存）** | `src/SanguozhiApp.tsx`、`src/zhou/ZhouApp.tsx`、`src/qinhan/QinHanApp.tsx`、`src/imperial/ImperialApp.tsx`、`src/japanEras/DeepDiveApp.tsx`（含日本 7 槽＋韓泰越馬 16 槽）、`src/heian/HeianApp.tsx`、`src/sengoku/SengokuApp.tsx`、`src/bakumatsu/BakumatsuApp.tsx` | 三國／周／秦漢／平安／戰國／幕末各有獨立 Header／Scrubber；晉至共和國共用 `ImperialApp`；日本古墳–江戶＋近代＋四國共用 `DeepDiveApp` |
| **地圖與浮層** | `src/components/MapStage.tsx`、`src/components/Map2D.tsx`、`src/components/MapScene.tsx`、`src/components/MapViewControls.tsx`、`src/components/MapDock.tsx`、`src/japanEras/EraMapView.tsx`、`src/lib/mapViewport.tsx` | 2D SVG／3D 視圖切換、縮放平移、圖層浮層、勢力色塊與行軍路線 |
| **時間軸與月軸** | `src/components/YearScrubber.tsx`、`src/components/SharedYearScrubber.tsx`、`src/components/TimelineMonthBar.tsx`、`src/lib/tickCollisions.ts` | 年份滑桿、關鍵年刻度避讓、逐月放大（幕末／內戰等） |
| **側欄／紀事／人物／成語／詳情** | `src/components/AppSideRail.tsx`、`src/components/ContentDock.tsx`、`src/components/TimelinePanel.tsx`、`src/components/PeoplePanel.tsx`、`src/chengyu/components/ChengyuPanel.tsx`、`src/components/ClassicDetailModal.tsx`、`src/components/PowerBoard.tsx`、`src/components/PortraitGallery.tsx` | 右側（桌機）／下方（手機）分頁內容、三層意譯（小學生／中學生／大學生）與原典引文彈窗 |
| **樣式與主題 Token** | `src/index.css`（主題色彩／字體）、`src/App.css`（4,196 行）、`src/mobile.css`（1,188 行） | 深／淺雙主題 CSS 變數、`--tap-min`、窄屏響應式斷點 |

---

## 三、UI 優化建議清單（Antigravity 重點方向）

以下為現有詳細版 UI 最值得優先打磨的五個面向（在保持資料準確與閘門全綠前提下，大膽提升現代感與易用性）：

1. **釋放桌面版地圖可視空間（減少頂部堆疊擠壓）**
   - 現況：`App.css` 的 `.app-shell` 頂部依序堆疊 `Header`＋`EraBar`＋`YearScrubber` 三層 `auto` 列，在 13–14 吋筆電（視窗高 768–900px）上地圖被壓縮明顯，且每個專題的 `*Header.tsx` 視覺高度與間距略有參差。
   - 方向：精簡頂欄與年份列垂直高度、統一各時代 `*Header.tsx`／`YearScrubber` 的排版比例與留白，把更多垂直面積留給地圖與側欄閱讀區；同時檢視 `EraBar` 在 18 個中國時代／11 個日本時代的視覺分組與目前時代高亮感。
2. **時間軸與關鍵事變（`critical`）之引導性**
   - 現況：大量時代含十數至數十筆事件，用戶拖曳年份滑桿時不易一眼看出「哪幾年有改朝換代或大事發生」。
   - 方向：強化 `YearScrubber`／`SharedYearScrubber` 上關鍵年刻度與 `TimelinePanel`／`ImperialTimeline`／`EraTimeline` 中 `critical: true` 事件卡片的視覺標記（例如更清晰的年代徽章、條目分隔與「上／下一件大事」快速跳轉），讓首次進站用戶與進階讀者都能輕鬆漫遊。
3. **詳情彈窗（`ClassicDetailModal.tsx`）與長文閱讀體驗**
   - 現況：每條事件皆有「典籍原文／三層意譯（小・中・大）／起因／經過／關鍵人物／結果與影響」，目前全擠在單一彈窗捲動，長段閱讀感偏密。
   - 方向：優化彈窗排版（閱讀欄寬、段距、三層意譯切換條手感、典籍原文引言卡片視覺、原典出處標籤、`Esc`／焦點管理與手機端滿版抽屜感），提升歷史閱讀質感。
4. **地圖互動控制列與勢力圖例（`Map2D` / `EraMapView` / `PowerBoard`）**
   - 現況：地圖浮層（圖層開關、縮放重設、勢力色塊板 `PowerBoard`、`TerritoryGeometryProvenanceNote`）在窄幅地圖或四國視野下較易顯得擁擠。
   - 方向：整理地圖角落控制項的視覺收斂（毛玻璃／邊框層次、明確 hover／active 狀態、避免遮擋日本九州／沖繩或馬來半島海岸），但**不可改變預設圖層開關狀態**。
5. **手機端（390px–700px）與深／淺雙主題細緻打磨**
   - 統一字體層級、圓角、卡片陰影與邊線對比度；特別優化 `BottomBar.tsx` 在手機底部的觸控舒適度與安全區間距。

---

## 四、絕對不可破壞的結構不變量與閘門

任何 CSS／元件改動在提交前都**必須通過**下列全部檢查（`npm run gates` 失敗即無法落地）：

1. **流動版 8 項 CSS 結構不變量（`npm run audit:mobile` 與 `:teeth`）**
   - `blowout`：`.app-shell > *` 必須保留 `min-width: 0`。
   - `mapside-stack`：窄屏單欄規則必須同時覆蓋 `.app-shell__main`、`.app-shell__main--map-side` 與 `.app-shell__main--map-side:has(...)`。
   - `safe-area`：貼底元素必須保留 `env(safe-area-inset-bottom)`（經 `var(--safe-bottom)`）。
   - `bare-vh`：`.app-shell` 高度須用 `dvh`（不得退回 `100vh`）。
   - `mobile-pager`：窄屏 `html, body, #root` 須維持 `height: auto; min-height: 100%; overflow: visible;`（手機靠整頁文件捲動，詳見 `src/lib/scrollRoot.ts` 與 `docs/MOBILE_PLAN.md`）。
   - `map-touch-trap`：窄屏 `.map-2d__basemap-wrap` 未放大時須維持 `touch-action: pan-y`（只有 `--zoomed` 才 `none`）。
   - `mobile-map-bound`：窄屏地圖維持 `height: clamp(15rem, 40vh, 24rem);`。
   - `tap-min`：`--tap-min` 不得小於 `2.75rem`（44px），且 `.content-dock__tab-year` 不准設死 `44px`。
2. **雙主題 WCAG 對比度（`npm run audit:contrast` 與 `:teeth`）**
   - 深／淺兩主題 `--ink`／`--ink-muted` 對 `--bg`／`--bg-deep` 須達 AA；淺色主題下地圖浮層（`.map-layer-bar` 等）仍置於深海藍底上，淺字 token 對海面須 ≥ 4.5:1；色塊面板須保留淺色外框。
3. **正體中文書面語與字形規範（`npm run audit:chars`、`audit:selfcheck`）**
   - `src/` 內一切可見文案、按鈕文字、標題與**程式註解**一律使用**正體中文書面語**：嚴禁簡體字、日本新字形及粵語口語虛詞（如「嘅、唔、咗、咩、佢、喺、冇、嗰、啲」）。
   - 兩用字詞級規則（如「準備」非「准備」、「等於」非「等于」、「台北／台海」照原貌保留）由 `audit:chars` 強制檢查。
4. **建置、型別與實機探針**
   - 注意：`tsc --noEmit -p tsconfig.json` 屬空轉，必須跑 **`npx tsc -b`**！
   - 實機響應式探針（分批跑，避開單次超時）：
     ```sh
     npx tsc -b
     npm run build
     npm run lint
     npm run gates
     node scripts/mobile_probe.mjs --breakpoints --eras=sanguo,tang,sengoku,azuchi,modern
     node scripts/mobile_probe.mjs --breakpoints --eras=kojoseon,thayutthaya,vndynasty,mymalacca
     ```

---

## 五、UI 優化完成後的交接步驟

1. Antigravity 將所有 UI 改動整理至單一分支並通過 `npx tsc -b`、`npm run build`、`npm run lint`、`npm run gates` 與兩批 `mobile_probe.mjs --breakpoints`。
2. 將該分支 PR 併入 `main`（確認 GitHub Actions `build-and-audit` 與 `pages` 皆綠）。
3. 通知本機調度員恢復四支代理排程：
   - 依序恢復 OpenCode live 排程（`accuracy`／`enrich`／`map`／`march`／`每日收割 agent 分支`／`補跑被吃掉嘅排程時段`／`非同步接力排程`）並把 `schedule-registry.json` 的 `paused` 改回 `false`；
   - 把 `agent/map`、`agent/accuracy`、`agent/march`（以及合解 `agent/enrich` 衝突後）重設至最新 `main`，讓四支代理繼續內容與地圖開發。
