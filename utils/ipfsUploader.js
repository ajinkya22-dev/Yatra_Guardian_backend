let ipfs = null;
try {
    const { create } = require('ipfs-http-client');
    // If you have project auth, you can pass headers here.
    ipfs = create({ host: 'ipfs.infura.io', port: 5001, protocol: 'https' });
    console.log('[ipfsUploader] IPFS client initialized');
} catch (e) {
    console.warn('[ipfsUploader] ipfs-http-client not available; uploads will be mocked. Install with: npm install ipfs-http-client');
}

exports.uploadData = async (data) => {
    if (!ipfs) {
        // Fallback: return a deterministic pseudo-CID hash (NOT real IPFS) so rest of flow continues.
        const crypto = require('crypto');
        const digest = crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
        return 'mockcid-' + digest.slice(0, 46);
    }
    const { path } = await ipfs.add(JSON.stringify(data));
    return path; // Real IPFS CID
};
