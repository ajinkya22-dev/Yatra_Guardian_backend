const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

function generateToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

// Normal signup
exports.signup = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    let user = await User.findByEmail(email);
    if (user) return res.status(400).json({ error: "User already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);
    user = await User.create({ name, email, password: hashedPassword });

    const token = generateToken(user);
    res.json({ success: true, token, user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Normal login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findByEmail(email);
    if (!user || !user.password) {
      return res.status(400).json({ error: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ error: "Invalid credentials" });

    const token = generateToken(user);
    res.json({ success: true, token, user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Google/Microsoft login handled by passport → return JWT
exports.oauthCallback = (req, res) => {
  try {
    const token = generateToken(req.user);
    const provider = req.user.googleId ? "google" : "microsoft";
    
    // Get the redirect_uri from the session or query params
    const redirectUri = req.session?.redirectUri || req.query.redirect_uri;
    
    console.log("[OAuth Callback] Token generated:", token.substring(0, 20) + "...");
    console.log("[OAuth Callback] Redirect URI:", redirectUri);
    
    if (redirectUri && redirectUri.startsWith('yatraguardian://')) {
      // Mobile app callback - redirect with token
      const callbackUrl = `${redirectUri}?token=${encodeURIComponent(token)}&provider=${provider}`;
      console.log("[OAuth Callback] Redirecting to mobile app:", callbackUrl);
      return res.redirect(callbackUrl);
    } else {
      // Web/default response - return JSON
      console.log("[OAuth Callback] Returning JSON response");
      return res.json({ success: true, provider, token, user: req.user });
    }
  } catch (error) {
    console.error("[OAuth Callback] Error:", error);
    const redirectUri = req.session?.redirectUri || req.query.redirect_uri;
    
    if (redirectUri && redirectUri.startsWith('yatraguardian://')) {
      const errorUrl = `${redirectUri}?error=${encodeURIComponent(error.message)}`;
      return res.redirect(errorUrl);
    } else {
      return res.status(500).json({ error: error.message });
    }
  }
};

