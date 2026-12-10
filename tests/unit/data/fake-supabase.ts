// A stand-in for the supabase-js query builder in action tests: every call chains, and awaiting
// the query asks `respond` for its result, given the table, the operation, its payload and the
// filters. Records every query, so tests can check what was written.
export type Query = {
  table: string;
  op: "select" | "insert" | "update" | "delete" | "upsert";
  payload?: unknown;
  columns?: string;
  filters: Array<[method: string, ...args: unknown[]]>;
  single: boolean;
};

export type Respond = (query: Query) => { data?: unknown; error?: unknown } | undefined;

export function fakeSupabase(respond: Respond) {
  const queries: Query[] = [];

  function builder(table: string) {
    const query: Query = { table, op: "select", filters: [], single: false };
    let started = false;
    const chain: Record<string, unknown> = {};
    const start = (op: Query["op"], payload?: unknown, columns?: string) => {
      if (!started) {
        started = true;
        query.op = op;
        query.payload = payload;
        query.columns = columns;
        queries.push(query);
      }
      return chain;
    };
    chain.select = (columns?: string) => start("select", undefined, columns);
    chain.insert = (payload: unknown) => start("insert", payload);
    chain.update = (payload: unknown) => start("update", payload);
    chain.delete = () => start("delete");
    chain.upsert = (payload: unknown) => start("upsert", payload);
    for (const method of ["eq", "not", "in", "order", "limit", "range"]) {
      chain[method] = (...args: unknown[]) => {
        query.filters.push([method, ...args]);
        return chain;
      };
    }
    chain.single = chain.maybeSingle = () => {
      query.single = true;
      return chain;
    };
    chain.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => {
      try {
        const result = respond(query) ?? {};
        return Promise.resolve({
          data: result.data ?? (query.single ? null : []),
          error: result.error ?? null
        }).then(resolve, reject);
      } catch (error) {
        return Promise.reject(error).then(resolve, reject);
      }
    };
    return chain;
  }

  const storage = { removed: [] as string[][] };
  const client = {
    from: (table: string) => builder(table),
    storage: {
      from: () => ({
        remove: async (paths: string[]) => {
          storage.removed.push(paths);
          return { data: [], error: null };
        },
        list: async () => ({ data: [], error: null })
      })
    }
  };

  return { client, queries, storage };
}

/** The value of the first `eq` filter on a column. */
export const eqValue = (query: Query, column: string) =>
  query.filters.find(([method, name]) => method === "eq" && name === column)?.[2];
