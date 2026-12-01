import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hexToBytes, isAddress, keccak256 } from "viem";
import {
  brankassVaultAbi,
  brankassVaultBytecode,
} from "../contracts/BrankassVault.artifact";
import {
  DEPLOYED_DIANA_CONTRACT_ADDRESS,
  DIANA_CHAIN_ID,
  addressExplorerUrl,
  formatCountdown,
  formatQorFromUqor,
  formatQorFromWei,
  shortenAddress,
  txExplorerUrl,
} from "../lib/qorechain/config";
import {
  encodeBankMsgSend,
  explainQoreChainError,
} from "../lib/qorechain/network";
import {
  ML_DSA_87_PUBKEY_BYTES,
  ML_DSA_87_SIGNATURE_BYTES,
  buildVetoMessageHex,
  generateVetoKeyFile,
  hashRecoveryNote,
  parseVetoKeyFile,
  signVetoMessage,
  verifyVetoSignature,
} from "../lib/qorechain/pqc";
import {
  SANDBOX_CONTRACT,
  createInitialSandboxState,
  verifySandboxEmergencyVeto,
} from "../lib/sandbox";

describe("ML-DSA-87 post-quantum veto cryptography (@qorechain/pqc)", () => {
  it("generates a valid FIPS-204 ML-DSA-87 keyfile with 2,592B pubkey and keccak256 commitment", () => {
    const kf = generateVetoKeyFile();
    assert.equal(kf.algorithm, "ML-DSA-87");
    assert.equal(kf.standard, "NIST FIPS-204");
    assert.equal(hexToBytes(kf.publicKeyHex).length, ML_DSA_87_PUBKEY_BYTES);
    assert.equal(kf.pubkeyKeccakHash, keccak256(kf.publicKeyHex));

    const roundtrip = parseVetoKeyFile(JSON.stringify(kf));
    assert.equal(roundtrip.pubkeyKeccakHash, kf.pubkeyKeccakHash);
  });

  it("signs and verifies a 4,627B ML-DSA-87 veto signature and rejects tampering/replay", () => {
    const kf = generateVetoKeyFile();
    const recovery = "0xea13780493635a33734d93fc1bd8e5ec7177dfa5";
    const attacker = "0x000000000000000000000000000000000000dead";

    const msg = buildVetoMessageHex({
      chainId: DIANA_CHAIN_ID,
      contractAddress: DEPLOYED_DIANA_CONTRACT_ADDRESS,
      vaultId: BigInt(1),
      recoveryAddress: recovery,
      nonce: BigInt(0),
    });

    const sig = signVetoMessage(kf.secretKeyHex, msg);
    assert.equal(hexToBytes(sig).length, ML_DSA_87_SIGNATURE_BYTES);
    assert.equal(verifyVetoSignature(kf.publicKeyHex, sig, msg), true);

    // Front-running attempt: different recovery address
    const tamperedRecovery = buildVetoMessageHex({
      chainId: DIANA_CHAIN_ID,
      contractAddress: DEPLOYED_DIANA_CONTRACT_ADDRESS,
      vaultId: BigInt(1),
      recoveryAddress: attacker,
      nonce: BigInt(0),
    });
    assert.equal(verifyVetoSignature(kf.publicKeyHex, sig, tamperedRecovery), false);

    // Replay attempt: incremented nonce
    const replayedNonce = buildVetoMessageHex({
      chainId: DIANA_CHAIN_ID,
      contractAddress: DEPLOYED_DIANA_CONTRACT_ADDRESS,
      vaultId: BigInt(1),
      recoveryAddress: recovery,
      nonce: BigInt(1),
    });
    assert.equal(verifyVetoSignature(kf.publicKeyHex, sig, replayedNonce), false);

    // Wrong public key
    const otherKf = generateVetoKeyFile();
    assert.equal(verifyVetoSignature(otherKf.publicKeyHex, sig, msg), false);

    // Truncated signature
    assert.equal(verifyVetoSignature(kf.publicKeyHex, "0x1234", msg), false);
  });

  it("normalizes case-insensitive EVM addresses when building veto messages", () => {
    const lower = buildVetoMessageHex({
      chainId: DIANA_CHAIN_ID,
      contractAddress: DEPLOYED_DIANA_CONTRACT_ADDRESS.toLowerCase() as `0x${string}`,
      vaultId: BigInt(7),
      recoveryAddress: "0xea13780493635a33734d93fc1bd8e5ec7177dfa5",
      nonce: BigInt(0),
    });
    const upper = buildVetoMessageHex({
      chainId: DIANA_CHAIN_ID,
      contractAddress: DEPLOYED_DIANA_CONTRACT_ADDRESS,
      vaultId: BigInt(7),
      recoveryAddress: "0xEA13780493635A33734d93Fc1BD8e5eC7177dFA5",
      nonce: BigInt(0),
    });
    assert.equal(lower, upper);
  });

  it("hashes recovery notes with SHAKE-256 and returns bytes32(0) for blank input", () => {
    assert.equal(
      hashRecoveryNote("   "),
      "0x0000000000000000000000000000000000000000000000000000000000000000",
    );
    const h1 = hashRecoveryNote("Notary envelope #4");
    const h2 = hashRecoveryNote("Notary envelope #4");
    const h3 = hashRecoveryNote("Notary envelope #5");
    assert.equal(hexToBytes(h1).length, 32);
    assert.equal(h1, h2);
    assert.notEqual(h1, h3);
  });

  it("rejects malformed veto keyfiles", () => {
    assert.throws(() => parseVetoKeyFile("{}"), /missing publicKeyHex/i);
    assert.throws(
      () =>
        parseVetoKeyFile(
          JSON.stringify({ publicKeyHex: "0x1234", secretKeyHex: "0x5678" }),
        ),
      /Invalid ML-DSA-87 public key length/i,
    );
  });
});

describe("QoreChain network helpers & error edge cases", () => {
  it("protobuf-encodes /cosmos.bank.v1beta1.MsgSend deterministically", () => {
    const addr = "qor1agfhspynvddrxu6dj07phk89a3ch0ha93qn4cm";
    const encoded = encodeBankMsgSend({
      fromAddress: addr,
      toAddress: addr,
      denom: "uqor",
      amount: "1",
    });
    // Tag 0x0a (field 1, length-delimited) followed by addr length (42 = 0x2a)
    assert.equal(encoded[0], 0x0a);
    assert.equal(encoded[1], addr.length);
    const text = new TextDecoder().decode(encoded);
    assert.ok(text.includes(addr));
    assert.ok(text.includes("uqor"));
  });

  it("maps wallet rejection, nonce mismatch, contract revert, and long RPC errors cleanly", () => {
    assert.match(
      explainQoreChainError(new Error("User rejected the request.")),
      /cancelled in wallet/i,
    );
    assert.match(
      explainQoreChainError(new Error("nonce too low: next nonce 3, tx nonce 2")),
      /EVM nonce advanced/i,
    );
    assert.equal(
      explainQoreChainError(
        new Error("execution reverted: Brankass: ML-DSA-87 key required\nDetails: ..."),
      ),
      "Brankass: ML-DSA-87 key required",
    );
    const longErr = new Error("RPC timeout: " + "x".repeat(300));
    assert.ok(explainQoreChainError(longErr).length <= 225);
  });
});

describe("Sandbox emergency veto verification & edge cases", () => {
  it("verifies a valid veto signature against a seeded vault and rejects invalid inputs", () => {
    const state = createInitialSandboxState();
    assert.ok(state.vaults.length >= 1);
    const activeVault = state.vaults.find((v) => v.status === "ACTIVE");
    assert.ok(activeVault);

    const kf = generateVetoKeyFile();
    const vaultWithKey = { ...activeVault, vetoPubkeyHash: kf.pubkeyKeccakHash };
    const recovery = "0xea13780493635a33734d93fc1bd8e5ec7177dfa5" as const;

    const msg = buildVetoMessageHex({
      chainId: DIANA_CHAIN_ID,
      contractAddress: SANDBOX_CONTRACT,
      vaultId: vaultWithKey.id,
      recoveryAddress: recovery,
      nonce: vaultWithKey.vetoNonce,
    });
    const sig = signVetoMessage(kf.secretKeyHex, msg);

    const okRes = verifySandboxEmergencyVeto({
      vault: vaultWithKey,
      pubkeyHex: kf.publicKeyHex,
      signatureHex: sig,
      recoveryAddress: recovery,
    });
    assert.equal(okRes.ok, true);

    // Wrong recovery address (front-run)
    const badRecovery = verifySandboxEmergencyVeto({
      vault: vaultWithKey,
      pubkeyHex: kf.publicKeyHex,
      signatureHex: sig,
      recoveryAddress: "0x000000000000000000000000000000000000dead",
    });
    assert.equal(badRecovery.ok, false);

    // Wrong pubkey
    const otherKf = generateVetoKeyFile();
    const badKey = verifySandboxEmergencyVeto({
      vault: vaultWithKey,
      pubkeyHex: otherKf.publicKeyHex,
      signatureHex: sig,
      recoveryAddress: recovery,
    });
    assert.equal(badKey.ok, false);

    // Already vetoed vault
    const closedVault = verifySandboxEmergencyVeto({
      vault: { ...vaultWithKey, status: "VETOED" },
      pubkeyHex: kf.publicKeyHex,
      signatureHex: sig,
      recoveryAddress: recovery,
    });
    assert.equal(closedVault.ok, false);
  });

  it("allows an unrelated third-party relayer to execute emergency veto to a fresh safe wallet", () => {
    const state = createInitialSandboxState();
    const activeVault = state.vaults.find((v) => v.status === "ACTIVE")!;
    const kf = generateVetoKeyFile();
    const vaultWithKey = {
      ...activeVault,
      owner: "0x1111111111111111111111111111111111111111" as const,
      beneficiary: "0x2222222222222222222222222222222222222222" as const,
      vetoPubkeyHash: kf.pubkeyKeccakHash,
    };
    const safeDestination = "0x3333333333333333333333333333333333333333" as const;

    const msg = buildVetoMessageHex({
      chainId: DIANA_CHAIN_ID,
      contractAddress: SANDBOX_CONTRACT,
      vaultId: vaultWithKey.id,
      recoveryAddress: safeDestination,
      nonce: vaultWithKey.vetoNonce,
    });
    const sig = signVetoMessage(kf.secretKeyHex, msg);

    const res = verifySandboxEmergencyVeto({
      vault: vaultWithKey,
      pubkeyHex: kf.publicKeyHex,
      signatureHex: sig,
      recoveryAddress: safeDestination,
    });
    assert.equal(res.ok, true);
  });
});

describe("Config formatters & BrankassVault compiled artifact", () => {
  it("formats QOR amounts, countdowns, addresses, and explorer URLs", () => {
    assert.equal(formatQorFromWei(BigInt("1500000000000000000")), "1.5");
    assert.equal(formatQorFromUqor(BigInt(5000000)), "5");
    assert.equal(formatCountdown(0), "Ready");
    assert.equal(formatCountdown(65), "01m 05s");
    assert.equal(shortenAddress("0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2"), "0x9ee6…b7b2");
    assert.ok(isAddress(DEPLOYED_DIANA_CONTRACT_ADDRESS));
    assert.ok(txExplorerUrl("0xabc").endsWith("/tx/0xabc"));
    assert.ok(addressExplorerUrl("0xabc").endsWith("/address/0xabc"));
  });

  it("exports the expected 23-entry ABI and bytecode for BrankassVault", () => {
    assert.equal(brankassVaultAbi.length, 23);
    assert.ok(brankassVaultBytecode.startsWith("0x"));
    assert.ok(brankassVaultBytecode.length > 10000);
    const fnNames = new Set<string>(
      brankassVaultAbi
        .filter((item) => item.type === "function")
        .map((item) => item.name),
    );
    for (const required of [
      "createVault",
      "heartbeat",
      "claim",
      "ownerCancel",
      "quantumEmergencyVeto",
      "getAccountPqcStatus",
      "getVault",
      "vaultCount",
    ]) {
      assert.ok(fnNames.has(required), `Missing ABI function: ${required}`);
    }
  });
});
