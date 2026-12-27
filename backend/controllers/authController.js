const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/Users");

const createToken = (user) => jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
);

const registerUser = async (req, res) => {
    try {
        const { name, email, password } = req.body || {};
        if (!name || !email || !password) {
            return res.status(400).json({ message: "Name, email, and password are required" });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const existingUser = await User.findOne({ email: normalizedEmail });
        if (existingUser) {
            return res.status(400).json({ message: "User already exists" });
        }
        const hashedPassword = await bcrypt.hash(password, 12);
        const user = await User.create({ name: name.trim(), email: normalizedEmail, password: hashedPassword });
        return res.status(201).json({
            message: "User registered successfully",
            token: createToken(user),
            user: { id: user._id, name: user.name, email: user.email, role: user.role }
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: "User already exists" });
        }
        console.error("Registration failed:", error);
        return res.status(500).json({ message: "Unable to register user" });
    }
};

const getUsers = async (req, res) => {
    try{
        const users = await User.find({}).select("name email role");
        return res.json(users);
    } catch(error) {
        console.error("Fetching users failed:", error);
        return res.status(500).json({ message: "Server error" });
    }
}

const createManagedUser = async (req, res) => {
    try {
        const { name, email, password, role = 'user' } = req.body || {};
        if (!name?.trim() || !email?.trim() || !password) {
            return res.status(400).json({ message: 'Name, email, and password are required' });
        }
        if (String(password).length < 8) {
            return res.status(400).json({ message: 'Password must be at least 8 characters long' });
        }
        if (!['user', 'admin'].includes(role)) {
            return res.status(400).json({ message: 'Role must be user or admin' });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const passwordHash = await bcrypt.hash(password, 12);
        const created = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: passwordHash,
            role
        });
        return res.status(201).json({
            message: `${role === 'admin' ? 'Admin' : 'User'} account created`,
            user: {
                id: created._id,
                name: created.name,
                email: created.email,
                role: created.role
            }
        });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists' });
        console.error('Admin account creation failed:', error);
        return res.status(500).json({ message: 'Unable to create account' });
    }
};

const updateManagedUser = async (req, res) => {
    try {
        const target = await User.findById(req.params.id);
        if (!target) return res.status(404).json({ message: 'Account not found' });
        const { name, email, role, password } = req.body || {};

        if (target.role === 'superadmin' && req.user.role !== 'superadmin') {
            return res.status(403).json({ message: 'Only a superadmin can manage this account' });
        }
        if (target._id.equals(req.user._id) && role && role !== 'admin') {
            return res.status(400).json({ message: 'You cannot remove your own admin access' });
        }
        if (role !== undefined && !['user', 'admin'].includes(role)) {
            return res.status(400).json({ message: 'Role must be user or admin' });
        }
        if (name !== undefined && !String(name).trim()) {
            return res.status(400).json({ message: 'Name cannot be empty' });
        }
        if (email !== undefined && !String(email).trim()) {
            return res.status(400).json({ message: 'Email cannot be empty' });
        }
        if (password && String(password).length < 8) {
            return res.status(400).json({ message: 'Password must be at least 8 characters long' });
        }
        if (target.role === 'admin' && role === 'user') {
            const adminCount = await User.countDocuments({ role: 'admin' });
            if (adminCount <= 1) return res.status(409).json({ message: 'The last admin account cannot be demoted' });
        }

        if (name !== undefined) target.name = String(name).trim();
        if (email !== undefined) target.email = String(email).trim().toLowerCase();
        if (role !== undefined) target.role = role;
        if (password) target.password = await bcrypt.hash(password, 12);
        await target.save();
        return res.json({
            message: 'Account updated successfully',
            user: { id: target._id, name: target.name, email: target.email, role: target.role }
        });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists' });
        if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid account ID' });
        console.error('Admin account update failed:', error);
        return res.status(500).json({ message: 'Unable to update account' });
    }
};

const deleteManagedUser = async (req, res) => {
    try {
        const target = await User.findById(req.params.id);
        if (!target) return res.status(404).json({ message: 'Account not found' });
        if (target.role === 'superadmin' && req.user.role !== 'superadmin') {
            return res.status(403).json({ message: 'Only a superadmin can manage this account' });
        }
        if (target._id.equals(req.user._id)) {
            return res.status(400).json({ message: 'You cannot delete your own admin account' });
        }
        if (target.role === 'admin' && await User.countDocuments({ role: 'admin' }) <= 1) {
            return res.status(409).json({ message: 'The last admin account cannot be deleted' });
        }
        await target.deleteOne();
        return res.json({ message: 'Account deleted successfully' });
    } catch (error) {
        if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid account ID' });
        console.error('Admin account deletion failed:', error);
        return res.status(500).json({ message: 'Unable to delete account' });
    }
};

const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body || {};
        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required" });
        }

        const user = await User.findOne({ email: email.trim().toLowerCase() });
        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        return res.status(200).json({
            message: "Login successful",
            token: createToken(user),
            user: { id: user._id, name: user.name, email: user.email, role: user.role }
        });
    } catch (error) {
        console.error("Login failed:", error);
        return res.status(500).json({ message: "Unable to log in" });
    }
};

const logoutUser = (_req, res) => {
    return res.status(200).json({ message: "Logged out successfully. Discard the token on the client." });
};

const getProfile = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('name email role mobileNumber address profilePhoto');
        if (!user) return res.status(404).json({ message: 'User not found' });
        return res.json(user);
    } catch (_error) {
        return res.status(500).json({ message: 'Unable to load profile' });
    }
};

const updateProfile = async (req, res) => {
    const { name, mobileNumber, address, profilePhoto } = req.body || {};
    if (mobileNumber !== undefined && mobileNumber && !/^[+()\d\s.-]{7,30}$/.test(mobileNumber)) {
        return res.status(400).json({ message: 'Enter a valid mobile number' });
    }
    if (address !== undefined && typeof address !== 'string') {
        return res.status(400).json({ message: 'Address must be text' });
    }
    if (profilePhoto !== undefined && (typeof profilePhoto !== 'string' || profilePhoto.length > 1500000 || (profilePhoto && !profilePhoto.startsWith('data:image/')))) {
        return res.status(400).json({ message: 'Profile photo must be an image smaller than 1 MB' });
    }

    try {
        const user = await User.findById(req.user._id);
        if (!user) return res.status(404).json({ message: 'User not found' });
        if (name !== undefined) user.name = String(name).trim();
        if (mobileNumber !== undefined) user.mobileNumber = String(mobileNumber).trim();
        if (address !== undefined) user.address = address.trim();
        if (profilePhoto !== undefined) user.profilePhoto = profilePhoto;
        await user.save();
        return res.json({
            message: 'Profile updated successfully',
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                mobileNumber: user.mobileNumber,
                address: user.address,
                profilePhoto: user.profilePhoto
            }
        });
    } catch (error) {
        return res.status(400).json({ message: error.message || 'Unable to update profile' });
    }
};

module.exports = { registerUser, loginUser, getUsers,
    logoutUser, createManagedUser, updateManagedUser, deleteManagedUser, getProfile, updateProfile };
