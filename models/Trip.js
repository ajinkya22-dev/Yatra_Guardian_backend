const { getContainers } = require('../config/db');

class Trip {
  constructor(data) {
    this.id = data.id || 'trip_' + Date.now() + '_' + Math.random().toString(36).substr(2,9);
    this.userId = data.userId; // owner or primary user (partition key)
    this.title = data.title;
    this.destination = data.destination;
    this.startDate = data.startDate;
    this.endDate = data.endDate;
    this.joinedUsers = data.joinedUsers || []; // [{userId,email}]
    this.groupId = data.groupId || null;
  // blockchain / registry integration metadata
  this.qrCodeDataUrl = data.qrCodeDataUrl || null; // base64 QR image
  this.registryTouristId = data.registryTouristId || null; // numeric touristId used on-chain
  this.kycHash = data.kycHash || null;
  this.emergencyContactHash = data.emergencyContactHash || null;
  this.archivalCid = data.archivalCid || null; // IPFS archive after completion
  this.completedOnChain = data.completedOnChain || false;
  this.latestSummaryHash = data.latestSummaryHash || null;
  this.groupKycRoot = data.groupKycRoot || null;
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = new Date().toISOString();
  }

  static async create(data) {
    const containers = getContainers();
    const trip = new Trip(data);
    const { resource } = await containers.trips.items.create(trip, { partitionKey: trip.userId });
    return resource;
  }

  static async findByUserId(userId) {
    const containers = getContainers();
    const { resources } = await containers.trips.items.query({
      query: 'SELECT * FROM c WHERE c.userId = @uid',
      parameters: [{ name: '@uid', value: userId }]
    }).fetchAll();
    return resources;
  }

  static async addUser(tripId, ownerUserId, member) {
    const containers = getContainers();
    // query trip within partition
    const { resources } = await containers.trips.items.query({
      query: 'SELECT * FROM c WHERE c.id = @tid AND c.userId = @uid',
      parameters: [
        { name: '@tid', value: tripId },
        { name: '@uid', value: ownerUserId }
      ]
    }).fetchAll();
    const trip = resources[0];
    if (!trip) return null;
    if (!trip.joinedUsers.find(u => u.userId === member.userId)) {
      trip.joinedUsers.push(member);
      trip.updatedAt = new Date().toISOString();
      const { resource } = await containers.trips.item(trip.id, trip.userId).replace(trip);
      return resource;
    }
    return trip;
  }

  static async findById(tripId, ownerUserId) {
    const containers = getContainers();
    const { resources } = await containers.trips.items.query({
      query: 'SELECT * FROM c WHERE c.id = @tid AND c.userId = @uid',
      parameters: [
        { name: '@tid', value: tripId },
        { name: '@uid', value: ownerUserId }
      ]
    }).fetchAll();
    return resources[0] || null;
  }

  // Cross-partition lookup (costlier). Use only when partition key (owner userId) unknown.
  static async findByIdAny(tripId) {
    const containers = getContainers();
    const { resources } = await containers.trips.items.query({
      query: 'SELECT * FROM c WHERE c.id = @tid',
      parameters: [ { name: '@tid', value: tripId } ]
    }).fetchAll();
    return resources[0] || null;
  }

  static async updateById(tripObj) {
    const containers = getContainers();
    tripObj.updatedAt = new Date().toISOString();
    const { resource } = await containers.trips.item(tripObj.id, tripObj.userId).replace(tripObj);
    return resource;
  }
}

module.exports = Trip;
