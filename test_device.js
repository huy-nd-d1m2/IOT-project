const mqtt = require('mqtt');

// Kết nối tới Broker (chính là máy tính này)
const client = mqtt.connect('mqtt://broker.emqx.io');

const TOPIC = 'smartlock/status';

client.on('connect', () => {
    console.log('🤖 ESP32 Giả lập: Đã kết nối MQTT!');

    // Giả bộ cứ 3 giây gửi báo cáo "Mở cửa" một lần
    setInterval(() => {
        // Tạo dữ liệu giả (đúng format JSON mà Server đang đợi)
        const fakeData = {
            action: "OPEN",
            method: "FINGERPRINT", // Giả sử mở bằng vân tay
            user: "ANH VẪN THẾ CÒN EM THÌ SAO =))))"
        };

        const message = JSON.stringify(fakeData);
        
        client.publish(TOPIC, message);
        console.log(`📤 ESP32 Giả lập đã gửi: ${message}`);
    }, 3000);
});