// =============================================================================
// @tinacms/cli - The Engine
// =============================================================================
// Local Development Server with GraphQL Yoga + Stricli

import {
  buildApplication,
  buildCommand,
  buildRouteMap,
  numberParser,
  type CommandContext,
} from "@stricli/core";
import { dev } from "./commands/dev";
import { generate } from "./commands/generate";
import { logger } from "./utils/logger";

const VERSION = "0.0.1";

// =============================================================================
// Dev Command
// =============================================================================

interface DevFlags {
  port: number;
  host: string;
  config?: string;
  command?: string;
}

const devCommand = buildCommand({
  docs: {
    brief: "Start the TinaCMS development server",
  },
  parameters: {
    flags: {
      port: {
        kind: "parsed",
        brief: "Port to run the GraphQL server on",
        parse: numberParser,
        default: "4001",
      },
      host: {
        kind: "parsed",
        brief: "Host to bind the server to",
        parse: String,
        default: "localhost",
      },
      config: {
        kind: "parsed",
        brief:
          "Path to tina config file (auto-detects tina/config.{ts,tsx,js,jsx})",
        parse: String,
        optional: true,
      },
      command: {
        kind: "parsed",
        brief: "Command to start your dev server (e.g. 'next dev')",
        parse: String,
        optional: true,
      },
    },
    aliases: {
      p: "port",
      c: "command",
    },
  },
  async func(this: CommandContext, flags: DevFlags) {
    try {
      await dev({
        port: flags.port,
        host: flags.host,
        configPath: flags.config,
        command: flags.command,
      });
    } catch (error) {
      logger.error(error instanceof Error ? error.message : String(error));
      process.exit(1);
    }
  },
});

// =============================================================================
// Build Command (placeholder)
// =============================================================================

interface BuildFlags {
  config?: string;
}

const buildCmd = buildCommand({
  docs: {
    brief: "Build TinaCMS for production",
  },
  parameters: {
    flags: {
      config: {
        kind: "parsed",
        brief:
          "Path to tina config file (auto-detects tina/config.{ts,tsx,js,jsx})",
        parse: String,
        optional: true,
      },
    },
  },
  async func(this: CommandContext, flags: BuildFlags) {
    logger.info("Build command coming soon...");
    if (flags.config) {
      logger.info(`Config path: ${flags.config}`);
    }
  },
});

// =============================================================================
// Generate Command
// =============================================================================

interface GenerateFlags {
  config?: string;
  output?: string;
  host: string;
  port: number;
}

const generateCommand = buildCommand({
  docs: {
    brief: "Generate TinaCMS client, types, and GraphQL queries",
  },
  parameters: {
    flags: {
      config: {
        kind: "parsed",
        brief:
          "Path to tina config file (auto-detects tina/config.{ts,tsx,js,jsx})",
        parse: String,
        optional: true,
      },
      output: {
        kind: "parsed",
        brief:
          "Output directory for generated files (default: tina/__generated__)",
        parse: String,
        optional: true,
      },
      host: {
        kind: "parsed",
        brief: "Host for the GraphQL API URL in generated client",
        parse: String,
        default: "localhost",
      },
      port: {
        kind: "parsed",
        brief: "Port for the GraphQL API URL in generated client",
        parse: numberParser,
        default: "4001",
      },
    },
    aliases: {
      o: "output",
    },
  },
  async func(this: CommandContext, flags: GenerateFlags) {
    try {
      await generate({
        configPath: flags.config,
        outputDir: flags.output,
        host: flags.host,
        port: flags.port,
      });
    } catch (error) {
      logger.error(error instanceof Error ? error.message : String(error));
      process.exit(1);
    }
  },
});

// =============================================================================
// Init Command (placeholder)
// =============================================================================

interface InitFlags {
  typescript: boolean;
}

const initCommand = buildCommand({
  docs: {
    brief: "Initialize TinaCMS in your project",
  },
  parameters: {
    flags: {
      typescript: {
        kind: "boolean",
        brief: "Use TypeScript",
        default: true,
      },
    },
  },
  async func(this: CommandContext, flags: InitFlags) {
    logger.info("Init command coming soon...");
    logger.info(`TypeScript: ${flags.typescript}`);
  },
});

// =============================================================================
// Audit Command (placeholder)
// =============================================================================

interface AuditFlags {
  config?: string;
}

const auditCommand = buildCommand({
  docs: {
    brief: "Audit your TinaCMS configuration",
  },
  parameters: {
    flags: {
      config: {
        kind: "parsed",
        brief:
          "Path to tina config file (auto-detects tina/config.{ts,tsx,js,jsx})",
        parse: String,
        optional: true,
      },
    },
  },
  async func(this: CommandContext, flags: AuditFlags) {
    logger.info("Audit command coming soon...");
    if (flags.config) {
      logger.info(`Config path: ${flags.config}`);
    }
  },
});

// =============================================================================
// Route Map
// =============================================================================

const routes = buildRouteMap({
  docs: {
    brief: "TinaCMS command line interface",
  },
  routes: {
    dev: devCommand,
    build: buildCmd,
    generate: generateCommand,
    init: initCommand,
    audit: auditCommand,
  },
});

// =============================================================================
// Application
// =============================================================================

export const app = buildApplication(routes, {
  name: "tina",
  versionInfo: {
    currentVersion: VERSION,
  },
});

// Export for programmatic use
export { dev, type DevOptions } from "./commands/dev";
export { logger } from "./utils/logger";
export { buildGraphQLSchema, type SchemaContext } from "./graphql/schema";
