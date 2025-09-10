const { getContainers } = require('../config/db');

class LanguagePreference {
  constructor(langData) {
    this.id = langData.id || this.generateId();
    this.userId = langData.userId;
    this.primaryLanguage = langData.primaryLanguage || 'en'; // ISO 639-1 code
    this.secondaryLanguages = langData.secondaryLanguages || [];
    this.translationEnabled = langData.translationEnabled !== undefined ? langData.translationEnabled : true;
    this.voiceEnabled = langData.voiceEnabled !== undefined ? langData.voiceEnabled : false;
    this.emergencyLanguage = langData.emergencyLanguage || 'en'; // Language for emergency communications
    this.countrySpecificLanguages = langData.countrySpecificLanguages || {}; // Object with country codes as keys
    this.createdAt = langData.createdAt || new Date().toISOString();
    this.updatedAt = new Date().toISOString();
  }

  generateId() {
    return 'lang_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  // Create language preference
  static async create(langData) {
    try {
      const containers = getContainers();
      const preference = new LanguagePreference(langData);
      const { resource } = await containers.languagePreferences.items.create(preference);
      return resource;
    } catch (error) {
      throw error;
    }
  }

  // Find preference by user ID
  static async findByUserId(userId) {
    try {
      const containers = getContainers();
      const querySpec = {
        query: 'SELECT * FROM c WHERE c.userId = @userId',
        parameters: [{ name: '@userId', value: userId }]
      };
      const { resources } = await containers.languagePreferences.items.query(querySpec).fetchAll();
      return resources[0] || null;
    } catch (error) {
      throw error;
    }
  }

  // Find preference by ID
  static async findById(id) {
    try {
      const containers = getContainers();
      const { resource } = await containers.languagePreferences.item(id, id).read();
      return resource;
    } catch (error) {
      if (error.code === 404) return null;
      throw error;
    }
  }

  // Update language preference
  static async updateByUserId(userId, updateData) {
    try {
      const existingPreference = await this.findByUserId(userId);
      
      if (!existingPreference) {
        // Create new preference if doesn't exist
        return await this.create({ ...updateData, userId });
      }
      
      const containers = getContainers();
      const updatedPreference = { ...existingPreference, ...updateData };
      updatedPreference.updatedAt = new Date().toISOString();
      
      const { resource } = await containers.languagePreferences
        .item(existingPreference.id, existingPreference.id)
        .replace(updatedPreference);
      return resource;
    } catch (error) {
      throw error;
    }
  }

  // Update preference by ID
  static async updateById(id, updateData) {
    try {
      const containers = getContainers();
      const existingPreference = await this.findById(id);
      if (!existingPreference) return null;
      
      const updatedPreference = { ...existingPreference, ...updateData };
      updatedPreference.updatedAt = new Date().toISOString();
      
      const { resource } = await containers.languagePreferences.item(id, id).replace(updatedPreference);
      return resource;
    } catch (error) {
      throw error;
    }
  }

  // Get supported languages
  static getSupportedLanguages() {
    return [
      { code: 'en', name: 'English' },
      { code: 'es', name: 'Spanish' },
      { code: 'fr', name: 'French' },
      { code: 'de', name: 'German' },
      { code: 'it', name: 'Italian' },
      { code: 'pt', name: 'Portuguese' },
      { code: 'ru', name: 'Russian' },
      { code: 'zh', name: 'Chinese' },
      { code: 'ja', name: 'Japanese' },
      { code: 'ko', name: 'Korean' },
      { code: 'ar', name: 'Arabic' },
      { code: 'hi', name: 'Hindi' },
      { code: 'bn', name: 'Bengali' },
      { code: 'te', name: 'Telugu' },
      { code: 'mr', name: 'Marathi' },
      { code: 'ta', name: 'Tamil' },
      { code: 'gu', name: 'Gujarati' },
      { code: 'kn', name: 'Kannada' }
    ];
  }

  // Delete language preference
  static async deleteById(id) {
    try {
      const containers = getContainers();
      await containers.languagePreferences.item(id, id).delete();
      return true;
    } catch (error) {
      throw error;
    }
  }
}

module.exports = LanguagePreference;
