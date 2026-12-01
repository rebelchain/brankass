/**
 * Read-only live smoke test against QoreChain Diana Testnet (Chain ID 9800):
 * 1. Verifies precompile 0x...0a02 (pqcKeyStatus v3.2.4 4-tuple) + REST EVM window for a qor1... address
 * 2. Generates a fresh ephemeral FIPS-204 ML-DSA-87 keypair via @qorechain/pqc, signs a test message,
 *    and verifies both valid (true) and tampered (false) signatures against precompile 0x...0a01 (pqcVerify).
 *
 * Usage: npx tsx scripts/verify-precompiles.ts <qor1...>
 */
import { toEvmAddress } from "@qorechain/evm";
import {
  createDianaPublicClient,
  fetchAccountPqcStatus,
  fetchLiveEvmWindow,
} from "../lib/qorechain/network";
import {
  buildVetoMessageHex,
  generateVetoKeyFile,
  signVetoMessage,
} from "../lib/qorechain/pqc";
import { DIANA_CHAIN_ID, IQORE_PQC_V324_ABI, PQC_VERIFY_PRECOMPILE } from "../lib/qorechain/config";

async function main() {
  const qor = process.argv[2] ?? "qor1agfhspynvddrxu6dj07phk89a3ch0ha93qn4cm";
  const evm = toEvmAddress(qor);
  console.log(`qorAddress: ${qor}`);
  console.log(`evmAddress: ${evm}`);

  const pqcStatus = await fetchAccountPqcStatus(evm);
  console.log("0x0a02 pqcKeyStatus:", pqcStatus);

  const evmWindow = await fetchLiveEvmWindow(evm);
  console.log("REST evmWindow:", evmWindow);

  const kp = generateVetoKeyFile();
  const msg = buildVetoMessageHex({
    chainId: DIANA_CHAIN_ID,
    contractAddress: evm,
    vaultId: BigInt(1),
    recoveryAddress: evm,
    nonce: BigInt(0),
  });
  const sig = signVetoMessage(kp.secretKeyHex, msg);
  const client = createDianaPublicClient();

  const valid = await client.readContract({
    address: PQC_VERIFY_PRECOMPILE,
    abi: IQORE_PQC_V324_ABI,
    functionName: "pqcVerify",
    args: [kp.publicKeyHex, sig, msg],
  });

  const tamperedMsg = buildVetoMessageHex({
    chainId: DIANA_CHAIN_ID,
    contractAddress: evm,
    vaultId: BigInt(1),
    recoveryAddress: evm,
    nonce: BigInt(1),
  });
  const invalid = await client.readContract({
    address: PQC_VERIFY_PRECOMPILE,
    abi: IQORE_PQC_V324_ABI,
    functionName: "pqcVerify",
    args: [kp.publicKeyHex, sig, tamperedMsg],
  });

  console.log("0x0a01 pqcVerify(valid):", valid);
  console.log("0x0a01 pqcVerify(tampered):", invalid);

  if (!valid || invalid) {
    throw new Error(`Unexpected 0x0a01 pqcVerify result: valid=${valid}, invalid=${invalid}`);
  }
  console.log("PASS: Both 0x0a01 and 0x0a02 precompiles verified live on Diana Testnet.");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
