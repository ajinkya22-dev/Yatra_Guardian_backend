let QRCodeLib = null;
try {
    QRCodeLib = require('qrcode');
} catch (e) {
    console.warn('[qrGenerator] qrcode package not installed; using fallback. Install with: npm install qrcode');
}

exports.generateQRCode = async (touristId) => {
    const url = `https://your-domain.com/scan/${touristId}`;
    if (QRCodeLib) {
        return await QRCodeLib.toDataURL(url);
    }
    // Fallback: return a simple placeholder PNG (1x1) with encoded URL in data attr (not scannable)
    const placeholder = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFgwJ/ltiT2QAAAABJRU5ErkJggg==';
    return placeholder;
};
