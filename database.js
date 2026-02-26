const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// --- CẤU HÌNH MÃ HÓA (AES-256-CBC) ---
// Trong thực tế, SECRET_KEY nên để trong biến môi trường (.env) chứ không hardcode thế này
// Key phải đủ 32 ký tự cho AES-256
const SECRET_KEY = crypto.scryptSync('MatKhauCucManhCuaBan', 'salt', 32);
const ALGORITHM = 'aes-256-cbc';
const DB_PATH = path.join(__dirname, 'database.enc'); // Đổi đuôi file thành .enc cho "ngầu"

// --- HÀM MÃ HÓA (Helper) ---
function encrypt(text) {
    const iv = crypto.randomBytes(16); // Tạo Vector khởi tạo ngẫu nhiên (IV)
    const cipher = crypto.createCipheriv(ALGORITHM, SECRET_KEY, iv);
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    // Trả về dạng: IV:EncryptedData (IV cần để giải mã)
    return iv.toString('hex') + ':' + encrypted.toString('hex');
}

// --- HÀM GIẢI MÃ (Helper) ---
function decrypt(text) {
    const textParts = text.split(':');
    const iv = Buffer.from(textParts.shift(), 'hex'); // Lấy IV ra
    const encryptedText = Buffer.from(textParts.join(':'), 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, SECRET_KEY, iv);
    let decrypted = decipher.update(encryptedText);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    return decrypted.toString();
}

// --- CÁC HÀM DATABASE ---

// 1. Khởi tạo DB
function initDB() {
    if (!fs.existsSync(DB_PATH)) {
        console.log("⚠️ Chưa có file DB, đang tạo mới...");
        const initialData = JSON.stringify([]); 
        const encryptedData = encrypt(initialData); // Mã hóa ngay từ đầu
        fs.writeFileSync(DB_PATH, encryptedData, 'utf8');
        console.log("🔒 Đã tạo file database.enc (Đã mã hóa)");
    }
}

// 2. Ghi dữ liệu (Đọc -> Giải mã -> Thêm -> Mã hóa -> Ghi đè)
function insertLog(data) {
    try {
        // B1: Đọc file mã hóa
        const encryptedFileContent = fs.readFileSync(DB_PATH, 'utf8');
        
        // B2: Giải mã để lấy JSON gốc
        const decryptedJson = decrypt(encryptedFileContent);
        const currentData = JSON.parse(decryptedJson);

        // B3: Thêm dữ liệu mới
        const newEntry = {
            ...data,
            server_time: new Date().toLocaleString('vi-VN')
        };
        currentData.push(newEntry);

        // B4: Mã hóa lại toàn bộ
        const newJsonString = JSON.stringify(currentData);
        const reEncryptedData = encrypt(newJsonString);

        // B5: Ghi xuống đĩa
        fs.writeFileSync(DB_PATH, reEncryptedData, 'utf8');
        console.log("📝 Đã ghi và mã hóa dữ liệu mới!");
        
        return newEntry;
    } catch (err) {
        console.error("❌ Lỗi DB (Có thể do sai Key hoặc file lỗi):", err.message);
        return null;
    }
}

// 3. Đọc dữ liệu (Cho API hiển thị lên Web)
function getAllLogs() {
    try {
        if (!fs.existsSync(DB_PATH)) return [];
        
        const encryptedFileContent = fs.readFileSync(DB_PATH, 'utf8');
        const decryptedJson = decrypt(encryptedFileContent);
        
        return JSON.parse(decryptedJson);
    } catch (err) {
        console.error("❌ Lỗi đọc DB:", err.message);
        return [];
    }
}

module.exports = { initDB, insertLog, getAllLogs };