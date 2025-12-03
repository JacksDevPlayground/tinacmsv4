import { resolve, join } from "node:path";
import { stat } from "node:fs/promises";
import type { TinaConfig } from "@tinacms/core";
import { generateClient } from "../codegen/client";
import { logger } from "../utils/logger";

const CONFIG_EXTENSIONS = ["ts", "tsx", "js", "jsx"];

export interface GenerateOptions {
  configPath?: string;
  outputDir?: string;
  host?: string;
  port?: number;
}

/**
 * Find the tina config file automatically
 */
async function findConfigFile(): Promise<string | null> {
  for (const ext of CONFIG_EXTENSIONS) {
    const configPath = `tina/config.${ext}`;
    const fullPath = resolve(process.cwd(), configPath);
    try {
      await stat(fullPath);
      return configPath;
    } catch {
      // File doesn't exist, try next
    }
  }
  return null;
}

/**
 * Load the TinaCMS config from the project
 */
async function loadConfig(configPath: string): Promise<TinaConfig> {
  const fullPath = resolve(process.cwd(), configPath);

  try {
    // Use dynamic import - Bun handles TypeScript natively
    const module = await import(fullPath);
    return module.default ?? module;
  } catch (error) {
    throw new Error(
      `Failed to load config from ${configPath}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * Generate TinaCMS client, types, and GraphQL queries
 */
export async function generate(options: GenerateOptions = {}): Promise<void> {
  const host = options.host ?? "localhost";
  const port = options.port ?? 4001;

  // Find config file if not specified
  const configPath = options.configPath ?? (await findConfigFile());
  if (!configPath) {
    throw new Error(
      `No config file found. Create tina/config.ts or specify --config`,
    );
  }

  logger.info(`Generating TinaCMS client...`);
  logger.info(`Config: ${configPath}`);

  // Load TinaCMS config
  let config: TinaConfig;
  try {
    config = await loadConfig(configPath);
    logger.success(`✓ Config loaded`);
  } catch (error) {
    logger.error(`Failed to load config: ${error}`);
    throw error;
  }

  // Generate client
  const outputDir =
    options.outputDir ?? resolve(process.cwd(), "tina/__generated__");
  try {
    await generateClient(config, outputDir, host, port);
    logger.success(`✓ Generated files:`);
    logger.info(`   → client.ts`);
    logger.info(`   → types.ts`);
    logger.info(`   → queries.ts`);
    logger.info(`   → queries.graphql`);
  } catch (error) {
    logger.error(`Failed to generate client: ${error}`);
    throw error;
  }
}
