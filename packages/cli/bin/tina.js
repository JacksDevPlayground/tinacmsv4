#!/usr/bin/env bun

import { run } from "@stricli/core";
import { app } from "../dist/index.js";

// Run the Stricli application
run(app, process.argv.slice(2), {
  process,
});
