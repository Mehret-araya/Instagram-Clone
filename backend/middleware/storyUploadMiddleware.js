import multer from "multer";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import cloudinary from "../config/cloudinary.js";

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
    if (!/^(image\/(jpeg|png|webp)|video\/(mp4|webm|quicktime))$/.test(file.mimetype)) {
      const error = new Error("Stories support JPEG, PNG, WebP, MP4, WebM, and MOV media");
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

