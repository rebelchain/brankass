// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./interfaces/IQorePQC.sol";

/// @title BrankassVault
/// @notice Quantum-safe Time-Lock, Dead Man's Switch, and On-Chain ML-DSA-87
///         Emergency Veto vault built natively for QoreChain Diana Testnet (9800).
/// @dev Uses QoreChain's active EVM precompiles:
///      - 0x...0a02 (pqcKeyStatus): enforces registered ML-DSA-87 key at vault creation
///      - 0x...0a01 (pqcVerify): verifies 4,627-byte ML-DSA-87 emergency veto signatures on-chain
///      Follows QoreChain footprint best practices: pay-to-pubkey-hash (32 bytes stored)
///      and verify-and-discard signatures (4,627-byte signature never written to storage).
contract BrankassVault {
    IQorePQC public constant PQC_VERIFY =
        IQorePQC(0x0000000000000000000000000000000000000a01);
    IQorePQC public constant PQC_STATUS =
        IQorePQC(0x0000000000000000000000000000000000000a02);

    uint256 public constant MIN_DURATION = 60; // 60 seconds (enables fast judge demo mode)
    uint256 public constant MAX_DURATION = 3650 days; // 10 years
    uint256 public constant ML_DSA_87_PUBKEY_LEN = 2592;
    uint256 public constant ML_DSA_87_SIG_LEN = 4627;

    enum VaultMode {
        TIMELOCK,
        DEADMAN
    }

    enum VaultStatus {
        ACTIVE,
        CLAIMED,
        CANCELLED,
        VETOED
    }

    struct Vault {
        uint256 id;
        address owner;
        address beneficiary;
        uint256 amount;
        VaultMode mode;
        VaultStatus status;
        uint64 createdAt;
        uint64 unlockTime;
        uint64 heartbeatInterval;
        uint64 lastHeartbeat;
        bytes32 noteHash;
        bytes32 vetoPubkeyHash;
        bool ownerPossessionProven;
        bool strictPoP;
        uint256 vetoNonce;
    }

    uint256 public vaultCount;
    mapping(uint256 => Vault) private _vaults;
    mapping(address => uint256[]) private _ownerVaultIds;
    mapping(address => uint256[]) private _beneficiaryVaultIds;

    uint256 private _locked = 1;

    modifier nonReentrant() {
        require(_locked == 1, "Brankass: reentrant call");
        _locked = 2;
        _;
        _locked = 1;
    }

    event VaultCreated(
        uint256 indexed vaultId,
        address indexed owner,
        address indexed beneficiary,
        uint256 amount,
        VaultMode mode,
        uint64 deadline,
        bytes32 vetoPubkeyHash,
        bool ownerPossessionProven
    );

    event HeartbeatRecorded(
        uint256 indexed vaultId,
        address indexed owner,
        uint64 newLastHeartbeat,
        uint64 newDeadline
    );

    event VaultClaimed(
        uint256 indexed vaultId,
        address indexed beneficiary,
        uint256 amount
    );

    event VaultCancelled(
        uint256 indexed vaultId,
        address indexed owner,
        uint256 amount
    );

    event QuantumEmergencyVetoExecuted(
        uint256 indexed vaultId,
        address indexed caller,
        address indexed recoveryAddress,
        uint256 amount,
        bytes32 vetoPubkeyHash
    );

    /// @notice Create a new quantum-guarded Time-Lock or Dead Man's Switch vault.
    /// @param beneficiary Address eligible to claim after unlock/inactivity deadline.
    /// @param mode TIMELOCK (0) or DEADMAN (1).
    /// @param durationSeconds Lock duration (TIMELOCK) or check-in interval (DEADMAN).
    /// @param noteHash Client-side SHAKE-256 digest of optional recovery instructions.
    /// @param vetoPubkeyHash keccak256 of an ML-DSA-87 public key for on-chain emergency veto (bytes32(0) to disable).
    /// @param strictPoP When true, requires owner's PQC key to have verified proof of possession (v3.2.4+).
    function createVault(
        address beneficiary,
        VaultMode mode,
        uint64 durationSeconds,
        bytes32 noteHash,
        bytes32 vetoPubkeyHash,
        bool strictPoP
    ) external payable nonReentrant returns (uint256 vaultId) {
        require(msg.value > 0, "Brankass: deposit must be > 0");
        require(beneficiary != address(0), "Brankass: invalid beneficiary");
        require(
            durationSeconds >= MIN_DURATION && durationSeconds <= MAX_DURATION,
            "Brankass: duration out of bounds"
        );

        // Enforce native QoreChain post-quantum key registration via precompile 0x...0a02.
        // Typed interface call safely reverts if precompile is inactive (empty return data).
        bool possessionProven = _requireOwnerPqcKey(msg.sender, strictPoP);

        vaultCount += 1;
        vaultId = vaultCount;

        uint64 nowTs = uint64(block.timestamp);
        uint64 deadline = nowTs + durationSeconds;

        Vault storage v = _vaults[vaultId];
        v.id = vaultId;
        v.owner = msg.sender;
        v.beneficiary = beneficiary;
        v.amount = msg.value;
        v.mode = mode;
        v.status = VaultStatus.ACTIVE;
        v.createdAt = nowTs;
        if (mode == VaultMode.TIMELOCK) {
            v.unlockTime = deadline;
        } else {
            v.heartbeatInterval = durationSeconds;
            v.lastHeartbeat = nowTs;
        }
        v.noteHash = noteHash;
        v.vetoPubkeyHash = vetoPubkeyHash;
        v.ownerPossessionProven = possessionProven;
        v.strictPoP = strictPoP;

        _ownerVaultIds[msg.sender].push(vaultId);
        _beneficiaryVaultIds[beneficiary].push(vaultId);

        emit VaultCreated(
            vaultId,
            msg.sender,
            beneficiary,
            msg.value,
            mode,
            deadline,
            vetoPubkeyHash,
            possessionProven
        );
    }

    function _requireOwnerPqcKey(
        address account,
        bool strictPoP
    ) internal view returns (bool possessionProven) {
        bool registered;
        uint8 algorithmId;
        (registered, algorithmId, , possessionProven) = PQC_STATUS.pqcKeyStatus(account);
        require(registered && algorithmId == 1, "Brankass: ML-DSA-87 key required");
        if (strictPoP) {
            require(possessionProven, "Brankass: proof of possession required");
        }
    }

    /// @notice Record an owner check-in on a Dead Man's Switch vault, resetting its deadline.
    function heartbeat(uint256 vaultId) external nonReentrant {
        Vault storage v = _vaults[vaultId];
        require(v.id != 0, "Brankass: vault not found");
        require(v.status == VaultStatus.ACTIVE, "Brankass: vault not active");
        require(v.mode == VaultMode.DEADMAN, "Brankass: not a deadman vault");
        require(msg.sender == v.owner, "Brankass: only owner");

        uint64 currentDeadline = v.lastHeartbeat + v.heartbeatInterval;
        require(block.timestamp < currentDeadline, "Brankass: already claimable");

        uint64 nowTs = uint64(block.timestamp);
        v.lastHeartbeat = nowTs;

        emit HeartbeatRecorded(vaultId, msg.sender, nowTs, nowTs + v.heartbeatInterval);
    }

    /// @notice Claim vault funds once the unlock time or inactivity deadline has passed.
    function claim(uint256 vaultId) external nonReentrant {
        Vault storage v = _vaults[vaultId];
        require(v.id != 0, "Brankass: vault not found");
        require(v.status == VaultStatus.ACTIVE, "Brankass: vault not active");
        require(msg.sender == v.beneficiary, "Brankass: only beneficiary");

        uint64 deadline = _deadlineOf(v);
        require(block.timestamp >= deadline, "Brankass: still locked");

        uint256 payout = v.amount;
        v.status = VaultStatus.CLAIMED;
        v.amount = 0;

        emit VaultClaimed(vaultId, msg.sender, payout);
        _safeTransfer(msg.sender, payout);
    }

    /// @notice Allow the owner to cancel an active vault before maturity and reclaim funds.
    function ownerCancel(uint256 vaultId) external nonReentrant {
        Vault storage v = _vaults[vaultId];
        require(v.id != 0, "Brankass: vault not found");
        require(v.status == VaultStatus.ACTIVE, "Brankass: vault not active");
        require(msg.sender == v.owner, "Brankass: only owner");

        uint64 deadline = _deadlineOf(v);
        require(block.timestamp < deadline, "Brankass: already mature");

        uint256 refund = v.amount;
        v.status = VaultStatus.CANCELLED;
        v.amount = 0;

        emit VaultCancelled(vaultId, msg.sender, refund);
        _safeTransfer(msg.sender, refund);
    }

    /// @notice Rescue funds from an active vault using an on-chain ML-DSA-87 signature.
    /// @dev Callable by any account or relayer (e.g. if the owner's classical ECDSA key
    ///      is compromised during Q-Day). Verifies the 4,627-byte ML-DSA-87 signature via
    ///      QoreChain precompile 0x...0a01 without storing the pubkey or signature in state.
    function quantumEmergencyVeto(
        uint256 vaultId,
        bytes calldata pubkey,
        bytes calldata signature,
        address recoveryAddress
    ) external nonReentrant {
        Vault storage v = _vaults[vaultId];
        require(v.id != 0, "Brankass: vault not found");
        require(v.status == VaultStatus.ACTIVE, "Brankass: vault not active");
        require(v.vetoPubkeyHash != bytes32(0), "Brankass: veto key not set");
        require(recoveryAddress != address(0), "Brankass: invalid recovery address");
        require(pubkey.length == ML_DSA_87_PUBKEY_LEN, "Brankass: invalid ML-DSA-87 pubkey");
        require(signature.length == ML_DSA_87_SIG_LEN, "Brankass: invalid ML-DSA-87 signature");
        require(keccak256(pubkey) == v.vetoPubkeyHash, "Brankass: pubkey hash mismatch");

        bytes memory message = _buildVetoMessage(vaultId, recoveryAddress, v.vetoNonce);
        bool valid = PQC_VERIFY.pqcVerify(pubkey, signature, message);
        require(valid, "Brankass: ML-DSA-87 verification failed");

        uint256 rescued = v.amount;
        v.status = VaultStatus.VETOED;
        v.amount = 0;
        v.vetoNonce += 1;

        emit QuantumEmergencyVetoExecuted(
            vaultId,
            msg.sender,
            recoveryAddress,
            rescued,
            v.vetoPubkeyHash
        );
        _safeTransfer(recoveryAddress, rescued);
    }

    /// @notice Construct the exact domain-separated bytes signed for quantumEmergencyVeto.
    function getVetoMessage(
        uint256 vaultId,
        address recoveryAddress
    ) external view returns (bytes memory) {
        Vault storage v = _vaults[vaultId];
        require(v.id != 0, "Brankass: vault not found");
        return _buildVetoMessage(vaultId, recoveryAddress, v.vetoNonce);
    }

    /// @notice Read live QoreChain PQC key status for any EVM address via precompile 0x...0a02.
    function getAccountPqcStatus(
        address account
    )
        external
        view
        returns (bool registered, uint8 algorithmId, bool possessionProven)
    {
        (registered, algorithmId, , possessionProven) = PQC_STATUS.pqcKeyStatus(account);
    }

    /// @notice Return full details for a single vault.
    function getVault(uint256 vaultId) external view returns (Vault memory) {
        return _vaults[vaultId];
    }

    /// @notice Return all vault IDs created by an owner.
    function getOwnerVaults(address owner) external view returns (uint256[] memory) {
        return _ownerVaultIds[owner];
    }

    /// @notice Return all vault IDs assigned to a beneficiary.
    function getBeneficiaryVaults(address beneficiary) external view returns (uint256[] memory) {
        return _beneficiaryVaultIds[beneficiary];
    }

    /// @notice Compute the current unlock or inactivity deadline of a vault.
    function getDeadline(uint256 vaultId) external view returns (uint64) {
        Vault storage v = _vaults[vaultId];
        require(v.id != 0, "Brankass: vault not found");
        return _deadlineOf(v);
    }

    function _deadlineOf(Vault storage v) internal view returns (uint64) {
        if (v.mode == VaultMode.TIMELOCK) {
            return v.unlockTime;
        }
        return v.lastHeartbeat + v.heartbeatInterval;
    }

    function _buildVetoMessage(
        uint256 vaultId,
        address recoveryAddress,
        uint256 nonce
    ) internal view returns (bytes memory) {
        return
            abi.encodePacked(
                "BRANKASS-VETO-V1|",
                block.chainid,
                address(this),
                vaultId,
                recoveryAddress,
                nonce
            );
    }

    function _safeTransfer(address to, uint256 value) internal {
        (bool ok, ) = payable(to).call{value: value}("");
        require(ok, "Brankass: native transfer failed");
    }
}
