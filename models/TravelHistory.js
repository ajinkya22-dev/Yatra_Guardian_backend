const { getContainers } = require('../config/db');

class TravelHistory {
  constructor(historyData) {
    this.id = historyData.id || this.generateId();
    this.userId = historyData.userId;
    this.tripId = historyData.tripId; // Reference to itinerary
    this.destination = historyData.destination;
    this.country = historyData.country;
    this.startDate = historyData.startDate;
    this.endDate = historyData.endDate;
    this.duration = historyData.duration; // in days
    this.safetyScore = historyData.safetyScore; // 1-10 rating
    this.locations = historyData.locations || []; // Array of visited locations
    this.incidents = historyData.incidents || []; // Any safety incidents
    this.expenses = historyData.expenses;
    this.photos = historyData.photos || [];
    this.notes = historyData.notes;
    this.rating = historyData.rating; // User's rating of the trip
    this.status = historyData.status || 'completed'; // completed, ongoing, cancelled
    this.createdAt = historyData.createdAt || new Date().toISOString();
    this.updatedAt = new Date().toISOString();
  }

  generateId() {
    return 'history_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  // Create travel history
  static async create(historyData) {
    try {
      const containers = getContainers();
      const history = new TravelHistory(historyData);
      const { resource } = await containers.travelHistory.items.create(history);
      return resource;
    } catch (error) {
      throw error;
    }
  }

  // Find travel history by user ID
  static async findByUserId(userId) {
    try {
      const containers = getContainers();
      const querySpec = {
        query: 'SELECT * FROM c WHERE c.userId = @userId ORDER BY c.startDate DESC',
        parameters: [{ name: '@userId', value: userId }]
      };
      const { resources } = await containers.travelHistory.items.query(querySpec).fetchAll();
      return resources;
    } catch (error) {
      throw error;
    }
  }

  // Find travel history by destination
  static async findByDestination(destination) {
    try {
      const containers = getContainers();
      const querySpec = {
        query: 'SELECT * FROM c WHERE c.destination = @destination',
        parameters: [{ name: '@destination', value: destination }]
      };
      const { resources } = await containers.travelHistory.items.query(querySpec).fetchAll();
      return resources;
    } catch (error) {
      throw error;
    }
  }

  // Find history by ID
  static async findById(id) {
    try {
      const containers = getContainers();
      const { resource } = await containers.travelHistory.item(id, id).read();
      return resource;
    } catch (error) {
      if (error.code === 404) return null;
      throw error;
    }
  }

  // Update travel history
  static async updateById(id, updateData) {
    try {
      const containers = getContainers();
      const existingHistory = await this.findById(id);
      if (!existingHistory) return null;
      
      const updatedHistory = { ...existingHistory, ...updateData };
      updatedHistory.updatedAt = new Date().toISOString();
      
      const { resource } = await containers.travelHistory.item(id, id).replace(updatedHistory);
      return resource;
    } catch (error) {
      throw error;
    }
  }

  // Get user's safety statistics
  static async getUserSafetyStats(userId) {
    try {
      const containers = getContainers();
      const querySpec = {
        query: 'SELECT AVG(c.safetyScore) as avgSafetyScore, COUNT(1) as totalTrips FROM c WHERE c.userId = @userId',
        parameters: [{ name: '@userId', value: userId }]
      };
      const { resources } = await containers.travelHistory.items.query(querySpec).fetchAll();
      return resources[0];
    } catch (error) {
      throw error;
    }
  }

  // Delete travel history
  static async deleteById(id) {
    try {
      const containers = getContainers();
      await containers.travelHistory.item(id, id).delete();
      return true;
    } catch (error) {
      throw error;
    }
  }
}

module.exports = TravelHistory;
