const { cpSync } = require("node:fs");
for (const directory of ["views", "public"]) {
  cpSync("src/" + directory, "dist/" + directory, { recursive: true });
}
