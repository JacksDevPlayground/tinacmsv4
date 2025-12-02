import pc from "picocolors";

export const logger = {
  info: (msg: string) => console.log(pc.blue("info") + " " + msg),
  success: (msg: string) => console.log(pc.green("success") + " " + msg),
  warn: (msg: string) => console.log(pc.yellow("warn") + " " + msg),
  error: (msg: string) => console.log(pc.red("error") + " " + msg),
  debug: (msg: string) => {
    if (process.env.DEBUG) {
      console.log(pc.gray("debug") + " " + msg);
    }
  },
};

export function formatTime(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}
