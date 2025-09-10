const Group = require('../models/Group');
const User = require('../models/User');

exports.createGroup = async (req, res) => {
  try {
    const { name, ownerUserId } = req.body;
    if (!name || !ownerUserId) return res.status(400).json({ error: 'Missing fields' });
    const group = await Group.create({ name, ownerUserId, members: [{ userId: ownerUserId, role: 'owner' }] });
    res.json({ success: true, group });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

exports.addMember = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { memberEmail } = req.body;
    const user = await User.findByEmail(memberEmail);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const updated = await Group.addMember(groupId, { userId: user.id, email: user.email, role: 'member' });
    if (!updated) return res.status(404).json({ error: 'Group not found' });
    res.json({ success: true, group: updated });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
