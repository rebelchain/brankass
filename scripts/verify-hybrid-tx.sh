#!/usr/bin/env bash
# Verify a tx is hybrid-signed on QoreChain Diana testnet. Usage: verify-hybrid-tx.sh <TXHASH>
H="$1"
R="${QORE_REST_URL:-https://api-testnet.qore.host}"
curl -s -m 30 "$R/cosmos/tx/v1beta1/txs/$H" > /tmp/tx.json
python3 - <<'EOF'
import json
d = json.load(open('/tmp/tx.json'))
t = d.get('tx_response', {})
tx = d.get('tx', {})
print('hash   ', t.get('txhash'))
print('height ', t.get('height'), 'code', t.get('code'), 'time', t.get('timestamp'))
print('memo   ', repr(tx.get('body', {}).get('memo')))
print('msgs   ', [m.get('@type') for m in tx.get('body', {}).get('messages', [])])
ext = tx.get('body', {}).get('extension_options', []) + tx.get('body', {}).get('non_critical_extension_options', [])
print('ext    ', [e.get('@type') for e in ext])
for e in t.get('events', []):
    if 'pqc' in e['type']:
        print('event  ', e['type'], {a['key']: a['value'][:80] for a in e['attributes']})
EOF
