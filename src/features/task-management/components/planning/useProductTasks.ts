import React from 'react';
import { fetchTaskSummariesForProduct } from '../../api/taskApi';
import type { TaskItem } from '../../api/taskData';

const CACHE_MS = 30_000;
/** One request shared by the inspector and the dependency picker; reused for a short while. */
const productTaskCache = new Map<number, { at: number; promise: Promise<TaskItem[]> }>();

const loadProductTasks = (productId: number) => {
  const cached = productTaskCache.get(productId);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.promise;
  const promise = fetchTaskSummariesForProduct(productId).catch(() => {
    productTaskCache.delete(productId);
    return [] as TaskItem[];
  });
  productTaskCache.set(productId, { at: Date.now(), promise });
  return promise;
};

/** Tasks of the product for the epic and blocker pickers; null while loading. */
export function useProductTasks(productId: number | undefined) {
  const [tasks, setTasks] = React.useState<TaskItem[] | null>(null);
  React.useEffect(() => {
    if (!productId) return;
    let active = true;
    void loadProductTasks(productId).then(items => {
      if (active) setTasks(items);
    });
    return () => {
      active = false;
    };
  }, [productId]);
  return tasks;
}

/** Makes the next picker load the tasks again, e.g. after a task's type or epic changed. */
export const forgetProductTasks = (productId: number) => productTaskCache.delete(productId);
