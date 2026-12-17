// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title SealedTreasury — community treasury with encrypted contributions (Zama FHEVM, BSC testnet chain 97)
/// @notice Design target for the Zama track. Amounts are euint64 ciphertext handles:
///         the contract adds contributions homomorphically, so the treasurer can be
///         granted decryption of the TOTAL only, never of individual contributions.
///         Addresses and timing stay public (inherent to FHEVM); amounts stay encrypted.
/// @dev Imports follow the Zama FHEVM Solidity library. Compile/deploy on BSC testnet
///      with the bscTestnet SDK preset; shared testnet relayer needs no API key.
// import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
// import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

contract SealedTreasury /* is ZamaEthereumConfig */ {
    address public treasurer;
    // euint64 private _total;                       // encrypted treasury total
    // mapping(address => euint64) private _mine;    // encrypted per-member contribution
    mapping(address => bool) public isMember;
    uint256 public memberCount;
    uint256 public contributionCount; // count is public, amounts are not

    event MemberJoined(address indexed member);
    event Contributed(address indexed member, uint256 indexed n); // no amount in event
    event AuditorGranted(address indexed auditor, uint256 until);

    constructor() { treasurer = msg.sender; }

    function join() external {
        require(!isMember[msg.sender], "already member");
        isMember[msg.sender] = true;
        memberCount++;
        emit MemberJoined(msg.sender);
    }

    /// @notice Contribute an encrypted amount.
    /// Production body (FHEVM):
    ///   euint64 amt = FHE.fromExternal(encAmount, proof);
    ///   _mine[msg.sender] = FHE.add(_mine[msg.sender], amt);
    ///   _total = FHE.add(_total, amt);
    ///   FHE.allowThis(_total); FHE.allow(_total, treasurer);
    ///   FHE.allowThis(_mine[msg.sender]); FHE.allow(_mine[msg.sender], msg.sender);
    /// Treasurer gets ACL on _total only — individual _mine handles are never allowed to them.
    function contribute(/* externalEuint64 encAmount, bytes calldata proof */) external {
        require(isMember[msg.sender], "join first");
        contributionCount++;
        emit Contributed(msg.sender, contributionCount);
    }

    /// @notice Grant an auditor temporary decryption access to the total (ACL only, no fund movement).
    /// Production body: FHE.allow(_total, auditor);
    function grantAuditor(address auditor, uint256 until) external {
        require(msg.sender == treasurer, "treasurer only");
        emit AuditorGranted(auditor, until);
    }
}
