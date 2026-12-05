export async function requestUrl(): Promise<never> {
  throw new Error("requestUrl mock should be overridden or transport injected in tests.");
}
