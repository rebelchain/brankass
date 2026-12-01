#!/usr/bin/env bash
# Zero-install, read-only claim verifier for Brankass on QoreChain Diana Testnet (9800).
# Requires only python3 (with standard library urllib/json — zero npm install needed).
set -euo pipefail

python3 - <<'PY'
import json
import sys
import time
import urllib.request

REST = "https://api-testnet.qore.host"
EVM = "https://evm-testnet.qore.host"
APP = "https://brankass.vercel.app"

QOR_ADDR = "qor1agfhspynvddrxu6dj07phk89a3ch0ha93qn4cm"
EVM_ADDR = "0xea13780493635a33734d93fc1bd8e5ec7177dfa5"
CONTRACT = "0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2"

TX_REGISTER_PQC = "5111FC2042AC672717DD0A352FE115E7CBA2392744F9E3733D1C76BDE2DB7495"
TX_OPEN_WINDOW  = "87C43CA70F78D2311502001F3316EC91611165D874B4ABFD3C6A2A777E0BCE36"
TX_HYBRID_PING  = "55070CA9B15C174CA88B976D1FB9561950F96960045728877152FBA6FE7B45F0"
TX_DEPLOY       = "0xebd63095611efc7c0e96f3223b3362401bf78ff34a82b0aa00997ecbd9f26dd6"
TX_CREATE_V1    = "0xba48b4572d5f4c0ccc89e717b7b34c46a3edb30c39e72c81f48b42f53bf88fd2"
TX_HEARTBEAT_V1 = "0xc7d161ed9e38e49737c5f2d79df47eb3e9367a84f25ecf89b69f6bdbfec89e2e"
TX_VETO_V1      = "0xf8b97f726f1085b1816ceb369efcdb860ab775fb7bb0ce64faa9ab04b794bf8e"
TX_CREATE_V2    = "0x57d5744a274d019cc518366f0d7ad5c04cb7021116384c226156674eb4db5b26"
TX_CLAIM_V2     = "0xcaf40cf541a536f2525f206ea5681034b6c05e15a7ee01179b18868be9f73e37"

passed = 0
failed = 0
t0 = time.time()

def get_json(url: str):
    req = urllib.request.Request(url, headers={"User-Agent": "brankass-verify/1.0"})
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode("utf-8"))

def evm_rpc(method: str, params: list):
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode("utf-8")
    req = urllib.request.Request(
        EVM,
        data=body,
        headers={"Content-Type": "application/json", "User-Agent": "brankass-verify/1.0"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=25) as r:
        data = json.loads(r.read().decode("utf-8"))
    if "error" in data:
        raise RuntimeError(str(data["error"]))
    return data["result"]

def check(label: str, fn):
    global passed, failed
    try:
        detail = fn()
        passed += 1
        print(f"  [PASS] {label} — {detail}")
    except Exception as exc:
        failed += 1
        print(f"  [FAIL] {label} — {exc}")

print("Brankass — Independent Claim Verification (QoreChain Diana Testnet 9800)\n")

def c1():
    ni = get_json(f"{REST}/cosmos/base/tendermint/v1beta1/node_info")
    net = ni["default_node_info"]["network"]
    cid = int(evm_rpc("eth_chainId", []), 16)
    assert net == "qorechain-diana", f"unexpected network {net}"
    assert cid == 9800, f"unexpected chainId {cid}"
    return f"cosmos={net}, evmChainId={cid}"
check("01. Network endpoints (qorechain-diana / 9800)", c1)

def c2():
    d = get_json(f"{REST}/qorechain/pqc/v1/account/{QOR_ADDR}")
    acc = d.get("account") or {}
    assert d.get("found") is True, "PQC account not found"
    assert acc.get("algorithm_id") == 1, f"algorithm_id={acc.get('algorithm_id')}"
    assert acc.get("possession_proven") is True, "possession_proven != true"
    return f"algorithm={acc.get('algorithm_name')}, possession_proven=true"
check("02. Deployer ML-DSA-87 key & PoP on REST", c2)

def c3():
    d = get_json(f"{REST}/cosmos/tx/v1beta1/txs/{TX_REGISTER_PQC}")
    tr = d["tx_response"]
    msgs = [m["@type"] for m in d["tx"]["body"]["messages"]]
    assert tr["code"] == 0 and "/qorechain.pqc.v1.MsgRegisterPQCKeyV2" in msgs
    return f"height={tr['height']}, MsgRegisterPQCKeyV2"
check("03. Key registration tx (5111FC20...DB7495)", c3)

def verify_hybrid_cosmos_tx(tx_hash: str, expected_msg: str, expected_memo=None):
    d = get_json(f"{REST}/cosmos/tx/v1beta1/txs/{tx_hash}")
    tr = d["tx_response"]
    body = d["tx"]["body"]
    msgs = [m["@type"] for m in body["messages"]]
    exts = [e["@type"] for e in body.get("extension_options", [])]
    assert tr["code"] == 0, f"code={tr['code']}"
    assert expected_msg in msgs, f"msgs={msgs}"
    assert "/qorechain.pqc.v1.PQCHybridSignature" in exts, f"exts={exts}"
    if expected_memo is not None:
        assert body.get("memo") == expected_memo, f"memo={body.get('memo')!r}"
    verified = False
    for ev in tr.get("events", []):
        if ev["type"] == "pqc_hybrid_verify":
            attrs = {a["key"]: a["value"] for a in ev["attributes"]}
            if attrs.get("status") == "verified":
                verified = True
    assert verified, "missing pqc_hybrid_verify status=verified"
    return f"height={tr['height']}, pqc_hybrid_verify=verified"

check(
    "04. Hybrid MsgOpenEVMWindow tx (87C43CA7...E0BCE36)",
    lambda: verify_hybrid_cosmos_tx(TX_OPEN_WINDOW, "/qorechain.pqc.v1.MsgOpenEVMWindow"),
)
check(
    "05. App Hybrid Check-In MsgSend tx (55070CA9...7B45F0)",
    lambda: verify_hybrid_cosmos_tx(
        TX_HYBRID_PING,
        "/cosmos.bank.v1beta1.MsgSend",
        "Brankass: ML-DSA-87 hybrid check-in",
    ),
)

def c6():
    code = evm_rpc("eth_getCode", [CONTRACT, "latest"])
    size = (len(code) - 2) // 2
    rec = evm_rpc("eth_getTransactionReceipt", [TX_DEPLOY])
    assert size == 7862, f"unexpected runtime size {size}"
    assert int(rec["status"], 16) == 1
    assert rec["contractAddress"].lower() == CONTRACT.lower()
    return f"block={int(rec['blockNumber'], 16)}, runtimeBytes={size}"
check("06. BrankassVault deployment & bytecode (0x9ee6...b7b2)", c6)

def c7():
    padded = EVM_ADDR[2:].lower().rjust(64, "0")
    raw = evm_rpc("eth_call", [{"to": CONTRACT, "data": "0x750f94f0" + padded}, "latest"])[2:]
    reg = int(raw[0:64], 16) == 1
    alg = int(raw[64:128], 16)
    pop = int(raw[128:192], 16) == 1
    assert reg and alg == 1 and pop, f"decoded={(reg, alg, pop)}"
    return "registered=true, algorithmId=1, possessionProven=true"
check("07. Live contract -> precompile 0x0a02 getAccountPqcStatus", c7)

def c8():
    raw = evm_rpc("eth_call", [{"to": CONTRACT, "data": "0xa7c6a100"}, "latest"])
    count = int(raw, 16)
    assert count >= 2, f"vaultCount={count}"
    return f"vaultCount={count}"
check("08. On-chain vaultCount >= 2", c8)

def check_evm_tx(tx_hash: str, expected_block: int):
    rec = evm_rpc("eth_getTransactionReceipt", [tx_hash])
    assert int(rec["status"], 16) == 1, "tx reverted"
    assert rec["to"].lower() == CONTRACT.lower(), f"wrong target {rec['to']}"
    blk = int(rec["blockNumber"], 16)
    gas = int(rec["gasUsed"], 16)
    assert blk == expected_block, f"block={blk}"
    return f"block={blk}, gasUsed={gas:,}"

def get_vault_status(vault_id: int) -> int:
    arg = hex(vault_id)[2:].rjust(64, "0")
    raw = evm_rpc("eth_call", [{"to": CONTRACT, "data": "0x9403b634" + arg}, "latest"])[2:]
    # Return tuple offset is first word (0x20), struct fields start at word 1 (index 0 = id, ..., index 5 = status)
    offset = int(raw[0:64], 16) * 2
    base = offset if offset == 64 and int(raw[64:128], 16) == vault_id else 0
    vid = int(raw[base + 0 : base + 64], 16)
    status = int(raw[base + 5 * 64 : base + 6 * 64], 16)
    assert vid == vault_id, f"vid={vid}"
    return status

check("09. Vault #1 createVault (0xba48b4...8fd2)", lambda: check_evm_tx(TX_CREATE_V1, 11092922))
check("10. Vault #1 heartbeat (0xc7d161...9e2e)", lambda: check_evm_tx(TX_HEARTBEAT_V1, 11092937))

def c11():
    info = check_evm_tx(TX_VETO_V1, 11093002)
    st = get_vault_status(1)
    assert st == 3, f"expected VETOED(3), got {st}"
    return f"{info}, vaultStatus=VETOED(3)"
check("11. Vault #1 ML-DSA-87 quantumEmergencyVeto via 0x0a01 (0xf8b97f...bf8e)", c11)

check("12. Vault #2 createVault (0x57d574...b5b26)", lambda: check_evm_tx(TX_CREATE_V2, 11094834))

def c13():
    info = check_evm_tx(TX_CLAIM_V2, 11094880)
    st = get_vault_status(2)
    assert st == 1, f"expected CLAIMED(1), got {st}"
    return f"{info}, vaultStatus=CLAIMED(1)"
check("13. Vault #2 maturity claim (0xcaf40c...73e37)", c13)

def c14():
    for path in ("/", "/app"):
        req = urllib.request.Request(APP + path, headers={"User-Agent": "brankass-verify/1.0"})
        with urllib.request.urlopen(req, timeout=20) as r:
            assert r.status == 200, f"{path} returned {r.status}"
    return f"{APP} & {APP}/app -> HTTP 200"
check("14. Live Vercel web application", c14)

elapsed = time.time() - t0
print(f"\nSummary: {passed}/{passed + failed} checks passed in {elapsed:.1f}s")
if failed > 0:
    sys.exit(1)
print("ALL CHECKS PASSED")
PY
