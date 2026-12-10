import express from "express";
import { registerUser, loginUser, forgotPassword, resetPassword, changePassword } from "../controllers/authController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import rateLimit from "express-rate-limit";
import { getRateLimitKey } from "../utils/rateLimitKey.js";


const router = express.Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false, keyGenerator: getRateLimitKey, message: { message: "Too many authentication requests. Please try again later." } });


// Register
router.post("/register", authLimiter, registerUser);


// Login
router.post("/login", authLimiter, loginUser);
router.post("/forgot-password", authLimiter, forgotPassword);
router.post("/reset-password", authLimiter, resetPassword);
router.put("/password", authMiddleware, authLimiter, changePassword);



export default router;
