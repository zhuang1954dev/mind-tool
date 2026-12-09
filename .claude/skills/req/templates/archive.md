# 歸檔格式

需求的所有 task 完成（或使用者決定中止）後，經使用者確認：

1. 在 `docs/specs/<檔名>.md` 尾端加上任務紀錄，格式如下。
2. 依 `.claude/rules/issue-workflow.md` §6 關閉需求 issue；有交接留言時一併刪除。
3. commit、push 後開 PR，把歸檔 commit 合併進 `main`（使用者確認歸檔即包含此 PR）。

---

## 完成

```markdown
## 任務紀錄（完成於 YYYY-MM-DD）

- 需求 issue：[#<編號>](<連結>)
```

## 中止

```markdown
## 任務紀錄（中止於 YYYY-MM-DD）

- 需求 issue：[#<編號>](<連結>)
- 中止原因：<使用者說明的原因>
```

中止時移除所有 `needs-confirmation`。
