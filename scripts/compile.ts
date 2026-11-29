/**
 * compile.ts — compiles contracts/BrankassVault.sol using solc (with optimizer)
 * and emits contracts/BrankassVault.artifact.ts with a typed `as const` ABI and
 * 0x-prefixed creation bytecode for viem and @qorechain/evm.
 */
import fs from "node:fs";
import path from "node:path";
import solc from "solc";

const rootDir = process.cwd();
const contractsDir = path.join(rootDir, "contracts");
const mainContractPath = path.join(contractsDir, "BrankassVault.sol");
const outputPath = path.join(contractsDir, "BrankassVault.artifact.ts");

function findImport(importPath: string): { contents: string } | { error: string } {
  const candidates = [
    path.join(contractsDir, importPath),
    path.join(rootDir, importPath),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return { contents: fs.readFileSync(candidate, "utf8") };
    }
  }
  return { error: `File not found: ${importPath}` };
}

function main(): void {
  const source = fs.readFileSync(mainContractPath, "utf8");

  const input = {
    language: "Solidity",
    sources: {
      "BrankassVault.sol": { content: source },
    },
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "paris",
      outputSelection: {
        "*": {
          "*": ["abi", "evm.bytecode.object"],
        },
      },
    },
  };

  const output = JSON.parse(
    solc.compile(JSON.stringify(input), { import: findImport }),
  );

  if (output.errors) {
    const fatal = output.errors.filter((e: { severity: string }) => e.severity === "error");
    for (const err of output.errors) {
      console.error(err.formattedMessage);
    }
    if (fatal.length > 0) {
      process.exit(1);
    }
  }

  const compiled = output.contracts["BrankassVault.sol"]["BrankassVault"];
  const abi = compiled.abi;
  const bytecode = `0x${compiled.evm.bytecode.object}`;

  const banner = `/**
 * Compiled artifact for \`contracts/BrankassVault.sol\`.
 *
 * Generated with solc ${solc.version()} (optimizer enabled, 200 runs, evmVersion: paris).
 * Regenerate after editing the Solidity source by running: \`npm run compile\`.
 */
import type { Hex } from "viem";

export const brankassVaultAbi = ${JSON.stringify(abi, null, 2)} as const;

/** Creation bytecode (\`0x\`-prefixed). */
export const brankassVaultBytecode: Hex = "${bytecode}";
`;

  fs.writeFileSync(outputPath, banner, "utf8");
  console.log(`Compiled BrankassVault -> ${path.relative(rootDir, outputPath)}`);
  console.log(`ABI items: ${abi.length} | Bytecode bytes: ${(bytecode.length - 2) / 2}`);
}

main();
