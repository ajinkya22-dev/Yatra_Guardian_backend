// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/// @title TouristRegistry - Ephemeral digital tourist ID & itinerary commitment registry
/// @notice Stores only hashed / commitment data (no raw PII) during an active trip. After completion
///         off-chain archival should occur and on-chain state can be marked completed / invalidated.
contract TouristRegistry {
    struct Tourist {
        bytes32 kycHash;                // hash(commitment of Aadhaar/passport + salt)
        bytes32 emergencyContactHash;   // hash(emergency contacts JSON + salt)
        uint64  validUntil;             // unix timestamp when trip auto-expires
        bool    completed;              // true once trip completed & finalSummaryHash appended
        bool    invalidated;            // if authorities revoke / cancel
        address registrar;              // who registered (authority / backend signer)
        bytes32 finalSummaryHash;       // optional final summary IPFS hash commitment
        bytes32[] itineraryHashes;      // sequence of itinerary / anomaly / panic event hashes
    }

    mapping(uint256 => Tourist) private tourists; // touristId => Tourist
    uint256 public touristCount;                  // number of unique registrations

    // -------- Events --------
    event TouristRegistered(uint256 indexed touristId, address indexed registrar, uint64 validUntil);
    event ItineraryEvent(uint256 indexed touristId, bytes32 eventHash, uint256 index);
    event EmergencyContactUpdated(uint256 indexed touristId, bytes32 newEmergencyContactHash);
    event TripCompleted(uint256 indexed touristId, bytes32 finalSummaryHash);
    event TripInvalidated(uint256 indexed touristId, string reason);
    event ValidityExtended(uint256 indexed touristId, uint64 newValidUntil);

    // -------- Modifiers --------
    modifier onlyActive(uint256 touristId) {
        Tourist storage t = tourists[touristId];
        require(t.validUntil != 0, "NOT_REGISTERED");
        require(block.timestamp <= t.validUntil, "EXPIRED");
        require(!t.completed, "COMPLETED");
        require(!t.invalidated, "INVALIDATED");
        _;
    }

    modifier onlyRegistrar(uint256 touristId) {
        require(tourists[touristId].registrar == msg.sender, "NOT_REGISTRAR");
        _;
    }

    /// @dev Registers a tourist ID. touristId should be a backend-generated numeric ID.
    function registerTourist(
        uint256 touristId,
        bytes32 kycHash,
        bytes32 emergencyContactHash,
        uint64 validUntil
    ) external {
        require(validUntil > block.timestamp, "INVALID_EXPIRY");
        Tourist storage existing = tourists[touristId];
        require(existing.validUntil == 0, "ALREADY_REGISTERED");

        Tourist storage t = tourists[touristId];
        t.kycHash = kycHash;
        t.emergencyContactHash = emergencyContactHash;
        t.validUntil = validUntil;
        t.completed = false;
        t.invalidated = false;
        t.registrar = msg.sender;
        // itineraryHashes auto empty

        touristCount += 1;
        emit TouristRegistered(touristId, msg.sender, validUntil);
    }

    /// @dev Append an itinerary / activity / anomaly / panic event hash (IPFS CID keccak hash etc.)
    function addItineraryEvent(uint256 touristId, bytes32 eventHash) external onlyActive(touristId) onlyRegistrar(touristId) {
        require(eventHash != bytes32(0), "EMPTY_HASH");
        Tourist storage t = tourists[touristId];
        t.itineraryHashes.push(eventHash);
        emit ItineraryEvent(touristId, eventHash, t.itineraryHashes.length - 1);
    }

    /// @dev Update emergency contact commitment while active
    function updateEmergencyContact(uint256 touristId, bytes32 newEmergencyContactHash) external onlyActive(touristId) onlyRegistrar(touristId) {
        require(newEmergencyContactHash != bytes32(0), "EMPTY_HASH");
        tourists[touristId].emergencyContactHash = newEmergencyContactHash;
        emit EmergencyContactUpdated(touristId, newEmergencyContactHash);
    }

    /// @dev Extend validity (e.g., trip extended)
    function extendValidity(uint256 touristId, uint64 newValidUntil) external onlyRegistrar(touristId) {
        Tourist storage t = tourists[touristId];
        require(t.validUntil != 0, "NOT_REGISTERED");
        require(!t.completed && !t.invalidated, "FINALIZED");
        require(newValidUntil > t.validUntil, "NOT_EXTENDED");
        t.validUntil = newValidUntil;
        emit ValidityExtended(touristId, newValidUntil);
    }

    /// @dev Complete trip and append final summary hash (off-chain aggregation of itinerary)
    function completeTrip(uint256 touristId, bytes32 finalSummaryHash) external onlyRegistrar(touristId) {
        Tourist storage t = tourists[touristId];
        require(!t.completed, "ALREADY_COMPLETED");
        require(!t.invalidated, "INVALIDATED");
        t.completed = true;
        t.finalSummaryHash = finalSummaryHash;
        if (finalSummaryHash != bytes32(0)) {
            t.itineraryHashes.push(finalSummaryHash);
            emit ItineraryEvent(touristId, finalSummaryHash, t.itineraryHashes.length - 1);
        }
        emit TripCompleted(touristId, finalSummaryHash);
    }

    /// @dev Invalidate (revocation) by registrar (lost documents / fraud). Data remains for audit.
    function invalidateTrip(uint256 touristId, string calldata reason) external onlyRegistrar(touristId) {
        Tourist storage t = tourists[touristId];
        require(!t.invalidated, "ALREADY_INVALID");
        t.invalidated = true;
        emit TripInvalidated(touristId, reason);
    }

    /// @notice Read tourist record (lightweight view)
    function getTourist(uint256 touristId) external view returns (
        bytes32 kycHash,
        bytes32 emergencyContactHash,
        uint64 validUntil,
        bool completed,
        bool invalidated,
        address registrar,
        bytes32 finalSummaryHash,
        uint256 itineraryCount
    ) {
        Tourist storage t = tourists[touristId];
        return (
            t.kycHash,
            t.emergencyContactHash,
            t.validUntil,
            t.completed,
            t.invalidated,
            t.registrar,
            t.finalSummaryHash,
            t.itineraryHashes.length
        );
    }

    /// @notice Paginate itinerary hashes (avoid returning large arrays)
    function getItinerarySlice(uint256 touristId, uint256 start, uint256 count) external view returns (bytes32[] memory slice) {
        Tourist storage t = tourists[touristId];
        require(start < t.itineraryHashes.length || t.itineraryHashes.length == 0, "OUT_OF_RANGE");
        uint256 end = start + count;
        if (end > t.itineraryHashes.length) end = t.itineraryHashes.length;
        uint256 len = end > start ? end - start : 0;
        slice = new bytes32[](len);
        for (uint256 i = 0; i < len; i++) {
            slice[i] = t.itineraryHashes[start + i];
        }
    }
}
