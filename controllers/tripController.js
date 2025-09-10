const Trip = require('../models/Trip');
const User = require('../models/User');
const Group = require('../models/Group');
const registryService = require('../services/registryService');
const { ethers } = require('ethers');
const crypto = require('crypto');

exports.createTrip = async (req, res) => {
  try {
    const { userId, title, destination, startDate, endDate, invitePublicIds = [], inviteEmails = [] } = req.body;
    if (!userId || !title || !destination) return res.status(400).json({ error: 'Missing fields' });

  // Fetch owner (needed for fallback groupId rule)
  const owner = await User.findById(userId);
  if (!owner) return res.status(404).json({ error: 'Owner user not found' });

  // Resolve invited users
    const publicIds = Array.isArray(invitePublicIds) ? [...new Set(invitePublicIds.map(p => (p || '').trim().toUpperCase()).filter(Boolean))] : [];
    const emails = Array.isArray(inviteEmails) ? [...new Set(inviteEmails.map(e => (e || '').trim().toLowerCase()).filter(Boolean))] : [];

    const joinedUsers = [];
    const notFoundPublicIds = [];
    const notFoundEmails = [];
    const seenUserIds = new Set();

    // Helper to add a user if valid and not owner/duplicate
    const addUserRef = (u) => {
      if (!u) return;
      if (u.id === userId) return; // skip owner
      if (seenUserIds.has(u.id)) return;
      seenUserIds.add(u.id);
      joinedUsers.push({ userId: u.id, email: u.email, publicId: u.publicId });
    };

    for (const pid of publicIds) {
      try {
        const u = await User.findByPublicId(pid);
        if (u) addUserRef(u); else notFoundPublicIds.push(pid);
      } catch (_) {
        notFoundPublicIds.push(pid);
      }
    }
    for (const em of emails) {
      try {
        const u = await User.findByEmail(em);
        if (u) addUserRef(u); else notFoundEmails.push(em);
      } catch (_) {
        notFoundEmails.push(em);
      }
    }

    const touristId = Date.now(); // numeric id for QR / future registry use
    const qrCodeDataUrl = await registryService.generateTripQRCode({ id: touristId.toString() });
    // Determine groupId: if no invited members, use owner's publicId, else generate new id
    const groupId = joinedUsers.length === 0 ? owner.publicId : ('GRP-' + Math.random().toString(36).substr(2,6).toUpperCase());

    const trip = await Trip.create({
      userId,
      title,
      destination,
      startDate,
      endDate,
      registryTouristId: touristId,
      qrCodeDataUrl,
      joinedUsers,
      groupId
    });

    // Create or persist group representation (groupId partition key)
    // Members: owner (role owner) + each joined user (role member)
    const groupMembers = [
      { userId: owner.id, email: owner.email, publicId: owner.publicId, role: 'owner' },
      ...joinedUsers.map(m => ({ userId: m.userId, email: m.email, publicId: m.publicId, role: 'member' }))
    ];
    try {
      await Group.create({
        groupId,
        name: title + ' Group',
        ownerUserId: owner.id,
        members: groupMembers
      });
    } catch (ge) {
      // Non-fatal: if group creation fails, still return trip; include warning
      return res.json({
        success: true,
        trip,
        groupId: trip.groupId,
        invitedAdded: joinedUsers.length,
        notFound: { publicIds: notFoundPublicIds, emails: notFoundEmails },
        warning: 'Trip created but group record failed: ' + ge.message
      });
    }

    res.json({
      success: true,
  trip,
  groupId: trip.groupId,
      invitedAdded: joinedUsers.length,
      notFound: { publicIds: notFoundPublicIds, emails: notFoundEmails }
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

// Add itinerary event (hash only stored on-chain later; we record raw off-chain now)
exports.addItineraryEvent = async (req, res) => {
  try {
    const { tripId } = req.params;
    const { ownerUserId, event } = req.body; // event: { type, ts?, ... }
    if (!event || !event.type) return res.status(400).json({ error: 'event.type required' });
    let trip = null;
    if (ownerUserId) {
      trip = await Trip.findById(tripId, ownerUserId);
    }
    if (!trip) {
      // fallback cross-partition
      trip = await Trip.findByIdAny(tripId);
    }
    if (!trip) return res.status(404).json({ error: 'Trip not found', hint: 'Verify tripId and ownerUserId (use trip.userId from create response).' });
    // Optional authorization check: if ownerUserId provided and mismatched, warn
    if (ownerUserId && trip.userId !== ownerUserId) {
      return res.status(403).json({ error: 'Owner mismatch', expectedOwnerUserId: trip.userId });
    }
    trip.events = trip.events || [];
    const ts = event.ts || new Date().toISOString();
    const enriched = { ...event, ts };
    // simple hash for integrity (not a commitment with salt yet)
    const hash = ethers.keccak256(ethers.toUtf8Bytes(JSON.stringify(enriched)));
    enriched.hash = hash;
    trip.events.push(enriched);
    await Trip.updateById(trip);
    res.json({ success: true, count: trip.events.length, eventHash: hash });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

// Scan (QR) by tourist id (registryTouristId) and return minimal public itinerary data
exports.scanTrip = async (req, res) => {
  try {
    const { touristId } = req.params; // numeric from QR
    // Need to query Trips container for registryTouristId across partitions – full scan (could be optimized with a dedicated container/index)
    // For now use cross-partition query
    const { getContainers } = require('../config/db');
    const containers = getContainers();
    const { resources } = await containers.trips.items.query({
      query: 'SELECT * FROM c WHERE c.registryTouristId = @tid',
      parameters: [{ name: '@tid', value: Number(touristId) }]
    }).fetchAll();
    const trip = resources[0];
    if (!trip) return res.status(404).json({ error: 'Not found' });
    // Public subset: title, destination, dates, groupId, recent itinerary events (without sensitive fields)
    const events = (trip.events || []).slice(-10); // last 10 events
    res.json({ success: true, trip: {
      registryTouristId: trip.registryTouristId,
      title: trip.title,
      destination: trip.destination,
      startDate: trip.startDate,
      endDate: trip.endDate,
      groupId: trip.groupId,
      recentEvents: events
    }});
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

// Complete trip: hash KYC of all participants & store root hash (off-chain salt retention)
exports.completeTrip = async (req, res) => {
  try {
    const { tripId } = req.params;
    const { ownerUserId } = req.body;
    const trip = await Trip.findById(tripId, ownerUserId);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    if (trip.completedOnChain) return res.status(400).json({ error: 'Already completed' });

    // Collect participant minimal KYC (placeholder: name & publicId)
    const participants = [ownerUserId, ...(trip.joinedUsers || []).map(u => u.userId)];
    const kycSet = [];
    for (const uid of participants) {
      const u = await User.findById(uid, () => {});
      if (u) kycSet.push({ publicId: u.publicId, name: u.name });
    }
    // Create a single commitment hash (simple concatenation keccak)
    const serialized = JSON.stringify(kycSet);
    const groupKycRoot = ethers.keccak256(ethers.toUtf8Bytes(serialized));
    trip.groupKycRoot = groupKycRoot;
    trip.completedOnChain = true; // marking completion of lifecycle (on-chain call could be added here later)
    await Trip.updateById(trip);
    res.json({ success: true, groupKycRoot, participants: kycSet.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

exports.listUserTrips = async (req, res) => {
  try {
    const { userId } = req.params;
    const trips = await Trip.findByUserId(userId);
    res.json({ success: true, trips });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

exports.addUserToTrip = async (req, res) => {
  try {
    const { tripId } = req.params;
    const { ownerUserId, memberEmail } = req.body;
    const user = await User.findByEmail(memberEmail);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const updated = await Trip.addUser(tripId, ownerUserId, { userId: user.id, email: user.email });
    if (!updated) return res.status(404).json({ error: 'Trip not found' });
    res.json({ success: true, trip: updated });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
