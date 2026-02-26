const express = require('express');
const mqtt = require('mqtt');
const http = require('http');
const { Server } = require("socket.io");
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const path = require('path');
const db = require('./database'); 

const SECRET_KEY = "DoAnTotNghiep_SieuBaoMat_2026"; 
const ADMIN_PASS = "123456"; 

const MQTT_BROKER = "mqtt://broker.emqx.io"; 
const MQTT_TOPIC_SUB = "smartlock/status"; 
const MQTT_TOPIC_PUB = "smartlock/control"; 

const app = express();
app.use(cors());
app.use(bodyParser.json());

// 1. Cấu hình Static files - Quan trọng: Phải đặt trước các route khác
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);
const io = new Server(server);

db.initDB();

// --- KẾT NỐI MQTT ---
const mqttClient = mqtt.connect(MQTT_BROKER);
mqttClient.on('connect', () => {
    console.log('✅ MQTT Connected to Public Broker');
    mqttClient.subscribe(MQTT_TOPIC_SUB);
});

mqttClient.on('message', (topic, message) => {
    try {
        const data = JSON.parse(message.toString());
        const now = new Date();
        data.time = now.toLocaleString('vi-VN');
        const savedEntry = db.insertLog(data); 
        if(savedEntry) io.emit("update_status", savedEntry); 
    } catch (e) { console.error("Lỗi JSON:", e.message); }
});

// --- MIDDLEWARE BẢO MẬT ---
const verifyToken = (req, res, next) => {
    const bearerHeader = req.headers['authorization'];
    if (typeof bearerHeader !== 'undefined') {
        const bearer = bearerHeader.split(' ');
        const bearerToken = bearer[1];
        jwt.verify(bearerToken, SECRET_KEY, (err, authData) => {
            if (err) return res.sendStatus(403); 
            req.authData = authData;
            next(); 
        });
    } else {
        res.sendStatus(403); 
    }
};

// --- API ---
app.post('/api/login', (req, res) => {
    const { password } = req.body;
    if (password === ADMIN_PASS) {
        const token = jwt.sign({ user: 'admin' }, SECRET_KEY, { expiresIn: '365d' });
        res.json({ token });
    } else {
        res.status(401).json({ message: "Sai mật khẩu!" });
    }
});

app.get('/api/logs', verifyToken, (req, res) => {
    res.json(db.getAllLogs());
});

app.post('/api/open', verifyToken, (req, res) => {
  mqttClient.publish(MQTT_TOPIC_PUB, "OPEN_COMMAND");
  res.json({ message: "Sent OPEN command" });
});

app.post('/api/lock', verifyToken, (req, res) => {
  mqttClient.publish(MQTT_TOPIC_PUB, "LOCK_COMMAND");
  res.json({ message: "Sent LOCK command" });
});

// Phải đặt ở CUỐI CÙNG sau các API
app.use((req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'), (err) => {
        if (err) {
            res.status(500).send("Không tìm thấy file index.html!");
        }
    });
});

server.listen(3000, () => {
    console.log('Server đang chạy tại http://localhost:3000');
});