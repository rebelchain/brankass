#!/usr/bin/env bash
# Read-only account status check on QoreChain Diana testnet. Usage: check-account.sh qor1...
A="$1"
R="${QORE_REST_URL:-https://api-testnet.qore.host}"
echo "## pqc account"; curl -s -m 20 "$R/qorechain/pqc/v1/account/$A" | cut -c1-400; echo
echo "## evm window"; curl -s -m 20 "$R/qorechain/pqc/v1/evm_window/$A" | cut -c1-500; echo
echo "## balance"; curl -s -m 20 "$R/cosmos/bank/v1beta1/balances/$A"; echo
echo "## auth account"; curl -s -m 20 "$R/cosmos/auth/v1beta1/accounts/$A" | cut -c1-600; echo
echo "## recent txs (sender)"
curl -s -m 30 "$R/cosmos/tx/v1beta1/txs?query=message.sender='$A'&pagination.limit=10&order_by=ORDER_BY_DESC" > /tmp/txs.json
python3 - <<'EOF'
import json
d = json.load(open('/tmp/txs.json'))
for t in d.get('tx_responses', []):
    msgs = [m.get('@type') for m in t.get('tx', {}).get('body', {}).get('messages', [])]
    print(t['txhash'], t['height'], 'code', t['code'], t['timestamp'], msgs)
print('total', d.get('total'), d.get('message', ''))
EOF
