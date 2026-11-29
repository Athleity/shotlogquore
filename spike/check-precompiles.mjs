import assert from 'node:assert/strict';
import { toEvmAddress, toQorAddress } from '@qorechain/evm/window';
import { mldsa } from '@qorechain/pqc';
import { createPublicClient, http, isAddress, parseAbi, size, toHex, zeroAddress } from 'viem';

const restUrl = 'https://api-testnet.qore.host';
const verify = '0x0000000000000000000000000000000000000a01';
const keyStatus = '0x0000000000000000000000000000000000000a02';
const abi = parseAbi([
  'function pqcKeyStatus(address account) view returns (bool registered, uint8 algorithmId, bytes pubkey, bool possessionProven)',
  'function pqcVerify(bytes pubkey, bytes signature, bytes message) view returns (bool)',
]);
const client = createPublicClient({
  transport: http('https://evm-testnet.qore.host', { retryCount: 0, timeout: 10000 }),
});

function getEvmAddress(input) {
  if (isAddress(input)) return input;
  if (/^qor1[0-9a-z]{38}$/.test(input)) return toEvmAddress(input);
  throw new Error('Provide a public qor1 or 0x address.');
}

async function readRest(path) {
  const response = await fetch(`${restUrl}${path}`, {
    headers: { origin: 'http://localhost:4173' },
    signal: AbortSignal.timeout(10000),
  });
  return {
    http: response.status,
    cors: response.headers.get('access-control-allow-origin'),
    body: await response.json(),
  };
}

function print(result) {
  console.log(JSON.stringify(result, (_key, value) => {
    if (typeof value === 'string' && value.length > 1000) return `[${value.length} characters]`;
    return value;
  }));
}

async function check() {
  const account = getEvmAddress(process.argv[2] ?? zeroAddress);
  const qorAddress = toQorAddress(account);
  const chainId = await client.getChainId();
  assert.equal(chainId, 9800, 'Expected the diana EVM chain');
  const blockNumber = await client.getBlockNumber();
  print({ network: 'qorechain-diana', chainId, block: blockNumber.toString(), account, qorAddress });

  const [[registered, algorithmId, pubkey, possessionProven], accountRest, windowRest] = await Promise.all([
    client.readContract({ address: keyStatus, abi, functionName: 'pqcKeyStatus', args: [account], blockNumber }),
    readRest(`/qorechain/pqc/v1/account/${qorAddress}`),
    readRest(`/qorechain/pqc/v1/evm_window/${qorAddress}`),
  ]);
  print({ pqcKeyStatus: { registered, algorithmId, pubkeyBytes: size(pubkey), possessionProven } });
  print({ accountRest, windowRest });

  const data = 'shotlog-t00-probe-v1';
  const plain = new TextEncoder().encode(data);
  const prefixed = new TextEncoder().encode(`qorechain-msg-v1|qorechain-diana|${data}`);
  const { publicKey, secretKey } = mldsa.keygen();
  const plainSignature = mldsa.sign(secretKey, plain);
  const prefixedSignature = mldsa.sign(secretKey, prefixed);
  assert.deepEqual(mldsa.sign(secretKey, prefixed), prefixedSignature, 'Expected deterministic signing');
  secretKey.fill(0);
  assert.equal(publicKey.length, 2592);
  assert.equal(prefixedSignature.length, 4627);
  assert.equal(mldsa.verify(publicKey, prefixed, prefixedSignature), true, 'Local ML-DSA-87 verification');

  for (const [name, signature, message, expected] of [
    ['plain', plainSignature, plain, true],
    ['prefixed', prefixedSignature, prefixed, true],
    ['changed message', plainSignature, prefixed, false],
  ]) {
    const valid = await client.readContract({
      address: verify,
      abi,
      functionName: 'pqcVerify',
      args: [toHex(publicKey), toHex(signature), toHex(message)],
      blockNumber,
    });
    print({ pqcVerify: name, valid, publicKeyBytes: publicKey.length, signatureBytes: signature.length });
    assert.equal(valid, expected, `diana pqcVerify for ${name}`);
  }

  const directGasEstimate = await client.estimateContractGas({
    address: verify,
    abi,
    functionName: 'pqcVerify',
    args: [toHex(publicKey), toHex(prefixedSignature), toHex(prefixed)],
  });
  print({ pqcVerify: 'prefixed', directGasEstimate: directGasEstimate.toString() });
}

check().catch((error) => {
  console.error(error.shortMessage ?? error.message);
  process.exitCode = 1;
});
