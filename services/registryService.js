const { ethers } = require('ethers');
const crypto = require('crypto');
const { uploadData } = require('../utils/ipfsUploader');
const { generateQRCode } = require('../utils/qrGenerator');
const Trip = require('../models/Trip');
const User = require('../models/User');

// Expect these env vars
// REGISTRY_ADDRESS, REGISTRY_ABI_PATH, RPC_URL, REGISTRAR_PRIVATE_KEY
let registry;
let provider;
let wallet;
let abi;

function initRegistry() {
  if (registry) return registry;
  const {
    REGISTRY_ADDRESS,
    REGISTRY_ABI_PATH = 'build/TouristRegistryABI.json',
    RPC_URL,
    REGISTRAR_PRIVATE_KEY
  } = process.env;
  if (!REGISTRY_ADDRESS || !RPC_URL || !REGISTRAR_PRIVATE_KEY) {
    console.warn('[registryService] Missing blockchain env vars; running in mock mode.');
    return null;
  }
  // Lazy load ABI
  try {
    abi = require('../' + REGISTRY_ABI_PATH);
    provider = new ethers.JsonRpcProvider(RPC_URL);
    wallet = new ethers.Wallet(REGISTRAR_PRIVATE_KEY, provider);
    registry = new ethers.Contract(REGISTRY_ADDRESS, abi, wallet);
    console.log('[registryService] Registry initialized at', REGISTRY_ADDRESS);
  } catch (e) {
    console.error('[registryService] Failed to init registry:', e.message);
  }
  return registry;
}

function keccak(obj, salt) {
  const payload = JSON.stringify(obj) + ':' + salt;
  return ethers.keccak256(ethers.toUtf8Bytes(payload));
}

function randomSalt() { return crypto.randomBytes(16).toString('hex'); }

async function registerTouristCommitment({ touristId, kycData, emergencyContacts, validUntil }) {
  const saltK = randomSalt();
  const saltE = randomSalt();
  const kycHash = keccak(kycData, saltK);
  const emergencyContactHash = keccak(emergencyContacts, saltE);
  const contract = initRegistry();
  if (contract) {
    try {
      const tx = await contract.registerTourist(touristId, kycHash, emergencyContactHash, BigInt(validUntil));
      await tx.wait();
      console.log('[registryService] Registered tourist on-chain tx', tx.hash);
    } catch (e) {
      console.error('[registryService] On-chain register failed, continuing (data still stored off-chain):', e.message);
    }
  }
  return { kycHash, emergencyContactHash, saltK, saltE };
}

async function addItineraryEventOnChain(touristId, eventObj) {
  const salt = randomSalt();
  const eventHash = keccak(eventObj, salt);
  const contract = initRegistry();
  if (contract) {
    try {
      const tx = await contract.addItineraryEvent(touristId, eventHash);
      await tx.wait();
      console.log('[registryService] itinerary event added', tx.hash);
    } catch (e) {
      console.error('[registryService] addItineraryEvent failed (continuing):', e.message);
    }
  }
  return { eventHash, salt };
}

async function completeTripOnChain(touristId, summaryObj) {
  const salt = randomSalt();
  const summaryHash = keccak(summaryObj, salt);
  const contract = initRegistry();
  if (contract) {
    try {
      const tx = await contract.completeTrip(touristId, summaryHash);
      await tx.wait();
      console.log('[registryService] trip completed', tx.hash);
    } catch (e) {
      console.error('[registryService] completeTrip failed:', e.message);
    }
  }
  return { summaryHash, salt };
}

async function generateTripQRCode(trip) {
  return await generateQRCode(trip.id);
}

async function archiveTripData(trip, events, salts) {
  const archive = { trip, events, salts, archivedAt: new Date().toISOString() };
  const cid = await uploadData(archive);
  return { cid };
}

module.exports = {
  registerTouristCommitment,
  addItineraryEventOnChain,
  completeTripOnChain,
  generateTripQRCode,
  archiveTripData
};
