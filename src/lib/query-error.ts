// Thrown by feature queries when Supabase returns an error. Carries the query name and the
// PostgREST code only: no row data, so it is safe to log and to surface to error boundaries.
export class QueryError extends Error {
  readonly code: string | undefined;

  constructor(query: string, cause: { code?: string; message: string }) {
    super(`${query} failed${cause.code ? ` (${cause.code})` : ""}`);
    this.name = "QueryError";
    this.code = cause.code;
  }
}
