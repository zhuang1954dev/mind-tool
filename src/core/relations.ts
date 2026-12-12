import { createId } from './id'
import type { Canvas, Relation } from './model'

const EMPTY: Record<string, Relation> = {}

/** 畫布的關聯線（沒有時為空物件） */
export function relationsOf(canvas: Canvas): Record<string, Relation> {
  return canvas.relations ?? EMPTY
}

function withRelations(canvas: Canvas, relations: Record<string, Relation>, now: number): Canvas {
  return { ...canvas, relations, updatedAt: now }
}

/** 建立從 sourceId 到 targetId 的關聯線；兩端相同或節點不存在時不建立 */
export function addRelation(
  canvas: Canvas,
  sourceId: string,
  targetId: string,
  now: number = Date.now(),
): { canvas: Canvas; relationId: string | null } {
  if (sourceId === targetId || !canvas.nodes[sourceId] || !canvas.nodes[targetId]) return { canvas, relationId: null }
  const relation: Relation = { id: createId(), sourceId, targetId, label: '', style: {}, updatedAt: now }
  return {
    canvas: withRelations(canvas, { ...relationsOf(canvas), [relation.id]: relation }, now),
    relationId: relation.id,
  }
}

export function deleteRelation(canvas: Canvas, relationId: string, now: number = Date.now()): Canvas {
  if (!relationsOf(canvas)[relationId]) return canvas
  const relations = { ...relationsOf(canvas) }
  delete relations[relationId]
  return withRelations(canvas, relations, now)
}

/** 刪除任一端節點已不存在的關聯線（例如刪除節點之後） */
export function removeDanglingRelations(canvas: Canvas, now: number = Date.now()): Canvas {
  const relations = relationsOf(canvas)
  const kept = Object.entries(relations).filter(([, r]) => canvas.nodes[r.sourceId] && canvas.nodes[r.targetId])
  if (kept.length === Object.keys(relations).length) return canvas
  return withRelations(canvas, Object.fromEntries(kept), now)
}

/** 可修改的欄位；值為 undefined 時移除該欄位（例如回到自動弧線） */
export type RelationPatch = Partial<Omit<Relation, 'id' | 'sourceId' | 'targetId' | 'updatedAt'>>

/** 更新一條關聯線的欄位；線不存在或沒有變化時不變 */
export function updateRelation(
  canvas: Canvas,
  relationId: string,
  patch: RelationPatch,
  now: number = Date.now(),
): Canvas {
  const relation = relationsOf(canvas)[relationId]
  if (!relation) return canvas
  const next: Record<string, unknown> = { ...relation }
  let changed = false
  for (const [key, value] of Object.entries(patch)) {
    if (next[key] === value) continue
    changed = true
    if (value === undefined) delete next[key]
    else next[key] = value
  }
  if (!changed) return canvas
  return withRelations(canvas, { ...relationsOf(canvas), [relationId]: { ...(next as unknown as Relation), updatedAt: now } }, now)
}
