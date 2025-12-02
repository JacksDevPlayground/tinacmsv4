import { connect } from "node:net";

/**
 * Check if something is already listening on a port by trying to connect
 */
async function isPortInUse(port: number, host: string): Promise<boolean> {
  return new Promise((resolve) => {
    let resolved = false;
    const socket = connect({ port, host });

    const done = (result: boolean) => {
      if (!resolved) {
        resolved = true;
        socket.destroy();
        resolve(result);
      }
    };

    socket.once("connect", () => done(true)); // Something is listening
    socket.once("error", () => done(false)); // Nothing listening

    // Timeout after 200ms
    setTimeout(() => done(false), 200);
  });
}

/**
 * Check if a port is available (nothing listening on localhost)
 * Checks both IPv4 (127.0.0.1) and IPv6 (::1) since apps may bind to either
 */
export async function isPortAvailable(port: number): Promise<boolean> {
  // Check both IPv4 and IPv6 localhost - apps may bind to either
  const [ipv4InUse, ipv6InUse] = await Promise.all([
    isPortInUse(port, "127.0.0.1"),
    isPortInUse(port, "::1"),
  ]);

  // Port is only available if nothing is listening on either interface
  return !ipv4InUse && !ipv6InUse;
}

/**
 * Find an available port starting from the preferred port.
 * Will try up to `maxAttempts` ports sequentially.
 */
export async function findAvailablePort(
  preferredPort: number,
  maxAttempts: number = 10,
): Promise<number> {
  for (let i = 0; i < maxAttempts; i++) {
    const port = preferredPort + i;
    if (await isPortAvailable(port)) {
      return port;
    }
  }

  // If no port found in range, let the OS assign one (port 0)
  const server = Bun.serve({
    port: 0,
    fetch() {
      return new Response();
    },
  });

  const assignedPort = server.port ?? preferredPort;
  await server.stop();
  return assignedPort;
}
