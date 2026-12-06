# TASKS

## 心智圖工具 MVP（2026-12-06）

> 個人用網頁版心智圖工具第一版，以桌面瀏覽器為主，手機支援基本編輯，資料存本機 IndexedDB，部署到 GitHub Pages。
> 規格見 [docs/specs/2026-12-06-mind-map-mvp.md](docs/specs/2026-12-06-mind-map-mvp.md)

### 階段 0：基本編輯（已完成）

- [x] T1 [專案] git init、建立 GitHub repo，推送目前的 CLAUDE.md／TASKS.md／docs
- [x] T2 [專案] 建立 Vite + React + TypeScript 專案、Vitest 設定、目錄結構與 base 路徑設定（依賴 T1）
- [x] T3 [專案] GitHub Actions 自動部署到 GitHub Pages（需確認）（依賴 T2）
- [x] T4 [core] 資料模型（檔案、節點、樣式、公式、圖片參照）與節點操作（新增子／同層、刪除、編輯、移動、收合）＋單元測試（依賴 T2）
- [x] T5 [core] 版面計算：心智圖（左右放射）、邏輯圖（向右）＋單元測試（依賴 T4）
- [x] T6 [store] 應用狀態與復原／重做＋單元測試（依賴 T4）
- [x] T7 [components] 畫布：繪製節點與連線、滾輪縮放、拖曳平移、置中（需確認）（依賴 T5, T6）
- [x] T8 [components] 節點選取、雙擊編輯文字、快捷鍵（Tab／Enter／Delete／方向鍵／復原重做）（需確認）（依賴 T7）
- [x] T9 [components] 收合／展開分支（需確認）（依賴 T8）
- [x] T9a [components] 工具列：新增子節點、新增同層、刪除、收合／展開、復原、重做按鈕（需確認）（依賴 T9）
- [x] T9b [components] 觸控操作：單指拖曳平移、兩指縮放、點選、點兩下編輯；停用瀏覽器原生縮放（需確認）（依賴 T8）
- [x] T9c [components] 手機版面：工具列與控制列適應手機寬度、編輯時虛擬鍵盤不遮住節點（需確認）（依賴 T9a, T9b）
- [x] T9d [components] 修正 bug：Safari 新增節點後工具列跑版、無法點擊（Chrome 正常）（需確認）（依賴 T9a）
- [x] T10a [components] 手機長按節點拖曳改變父節點或順序（需確認）（依賴 T10）
- [x] T10b [文件] 依 readme.md 建立 README.md，涵蓋目前已完成的功能（需確認）

### 階段 1：存檔可用

- [x] T10 [components] 拖曳節點改變父節點或順序（需確認）（依賴 T8）
- [x] T12 [storage] 資料存取介面與 IndexedDB 實作（檔案、圖片）＋單元測試（依賴 T4）
- [x] T13 [components] 自動存檔與多檔管理（列表、新增、重新命名、刪除、開啟）；須支援手機操作（需確認）（依賴 T6, T12）
- [x] PR1 [PR] 開 PR：合併階段 1 並部署核對（需確認）（依賴 T10, T12, T13）

### 階段 2：版面與樣式

- [ ] T11 [components] 版面切換（心智圖／邏輯圖）（需確認）（依賴 T7） ⏳待確認
- [ ] T14 [components] 節點樣式面板（背景色、文字色、字體大小、形狀）（需確認）（依賴 T8）
- [ ] PR2 [PR] 開 PR：合併階段 2 並部署核對（需確認）（依賴 T11, T14）

### 階段 3：公式與圖片

- [ ] T15 [components] 數學公式：插入／編輯 LaTeX，KaTeX 渲染（需確認）（依賴 T8）
- [ ] T16 [components] 圖片：上傳、貼上、調整大小（需確認）（依賴 T8, T12）
- [ ] PR3 [PR] 開 PR：合併階段 3 並部署核對（需確認）（依賴 T15, T16）

### 階段 4：匯入匯出

- [ ] T17 [export] 匯入／匯出 JSON（含圖片）＋單元測試（依賴 T12）
- [ ] T18 [export] 匯出 Markdown 大綱＋單元測試（依賴 T4）
- [ ] T19 [export] 匯出 PNG（需確認）（依賴 T7）
- [ ] PR4 [PR] 開 PR：合併階段 4 並部署核對（需確認）（依賴 T17, T18, T19）

### 階段 5：驗收

- [ ] T20 [專案] 整體驗收：依規格驗收條件逐項測試（需確認）（依賴 T1–T19）
- [ ] PR5 [PR] 開 PR：合併階段 5 並部署核對（需確認）（依賴 T20）
