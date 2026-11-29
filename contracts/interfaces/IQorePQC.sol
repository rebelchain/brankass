// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IQorePQC
/// @notice Official QoreChain EVM precompile interface for post-quantum cryptography.
///         Active on qorechain-diana testnet (Chain ID 9800):
///         - PQC Verify:     0x0000000000000000000000000000000000000a01
///         - PQC Key Status: 0x0000000000000000000000000000000000000a02
/// @dev    Never send native value to precompile addresses. Typed interface calls
///         safely revert if a precompile is inactive and returns empty bytes (0x).
interface IQorePQC {
    /// @notice Verify an ML-DSA-87 (FIPS-204 / Dilithium-5) signature on-chain.
    /// @param pubkey The 2,592-byte ML-DSA-87 public key.
    /// @param signature The 4,627-byte ML-DSA-87 signature.
    /// @param message The original message bytes.
    /// @return valid True if the ML-DSA-87 signature is valid.
    function pqcVerify(
        bytes calldata pubkey,
        bytes calldata signature,
        bytes calldata message
    ) external view returns (bool valid);

    /// @notice Check if an account has a registered post-quantum public key (v3.2.4+).
    /// @param account The EVM-format address to inspect.
    /// @return registered True if a PQC key is registered for the account.
    /// @return algorithmId The PQC algorithm identifier (1 = ML-DSA-87).
    /// @return pubkey The registered public key bytes (empty if unregistered).
    /// @return possessionProven True only if registered with verified proof of possession.
    function pqcKeyStatus(address account)
        external
        view
        returns (
            bool registered,
            uint8 algorithmId,
            bytes memory pubkey,
            bool possessionProven
        );
}
