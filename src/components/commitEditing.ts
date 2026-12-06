export function commitEditing() {
  const active = document.activeElement
  if (active instanceof HTMLElement && active.classList.contains('mind-editor')) active.blur()
}
