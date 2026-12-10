# 0001 樣式改用 Tailwind CSS v4

- 狀態：已採用
- 日期：2026-12-10
- 相關：#106、#111

## 背景

介面要全部重新設計（#106），新配色要套用到所有畫面。原本每個元件各有一個純 CSS 檔，顏色寫死在各檔案裡，沒有共用變數。

## 選項

- Tailwind CSS v4：`@theme` 定義的 token 本身就是 CSS 變數，符合「顏色、圓角、間距統一管理」的規範；Vite 有官方 plugin
- CSS-in-JS：執行時才產生樣式，會拖慢效能；和 React 19 的相容性需要另外確認
- Sass：主要好處是巢狀和變數，原生 CSS 已經都有

## 決定

採用 Tailwind CSS v4，現有樣式全部轉換，不讓純 CSS 和 Tailwind 兩種寫法並存。

## 後果

- 顏色、圓角、間距只能用 `src/index.css` 的 `@theme` token，元件不寫死數值
- 新增 `tailwindcss`、`@tailwindcss/vite` 兩個套件
