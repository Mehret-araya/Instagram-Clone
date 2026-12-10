import multer from "multer";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import cloudinary from "../config/cloudinary.js";
import { validateStoryUpload } from "../utils/storyValidation.js";

const storyStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: "instagram-clone/stories",
    resource_type: "auto",
    allowed_formats: ["jpg", "jpeg", "png", "webp", "mp4", "webm", "mov"],
  },
});


const storyUpload = multer({
  storage: storyStorage,
  fileFilter: (req, file, callback) => {
    const validationError = validateStoryUpload(file);
    if (validationError) {
      const error = new Error(validationError);
      error.code = "LIMIT_FILE_TYPE";
      return callback(error);
    }
    callback(null, true);
  },
  limits: {
    fileSize: 50 * 1024 * 1024,
  },
});
export default storyUpload;

