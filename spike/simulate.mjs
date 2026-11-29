import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mldsa } from '@qorechain/pqc';
import { createPublicClient, decodeAbiParameters, encodeFunctionData, http, parseAbi, size, toHex } from 'viem';

const compilerPath = process.argv[2];
if (!compilerPath) throw new Error('Pass the path to the Solidity 0.8.24 compiler.');

const artifact = JSON.parse(readFileSync(new URL('out/DianaProbe.sol/DianaProbe.json', import.meta.url), 'utf8'));
const address = '0x0000000000000000000000000000000000000a01';
const abi = parseAbi(['function pqcVerify(bytes pubkey, bytes signature, bytes message) view returns (bool)']);
const client = createPublicClient({
  transport: http('https://evm-testnet.qore.host', { retryCount: 0, timeout: 10000 }),
});

function compileGasProbe(input) {
  // The simulation embeds a disposable public fixture and measures only the verifier call.
  const content = [
    '// SPDX-License-Identifier: MIT',
    'pragma solidity 0.8.24;',
    'contract ReadOnlyGasProbe {',
    '  constructor() {',
    '    bytes memory input = hex"' + input.slice(2) + '";',
    '    uint256 before = gasleft();',
    '    (bool ok, bytes memory result) = address(' + address + ').staticcall(input);',
    '    uint256 spent = before - gasleft();',
    '    require(ok && result.length == 32);',
    '    bytes memory tuple = abi.encode(abi.decode(result, (bool)), spent);',
    '    assembly { return(add(tuple, 32), mload(tuple)) }',
    '  }',
    '}',
  ].join('\n');
  const compiled = spawnSync(compilerPath, ['--standard-json'], {
    input: JSON.stringify({
      language: 'Solidity',
      sources: { 'ReadOnlyGasProbe.sol': { content } },
      settings: {
        evmVersion: artifact.metadata.settings.evmVersion,
        outputSelection: { '*': { '*': ['evm.bytecode.object'] } },
      },
    }),
    encoding: 'utf8',
    timeout: 10000,
  });
  if (compiled.error || compiled.status !== 0) throw compiled.error ?? new Error(compiled.stderr);
  const output = JSON.parse(compiled.stdout);
  const errors = output.errors?.filter(({ severity }) => severity === 'error') ?? [];
  if (errors.length) throw new Error(errors.map(({ message }) => message).join('\n'));
  return '0x' + output.contracts['ReadOnlyGasProbe.sol'].ReadOnlyGasProbe.evm.bytecode.object;
}

async function simulate() {
  assert.equal(await client.getChainId(), 9800, 'Expected the diana EVM chain');
  const blockNumber = await client.getBlockNumber();
  const deployment = { data: artifact.bytecode.object, blockNumber };
  const runtime = await client.call(deployment);
  assert.equal(runtime.data, artifact.deployedBytecode.object, 'Expected the compiled probe runtime');
  const creationGas = await client.estimateGas(deployment);
  console.log(JSON.stringify({
    block: blockNumber.toString(),
    compiler: artifact.metadata.compiler.version,
    evmVersion: artifact.metadata.settings.evmVersion,
    runtimeBytes: size(runtime.data),
    exactRuntimeMatch: true,
    estimatedCreationGas: creationGas.toString(),
  }));

  const message = new TextEncoder().encode('qorechain-msg-v1|qorechain-diana|shotlog-t00-probe-v1');
  const { publicKey, secretKey } = mldsa.keygen();
  const signature = mldsa.sign(secretKey, message);
  secretKey.fill(0);
  const input = encodeFunctionData({
    abi,
    functionName: 'pqcVerify',
    args: [toHex(publicKey), toHex(signature), toHex(message)],
  });
  const simulation = await client.call({ data: compileGasProbe(input), blockNumber });
  const [valid, gas] = decodeAbiParameters([{ type: 'bool' }, { type: 'uint256' }], simulation.data);
  assert.equal(valid, true, 'Expected the simulated contract to verify the signature');
  console.log(JSON.stringify({
    block: blockNumber.toString(),
    mode: 'eth_call constructor simulation',
    valid,
    inputBytes: size(input),
    measuredGas: gas.toString(),
  }));
}

simulate().catch((error) => {
  console.error(error.shortMessage ?? error.message);
  process.exitCode = 1;
});
