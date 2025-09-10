const { getContainers } = require('../config/db');

class User {
  constructor(userData) {
    this.id = userData.id || this.generateId();
  this.entityType = 'user';
  this.publicId = userData.publicId || this.generatePublicId(); // short shareable code
    this.name = userData.name;
    this.email = userData.email;
    this.password = userData.password;
    this.googleId = userData.googleId;
    this.microsoftId = userData.microsoftId;
    this.walletAddress = userData.walletAddress;
    this.emergencyContacts = userData.emergencyContacts || [];
    this.createdAt = userData.createdAt || new Date().toISOString();
    this.updatedAt = new Date().toISOString();
  }

  generateId() {
    return 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  generatePublicId(len = 8) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let out = '';
    for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  // public short code could be added later if required

  // Create user
  static async create(userData) {
    try {
      const containers = getContainers();
      // attempt to ensure publicId uniqueness (low collision probability)
      for (let attempt = 0; attempt < 5; attempt++) {
        const user = new User({ ...userData, publicId: userData.publicId });
        // check if publicId already exists
        const { resources } = await containers.users.items.query({
          query: 'SELECT VALUE c.id FROM c WHERE c.publicId = @pid',
          parameters: [{ name: '@pid', value: user.publicId }]
        }).fetchAll();
        if (resources.length === 0) {
          const { resource } = await containers.users.items.create(user, { partitionKey: user.email });
          return resource;
        }
        // regenerate and retry
        userData.publicId = undefined; // force regenerate in constructor next loop
      }
      throw new Error('Failed to generate unique publicId');
    } catch (error) {
      throw error;
    }
  }

  // Find user by email
  static async findByEmail(email) {
    try {
      const containers = getContainers();
      const querySpec = {
  query: 'SELECT * FROM c WHERE c.entityType = "user" AND c.email = @email',
        parameters: [{ name: '@email', value: email }]
      };
      const { resources } = await containers.users.items.query(querySpec).fetchAll();
      return resources[0] || null;
    } catch (error) {
      throw error;
    }
  }

  // Find user by ID
  static async findById(id) {
    try {
      const containers = getContainers();
      // Need a query because partition key is email, not id
      const querySpec = {
        query: 'SELECT * FROM c WHERE c.entityType = "user" AND c.id = @id',
        parameters: [{ name: '@id', value: id }]
      };
      const { resources } = await containers.users.items.query(querySpec).fetchAll();
      const resource = resources[0];
      return resource;
    } catch (error) {
      if (error.code === 404) return null;
      throw error;
    }
  }

  // Find user by publicId (short code)
  static async findByPublicId(publicId) {
    try {
      const containers = getContainers();
      const { resources } = await containers.users.items.query({
        query: 'SELECT * FROM c WHERE c.entityType = "user" AND c.publicId = @pid',
        parameters: [{ name: '@pid', value: publicId }]
      }).fetchAll();
      return resources[0] || null;
    } catch (err) {
      throw err;
    }
  }

  // Find user by Google ID
  static async findByGoogleId(googleId) {
    try {
      const containers = getContainers();
      const querySpec = {
  query: 'SELECT * FROM c WHERE c.entityType = "user" AND c.googleId = @googleId',
        parameters: [{ name: '@googleId', value: googleId }]
      };
      const { resources } = await containers.users.items.query(querySpec).fetchAll();
      return resources[0] || null;
    } catch (error) {
      throw error;
    }
  }

  // Find user by Microsoft ID
  static async findByMicrosoftId(microsoftId) {
    try {
      const containers = getContainers();
      const querySpec = {
  query: 'SELECT * FROM c WHERE c.entityType = "user" AND c.microsoftId = @microsoftId',
        parameters: [{ name: '@microsoftId', value: microsoftId }]
      };
      const { resources } = await containers.users.items.query(querySpec).fetchAll();
      return resources[0] || null;
    } catch (error) {
      throw error;
    }
  }

  // Update user
  static async updateById(id, updateData) {
    try {
      const containers = getContainers();
      const existingUser = await this.findById(id);
      if (!existingUser) return null;
      
  const updatedUser = { ...existingUser, ...updateData };
  // never allow changing publicId once set
  updatedUser.publicId = existingUser.publicId;
      updatedUser.updatedAt = new Date().toISOString();
      
  // Replace requires partition key (email)
  const { resource } = await containers.users.item(updatedUser.id, updatedUser.email).replace(updatedUser);
      return resource;
    } catch (error) {
      throw error;
    }
  }

  // Delete user
  static async deleteById(id) {
    try {
      const containers = getContainers();
  const user = await this.findById(id);
  if (!user) return false;
  await containers.users.item(user.id, user.email).delete();
      return true;
    } catch (error) {
      throw error;
    }
  }

  // Get all users
  static async findAll() {
    try {
      const containers = getContainers();
      const querySpec = {
        query: 'SELECT * FROM c'
      };
      const { resources } = await containers.users.items.query(querySpec).fetchAll();
      return resources;
    } catch (error) {
      throw error;
    }
  }
}

module.exports = User;
