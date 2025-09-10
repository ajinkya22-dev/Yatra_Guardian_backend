const blockchainService = require('../services/blockchainService');

exports.registerTourist = async (req, res) => {
    const { touristId, kycHash, emergencyContactHash, validUntil } = req.body;

    try {
        await blockchainService.registerTouristOnBlockchain(touristId, kycHash, emergencyContactHash, validUntil);
        res.json({ message: 'Tourist registered on blockchain successfully.' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.addItineraryEvent = async (req, res) => {
    const { touristId, eventData } = req.body;

    try {
        const eventHash = await blockchainService.addEventOnBlockchain(touristId, eventData);
        res.json({ message: 'Event added to blockchain successfully.', eventHash });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getTouristData = async (req, res) => {
    const { touristId } = req.params;

    try {
        const data = await blockchainService.getTouristFromBlockchain(touristId);
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
