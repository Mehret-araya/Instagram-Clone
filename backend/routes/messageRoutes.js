import express from "express";

import authMiddleware from "../middleware/authMiddleware.js";

import {
    sendMessage,
    getMessages,
    getConversations
} from "../controllers/messageController.js";


const router = express.Router();

router.get("/", authMiddleware, getConversations);



// Send message
router.post(
    "/",
    authMiddleware,
    sendMessage
);



// Get conversation
router.get(
    "/:userId",
    authMiddleware,
    getMessages
);


export default router;
