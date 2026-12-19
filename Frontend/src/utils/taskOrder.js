// Reordena una vista filtrada conservando los lugares de las tareas ocultas.
export function moveVisibleTask(fullOrder, visibleIds, sourceId, targetId) {
  const ids = [...new Set(visibleIds)];
  const source = ids.indexOf(sourceId);
  const target = ids.indexOf(targetId);
  const order = [...new Set([...fullOrder, ...ids])];
  if (source < 0 || target < 0 || source === target) return order;
  ids.splice(target, 0, ids.splice(source, 1)[0]);
  const visible = new Set(ids);
  let index = 0;
  return order.map(id => visible.has(id) ? ids[index++] : id);
}

export function applyTaskOrder(tasks, order) {
  const positions = new Map(order.map((id, index) => [id, index]));
  return tasks.map((task, index) => ({ task, position: positions.get(task._id) ?? order.length + index }))
    .sort((a, b) => a.position - b.position).map(item => item.task);
}
