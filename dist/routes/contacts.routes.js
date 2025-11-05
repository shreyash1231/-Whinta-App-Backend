"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const authMiddleware_1 = require("../middleware/authMiddleware");
const contacts_controller_1 = require("../controllers/contacts.controller");
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const storage = multer_1.default.diskStorage({
    destination: (req, file, cb) => {
        const uploadPath = path_1.default.join(__dirname, "../uploads");
        if (!fs_1.default.existsSync(uploadPath)) {
            fs_1.default.mkdirSync(uploadPath, { recursive: true });
        }
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        // Keep original filename or generate unique
        cb(null, `${Date.now()}-${file.originalname}`);
    },
});
const upload = (0, multer_1.default)({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
    fileFilter: (req, file, cb) => {
        if (file.mimetype ===
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
            file.mimetype === "application/vnd.ms-excel") {
            cb(null, true);
        }
        else {
            cb(new Error("Only Excel files are allowed"));
        }
    },
});
const router = express_1.default.Router();
router.get("/contacts", authMiddleware_1.verifyTokenAndSubscription, contacts_controller_1.getAllContacts);
router.get("/contacts/:uuid", authMiddleware_1.verifyTokenAndSubscription, contacts_controller_1.getContactByUuid);
router.post("/contacts", authMiddleware_1.verifyTokenAndSubscription, contacts_controller_1.createContact);
router.put("/contacts/:uuid", authMiddleware_1.verifyTokenAndSubscription, contacts_controller_1.updateContact);
router.post("/contacts/delete", authMiddleware_1.verifyTokenAndSubscription, contacts_controller_1.deleteContacts);
// router.post("/contacts/export", verifyTokenAndSubscription, exportContactsCsv);
// router.post(
//   "/contacts/upload",
//   verifyTokenAndSubscription,
//   upload.single("file"),
//   uploadContactsFromExcel
// );
exports.default = router;
