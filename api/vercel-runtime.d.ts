declare const process: {
  env: Record<string, string | undefined>;
};

type RequestInit = {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
};

declare const console: {
  error(...args: unknown[]): void;
  log(...args: unknown[]): void;
  warn(...args: unknown[]): void;
};

declare function fetch(
  input: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
  },
): Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
  json(): Promise<unknown>;
}>;

declare class Buffer {
  static from(value: unknown): Buffer;
  static concat(values: Buffer[]): Buffer;
  toString(encoding?: string): string;
}

declare module "node:crypto" {
  const crypto: any;
  export default crypto;
}
