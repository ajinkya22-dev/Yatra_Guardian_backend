const { getContainers } = require('../config/db');
const { randomUUID } = require('crypto');

class Group {
  constructor(data) {
    this.id = data.id || 'group_' + Date.now() + '_' + Math.random().toString(36).substr(2,9);
    this.groupId = data.groupId || this.id; // partition key
    this.name = data.name;
    this.ownerUserId = data.ownerUserId; // creator user id
    this.members = data.members || []; // [{userId, email, role}]
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = new Date().toISOString();
  }

  static async create(data) {
    const containers = getContainers();
    const group = new Group(data);
    const { resource } = await containers.groups.items.create(group, { partitionKey: group.groupId });
    return resource;
  }

  static async findByGroupId(groupId) {
    const containers = getContainers();
    const { resources } = await containers.groups.items.query({
      query: 'SELECT * FROM c WHERE c.groupId = @gid',
      parameters: [{ name: '@gid', value: groupId }]
    }).fetchAll();
    return resources[0] || null;
  }

  static async addMember(groupId, member) {
    const group = await this.findByGroupId(groupId);
    if (!group) return null;
    if (!group.members.find(m => m.userId === member.userId)) {
      group.members.push(member);
      group.updatedAt = new Date().toISOString();
      const containers = getContainers();
      const { resource } = await containers.groups.item(group.id, group.groupId).replace(group);
      return resource;
    }
    return group;
  }
}

module.exports = Group;
