const { getContainers } = require('../config/db');

class PanicAlert {
  constructor(alertData) {
    this.id = alertData.id || this.generateId();
    this.userId = alertData.userId;
    this.emergencyType = alertData.emergencyType; // medical, safety, theft, accident, other
    this.location = {
      latitude: alertData.location?.latitude,
      longitude: alertData.location?.longitude,
      address: alertData.location?.address
    };
    this.status = alertData.status || 'active'; // active, resolved, cancelled
    this.description = alertData.description;
    this.contactsNotified = alertData.contactsNotified || [];
    this.responders = alertData.responders || [];
    this.priority = alertData.priority || 'high'; // low, medium, high, critical
    this.timestamp = alertData.timestamp || new Date().toISOString();
    this.resolvedAt = alertData.resolvedAt;
    this.createdAt = alertData.createdAt || new Date().toISOString();
    this.updatedAt = new Date().toISOString();
  }

  generateId() {
    return 'panic_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  // Create panic alert
  static async create(alertData) {
    try {
      const containers = getContainers();
      const alert = new PanicAlert(alertData);
      const { resource } = await containers.panicAlerts.items.create(alert);
      return resource;
    } catch (error) {
      throw error;
    }
  }

  // Find alerts by user ID
  static async findByUserId(userId) {
    try {
      const containers = getContainers();
      const querySpec = {
        query: 'SELECT * FROM c WHERE c.userId = @userId ORDER BY c.timestamp DESC',
        parameters: [{ name: '@userId', value: userId }]
      };
      const { resources } = await containers.panicAlerts.items.query(querySpec).fetchAll();
      return resources;
    } catch (error) {
      throw error;
    }
  }

  // Find active alerts
  static async findActiveAlerts() {
    try {
      const containers = getContainers();
      const querySpec = {
        query: 'SELECT * FROM c WHERE c.status = @status ORDER BY c.timestamp DESC',
        parameters: [{ name: '@status', value: 'active' }]
      };
      const { resources } = await containers.panicAlerts.items.query(querySpec).fetchAll();
      return resources;
    } catch (error) {
      throw error;
    }
  }

  // Find alert by ID
  static async findById(id) {
    try {
      const containers = getContainers();
      const { resource } = await containers.panicAlerts.item(id, id).read();
      return resource;
    } catch (error) {
      if (error.code === 404) return null;
      throw error;
    }
  }

  // Update alert status
  static async updateStatus(id, status, resolvedAt = null) {
    try {
      const containers = getContainers();
      const existingAlert = await this.findById(id);
      if (!existingAlert) return null;
      
      const updatedAlert = { ...existingAlert, status, updatedAt: new Date().toISOString() };
      if (resolvedAt) updatedAlert.resolvedAt = resolvedAt;
      
      const { resource } = await containers.panicAlerts.item(id, id).replace(updatedAlert);
      return resource;
    } catch (error) {
      throw error;
    }
  }

  // Update alert
  static async updateById(id, updateData) {
    try {
      const containers = getContainers();
      const existingAlert = await this.findById(id);
      if (!existingAlert) return null;
      
      const updatedAlert = { ...existingAlert, ...updateData };
      updatedAlert.updatedAt = new Date().toISOString();
      
      const { resource } = await containers.panicAlerts.item(id, id).replace(updatedAlert);
      return resource;
    } catch (error) {
      throw error;
    }
  }
}

module.exports = PanicAlert;
