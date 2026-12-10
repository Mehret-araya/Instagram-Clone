import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
      match: /^[a-zA-Z0-9._]+$/,
    },

    displayName: { type: String, default: "", trim: true, maxlength: 50 },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
    },
    tokenVersion: { type: Number, default: 0 },
    passwordResetTokenHash: { type: String, default: null },
    passwordResetExpires: { type: Date, default: null },

    profilePicture: {
      type: String,
      default: "",
    },
    profilePictureAsset: {
      url: { type: String, default: "" },
      public_id: { type: String, default: "" },
    },

    bio: {
      type: String,
      default: "",
      maxlength: 150,
    },

    website: {
      type: String,
      default: "",
      maxlength: 2048,
    },

    isPrivate: { type: Boolean, default: false },
    blockedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    followRequests: [{
      from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
      createdAt: { type: Date, default: Date.now },
    }],

    followers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],


    following: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    recentSearches:[
    {
        type:String
    }
],
savedPosts: [
  {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Post",
  },
],

  },
  {
    timestamps: true,
  }
);

const User = mongoose.model("User", userSchema);

export default User;
