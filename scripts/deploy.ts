/**
 * deploy.ts — deploy BrankassVault to the QoreChain Diana Testnet (Chain ID 9800)
 * using @qorechain/evm + viem, adapted from the official `create-qorechain-dapp`
 * `evm-solidity` starter template.
 *
 * Prerequisites:
 *   1. A Coin-60 (eth_secp256k1) funded testnet account (QORE_EVM_PRIVATE_KEY).
 *   2. Registered ML-DSA-87 PQC key on that account.
 *   3. An active EVM authorisation window opened via hybrid-signed MsgOpenEVMWindow
 *      (in QoreX or CLI) BEFORE running this script.
 */
import {
  classifyEvmWindowRejection,
  createEvmClient,
  deployContract,
  evmAccountFromPrivateKey,
  evmWindowStatus,
  readContract,
  toQorAddress,
} from "@qorechain/evm";
import type { Address, Hex } from "viem";

import {
  brankassVaultAbi,
  brankassVaultBytecode,
} from "../contracts/BrankassVault.artifact";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

async function main(): Promise<void> {
  const evmRpc = process.env.QORE_EVM_RPC_URL ?? "https://evm-testnet.qore.host";
  const restUrl = process.env.NEXT_PUBLIC_QORE_REST_URL ?? "https://api-testnet.qore.host";
  const privateKey = requireEnv("QORE_EVM_PRIVATE_KEY") as Hex;

  const client = await createEvmClient({ endpoints: { evmRpc } });
  const account = evmAccountFromPrivateKey(privateKey);
  const wallet = client.getWalletClient(account);
  const chainId = await client.getChainId();
  const qorAddr = toQorAddress(account.address);

  console.log(`network:   QoreChain EVM (chain id ${chainId})`);
  console.log(`deployer:  ${account.address} (${qorAddr})`);

  // Pre-flight check: inspect live EVM authorisation window over REST.
  try {
    const win = await evmWindowStatus({ rest: restUrl, address: account.address });
    console.log(
      `window:    ${win.live ? "LIVE" : "NOT LIVE"} (remainingBlocks=${win.remainingBlocks}, remainingTxs=${win.remainingTxs}, remainingUqor=${win.remainingValue})`,
    );
    if (!win.live) {
      console.warn(
        "WARNING: No live EVM authorisation window found. Open one in QoreX (Coin-60 account) before deploying.",
      );
    }
  } catch (e) {
    console.warn("Could not query REST window status:", e instanceof Error ? e.message : e);
  }

  console.log("\nDeploying BrankassVault…");
  const deployHash = await deployContract(wallet, {
    abi: brankassVaultAbi,
    bytecode: brankassVaultBytecode,
    args: [],
  });
  console.log(`deploy tx: ${deployHash}`);

  const receipt = await client.publicClient.waitForTransactionReceipt({
    hash: deployHash,
  });
  const contract = receipt.contractAddress;
  if (!contract) {
    throw new Error("Deployment receipt did not include a contract address.");
  }

  console.log(`deployed:  ${contract}`);
  console.log(`block:     ${receipt.blockNumber}`);
  console.log(`explorer:  https://explore.qore.network/tx/${deployHash}`);

  // Smoke-test: read vaultCount and deployer's PQC key status through the live contract -> 0x...0a02 precompile.
  const count = await readContract(client.publicClient, {
    address: contract as Address,
    abi: brankassVaultAbi,
    functionName: "vaultCount",
  });
  console.log(`\nvaultCount: ${count}`);

  try {
    const pqcStatus = await readContract(client.publicClient, {
      address: contract as Address,
      abi: brankassVaultAbi,
      functionName: "getAccountPqcStatus",
      args: [account.address],
    });
    console.log("precompile 0x...0a02 pqcKeyStatus(deployer):", pqcStatus);
  } catch (e) {
    console.warn(
      "pqcKeyStatus read warning (expected only if precompile 0x...0a02 is inactive on this node):",
      e instanceof Error ? e.message : e,
    );
  }

  console.log("\nNext step: set this in your .env.local / Vercel env:");
  console.log(`NEXT_PUBLIC_BRANKASS_CONTRACT_ADDRESS=${contract}`);
}

main().catch((err: unknown) => {
  console.error("\nDeploy failed.");
  const kind = classifyEvmWindowRejection(err);
  if (kind) {
    console.error(`QoreChain EVM Window refusal classified as: "${kind}"`);
    console.error(
      "Ensure your deployer is a Coin-60 (eth_secp256k1) account with a registered ML-DSA-87 key and an active MsgOpenEVMWindow.",
    );
  }
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
