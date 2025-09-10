const { getContainers } = require('../config/db');

class Itinerary {
  constructor(itineraryData) {
    this.id = itineraryData.id || this.generateId();
    this.userId = itineraryData.userId;
    this.title = itineraryData.title;
    this.destination = itineraryData.destination;
    this.startDate = itineraryData.startDate;
    this.endDate = itineraryData.endDate;
    this.status = itineraryData.status || 'planned'; // planned, active, completed
    this.activities = itineraryData.activities || [];
    this.accommodations = itineraryData.accommodations || [];
    this.transportation = itineraryData.transportation || [];
    this.budget = itineraryData.budget;
    this.notes = itineraryData.notes;
    this.createdAt = itineraryData.createdAt || new Date().toISOString();
    this.updatedAt = new Date().toISOString();
  }

  generateId() {
    return 'itinerary_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  // Create itinerary
  static async create(itineraryData) {
    try {
      const containers = getContainers();
      const itinerary = new Itinerary(itineraryData);
      const { resource } = await containers.itineraries.items.create(itinerary);
      return resource;
    } catch (error) {
      throw error;
    }
  }

  // Find itineraries by user ID
  static async findByUserId(userId) {
    try {
      const containers = getContainers();
      const querySpec = {
        query: 'SELECT * FROM c WHERE c.userId = @userId',
        parameters: [{ name: '@userId', value: userId }]
      };
      const { resources } = await containers.itineraries.items.query(querySpec).fetchAll();
      return resources;
    } catch (error) {
      throw error;
    }
  }

  // Find itinerary by ID
  static async findById(id) {
    try {
      const containers = getContainers();
      const { resource } = await containers.itineraries.item(id, id).read();
      return resource;
    } catch (error) {
      if (error.code === 404) return null;
      throw error;
    }
  }

  // Update itinerary
  static async updateById(id, updateData) {
    try {
      const containers = getContainers();
      const existingItinerary = await this.findById(id);
      if (!existingItinerary) return null;
      
      const updatedItinerary = { ...existingItinerary, ...updateData };
      updatedItinerary.updatedAt = new Date().toISOString();
      
      const { resource } = await containers.itineraries.item(id, id).replace(updatedItinerary);
      return resource;
    } catch (error) {
      throw error;
    }
  }

  // Delete itinerary
  static async deleteById(id) {
    try {
      const containers = getContainers();
      await containers.itineraries.item(id, id).delete();
      return true;
    } catch (error) {
      throw error;
    }
  }
}

module.exports = Itinerary;
