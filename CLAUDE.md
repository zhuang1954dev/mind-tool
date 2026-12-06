# mind-tool

個人使用的網頁版心智圖工具（參考 XMind，精簡功能），以桌面瀏覽器為主，手機瀏覽器支援基本編輯。

任務清單見 [TASKS.md](TASKS.md)

## 技術選型

- React + TypeScript + Vite
- 測試：Vitest
- 數學公式：KaTeX（LaTeX 語法）
- 資料儲存：瀏覽器 IndexedDB

## 目錄結構

- `src/core/`：心智圖資料模型、節點操作、版面計算（純邏輯，不依賴 React，需有單元測試）
- `src/components/`：React UI 元件
- `src/store/`：應用狀態與復原／重做
- `src/storage/`：資料存取層
- `src/export/`：匯入／匯出（PNG、JSON、Markdown）

## 開發規範

- 資料存取一律透過 `src/storage/` 的介面，元件不直接呼叫 IndexedDB（之後接雲端同步時只換實作）
- 節點與檔案使用唯一 ID 與更新時間戳記（為未來同步預留）
- 所有修改心智圖的操作都要經過 store，才能納入復原／重做
- 介面文字使用繁體中文
- 基本編輯（查看、縮放、平移、選取、編輯文字、新增、刪除、拖曳節點、收合、復原／重做、檔案管理）須同時支援滑鼠鍵盤與觸控；其餘功能以桌面為主

## Commit 規範

- 格式：`<type>(<scope>): <subject>`，scope 可省略
- type 限用：init、feat、fix、refactor、perf、docs、test、build、ci、chore、revert
- subject 不超過 72 個字元

## req 設定

- 模組規範：停用
