export function reportDatabaseError(context: string, input: unknown) {
  let error = input;
  while (error instanceof Error && error.cause instanceof Error)
    error = error.cause;
  // Database error messages do not include the connection string or its password.
  console.error(
    `${context}: ${error instanceof Error ? error.message : 'Unknown error'}`,
  );
  process.exitCode = 1;
}
