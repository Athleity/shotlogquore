import { readFileSync, writeFileSync } from "node:fs";

const artifact = new URL("../../out/ShotLog.sol/ShotLog.json", import.meta.url);
const destination = new URL("../src/lib/shotlogAbi.ts", import.meta.url);
const { abi } = JSON.parse(readFileSync(artifact, "utf8"));
writeFileSync(destination, `// Generated from Foundry by npm run sync:abi.\nexport const shotLogAbi = ${JSON.stringify(abi, null, 2)} as const;\n`);
