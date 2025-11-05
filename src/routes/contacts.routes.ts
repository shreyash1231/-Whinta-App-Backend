import express from "express";
import { verifyTokenAndSubscription } from "../middleware/authMiddleware";
import { createContact, deleteContacts, exportContactsCsv, getAllContacts, getContactByUuid, updateContact, uploadContactsFromExcel } from "../controllers/contacts.controller";
import multer from "multer";
import path from "path";
import fs from "fs";

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, "../uploads");
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    // Keep original filename or generate unique
    cb(null, `${Date.now()}-${file.originalname}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    if (
      file.mimetype ===
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
      file.mimetype === "application/vnd.ms-excel"
    ) {
      cb(null, true);
    } else {
      cb(new Error("Only Excel files are allowed"));
    }
  },
});

const router = express.Router();

router.get("/contacts", verifyTokenAndSubscription, getAllContacts);
router.get("/contacts/:uuid", verifyTokenAndSubscription, getContactByUuid);
router.post("/contacts", verifyTokenAndSubscription, createContact); 
router.put("/contacts/:uuid", verifyTokenAndSubscription, updateContact);
router.post("/contacts/delete", verifyTokenAndSubscription, deleteContacts);
// router.post("/contacts/export", verifyTokenAndSubscription, exportContactsCsv);
// router.post(
//   "/contacts/upload",
//   verifyTokenAndSubscription,
//   upload.single("file"),
//   uploadContactsFromExcel
// );

export default router;
