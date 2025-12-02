import { describe, test, expect } from "bun:test";
import { isPortAvailable, findAvailablePort } from "./ports";

describe("isPortAvailable", () => {
  test("returns true for unused port", async () => {
    // Use a high port that's unlikely to be in use
    const port = 59123;
    const available = await isPortAvailable(port);
    expect(available).toBe(true);
  });

  test("returns false for port in use", async () => {
    const port = 59126;
    const server = Bun.serve({
      port,
      fetch() {
        return new Response("test");
      },
    });

    // Give the server a moment to fully bind
    await new Promise((resolve) => setTimeout(resolve, 50));

    try {
      const available = await isPortAvailable(port);
      expect(available).toBe(false);
    } finally {
      server.stop();
    }
  });
});

describe("findAvailablePort", () => {
  test("returns preferred port if available", async () => {
    // Use a high port that's unlikely to be in use
    const preferredPort = 59124;
    const port = await findAvailablePort(preferredPort);
    expect(port).toBe(preferredPort);
  });

  test("finds next available port if preferred is taken", async () => {
    // Start a server on a port
    const preferredPort = 59125;
    const server = Bun.serve({
      port: preferredPort,
      fetch() {
        return new Response("test");
      },
    });

    // Give the server a moment to fully bind
    await new Promise((resolve) => setTimeout(resolve, 50));

    try {
      const port = await findAvailablePort(preferredPort);
      // Should find a different port
      expect(port).not.toBe(preferredPort);
      expect(port).toBeGreaterThan(preferredPort);
    } finally {
      server.stop();
    }
  });
});
