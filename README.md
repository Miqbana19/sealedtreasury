# SealedTreasury — Community Treasury with Sealed Amounts

**BNB Chain Privacy Hackathon · Zama track ("Confidential Onchain Finance")**

A community / SME treasury where **contribution amounts stay encrypted**. Members contribute
confidential tokens (ERC-7984 cUSDT on BSC testnet); the contract adds ciphertexts with Zama FHE
(`euint64` homomorphic add), so the treasurer can decrypt **the total only** — never who gave how
much. An auditor can receive temporary, total-only decryption access (ACL), with no power to move funds.

## Why confidentiality is essential here
Community treasuries fail socially when every contribution is public: small givers feel shamed,
large givers get targeted. SealedTreasury keeps accountability (a verifiable total, an auditor path)
without exposing individuals. Addresses and timing remain public — inherent to FHEVM — amounts do not.

## Who sees what
| Role | Sees | Never sees |
|---|---|---|
| Public | member addresses, contribution counts, ciphertext handles | any amount |
| Member | own encrypted total (decryptable by them) | others' amounts |
| Treasurer | treasury total | individual contributions |
| Auditor | total, temporary grant | breakdown, fund movement |

## How it works
```mermaid
flowchart LR
  M[Member] -->|encrypt amount, Zama SDK bscTestnet| C[SealedTreasury.sol BSC testnet 97]
  C -->|FHE.add ciphertexts| T[Encrypted total euint64]
  T -->|ACL: treasurer| TR[Treasurer decrypts total only]
  T -->|ACL: temporary grant| A[Auditor]
  C -->|handles + counts| P[Public view]
```
- Contract design: `contracts/SealedTreasury.sol` — `contribute(externalEuint64, proof)`,
  `FHE.add` into per-member and total handles, `FHE.allow(total, treasurer)`, member ACL on own handle only.
- SDK: `@zama-fhe/sdk` with the `bscTestnet` preset (chain 97); the shared Zama testnet relayer needs no API key.
- Confidential token: ERC-7984 wrapper (cUSDT/cUSDC mock on BSC testnet) for shielded contributions.

## Demo honesty
The hosted demo mirrors the exact role/ACL model with AES-256-GCM sealing server-side, clearly labelled
in the UI, so judges can test the flow without a wallet. The FHEVM contract + SDK path above is the
production design for BSC testnet. No real funds are touched anywhere.

## Run
```bash
node app/server.mjs   # http://localhost:3100
node test-app.mjs     # 10 checks: public hides amounts, treasurer total, auditor one-time code…
```
