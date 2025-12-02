import { describe, test, expect, mock, beforeEach, afterEach } from "bun:test";
import { logger, formatTime } from "./logger";

describe("logger", () => {
  let consoleLogMock: ReturnType<typeof mock>;
  let originalEnv: string | undefined;

  beforeEach(() => {
    consoleLogMock = mock(() => {});
    console.log = consoleLogMock;
    originalEnv = process.env.DEBUG;
  });

  afterEach(() => {
    process.env.DEBUG = originalEnv;
  });

  test("should log info messages", () => {
    logger.info("test message");
    expect(consoleLogMock).toHaveBeenCalledTimes(1);
    const logMessage = consoleLogMock.mock.calls[0]?.[0];
    expect(logMessage).toContain("info");
    expect(logMessage).toContain("test message");
  });

  test("should log success messages", () => {
    logger.success("operation completed");
    expect(consoleLogMock).toHaveBeenCalledTimes(1);
    const logMessage = consoleLogMock.mock.calls[0]?.[0];
    expect(logMessage).toContain("success");
    expect(logMessage).toContain("operation completed");
  });

  test("should log warn messages", () => {
    logger.warn("warning message");
    expect(consoleLogMock).toHaveBeenCalledTimes(1);
    const logMessage = consoleLogMock.mock.calls[0]?.[0];
    expect(logMessage).toContain("warn");
    expect(logMessage).toContain("warning message");
  });

  test("should log error messages", () => {
    logger.error("error occurred");
    expect(consoleLogMock).toHaveBeenCalledTimes(1);
    const logMessage = consoleLogMock.mock.calls[0]?.[0];
    expect(logMessage).toContain("error");
    expect(logMessage).toContain("error occurred");
  });

  test("should log debug messages when DEBUG env is set", () => {
    process.env.DEBUG = "1";
    logger.debug("debug message");
    expect(consoleLogMock).toHaveBeenCalledTimes(1);
    const logMessage = consoleLogMock.mock.calls[0]?.[0];
    expect(logMessage).toContain("debug");
    expect(logMessage).toContain("debug message");
  });

  test("should not log debug messages when DEBUG env is not set", () => {
    delete process.env.DEBUG;
    logger.debug("debug message");
    expect(consoleLogMock).toHaveBeenCalledTimes(0);
  });
});

describe("formatTime", () => {
  test("should format milliseconds", () => {
    expect(formatTime(0)).toBe("0ms");
    expect(formatTime(100)).toBe("100ms");
    expect(formatTime(500)).toBe("500ms");
    expect(formatTime(999)).toBe("999ms");
  });

  test("should format seconds with 2 decimal places", () => {
    expect(formatTime(1000)).toBe("1.00s");
    expect(formatTime(1500)).toBe("1.50s");
    expect(formatTime(2345)).toBe("2.35s"); // rounds to 2 decimal places
    expect(formatTime(10000)).toBe("10.00s");
  });

  test("should handle large time values", () => {
    expect(formatTime(60000)).toBe("60.00s");
    expect(formatTime(123456)).toBe("123.46s");
  });

  test("should format edge cases", () => {
    expect(formatTime(1)).toBe("1ms");
    expect(formatTime(1001)).toBe("1.00s");
  });
});
