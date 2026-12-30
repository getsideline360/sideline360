import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const themeRoot = join(webRoot, "../../packages/theme/tokens-1.5");

const css = readFileSync(join(themeRoot, "tokens.css"), "utf8").replaceAll(
  'url("logos/',
  'url("/logos/',
);
writeFileSync(join(webRoot, "src/app/tokens.css"), css);

mkdirSync(join(webRoot, "public/logos"), { recursive: true });
cpSync(join(themeRoot, "logos"), join(webRoot, "public/logos"), { recursive: true });
