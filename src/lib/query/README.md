# Server state: React Query

New data loading uses `@tanstack/react-query`. Do not add new `useEffect` + `useState` + `AbortController` fetch blocks.

## Rules

1. **One key factory per feature**, kept in the feature's `api/` folder. An example is `taskQueryKeys` in `features/task-management/api/taskQueries.ts`. Every key starts with the feature name, then `productId`, so the data of one product can be invalidated on its own.
2. **Pass the `signal`** from `queryFn({ signal })` to the API function. React Query cancels requests that are no longer needed.
3. **Invalidate after a mutation** with `queryClient.invalidateQueries({ queryKey: <factory>.product(id) })`. Do not refetch by hand.
4. **Session boundary.** `AuthContext` calls `resetQueryCache()` on logout or expiry and `bindQueryCacheToUser()` on sign-in. Cached data never outlives a user. Do not hold server data in module-level variables.
5. **Independent sections get independent queries.** Use `useQueries` so one failing source (403 or 500) does not block the rest of the page.
6. **Tests.** Wrap the component under test in a `QueryClientProvider` with `new QueryClient({ defaultOptions: { queries: { retry: false } } })`, or mock the feature's hook.

## Older code

Some pages still load data in a `useEffect`. Among them are the panels of the task details: commits, subtasks, files, time entries, notes and history. Their keys already exist in `taskQueryKeys`.

Move a page to React Query when you change how it loads data. Please do not rewrite many pages at once.
