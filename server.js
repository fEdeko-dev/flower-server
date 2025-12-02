// server.js
const express = require('express');
const bodyParser = require('body-parser');
const sql = require('mssql'); // драйвер для Mac/Windows
const path = require('path');

const app = express();
const PORT = 3000;

// ====== Налаштування підключення до SQL Server ======
// Заміни YOUR_DB_USER та YOUR_DB_PASSWORD на свого користувача SQL Server
const config = {
    user: 'YOUR_DB_USER',
    password: 'YOUR_DB_PASSWORD',
    server: 'ALIONKA\\SQLEXPRESS', // або IP адреса твоєї БД
    database: 'FlowerShop',
    options: {
        encrypt: false,               // для локальної БД
        trustServerCertificate: true  // для self-signed сертифікату
    }
};

// -----------------------------------------------------------
//    ІМІТАЦІЯ ЗОВНІШНЬОГО ПЛАТІЖНОГО API (F3.4)
// -----------------------------------------------------------
async function processPayment(orderId, totalPrice) {
    console.log(`🔄 Імітація оплати: orderId=${orderId}, сума=${totalPrice}`);
    
    // Штучна затримка (імітація запиту до /process-payment)
    await new Promise(resolve => setTimeout(resolve, 600));
    
    // 80% успішних платежів, 20% помилок
    const isSuccess = Math.random() < 0.8;
    
    if (isSuccess) {
        console.log("✅ Платіж успішний");
        return { 
            success: true, 
            status: 'OK',
            transactionId: 'TX-' + Date.now() 
        };
    } else {
        console.log("❌ Платіж НЕ успішний");
        return { 
            success: false, 
            status: 'Error',
            errorCode: 'PAYMENT_FAILED',
            errorMessage: 'Payment was declined by the bank'
        };
    }
}

// -----------------------------------------------------------
//    МІДЛВЕЙР
// -----------------------------------------------------------
// Підтримка JSON та form-urlencoded
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static('public/code')); // HTML/JS/CSS у папці public/code

// -----------------------------------------------------------
//    МАРШРУТ ДЛЯ СТОРІНКИ ПОМИЛКИ ПЛАТЕЖУ
// -----------------------------------------------------------
app.get('/payment-error.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'code', 'payment-error.html'));
});

// ====== Маршрут для отримання замовлень ======
app.post('/submit-order', async (req, res) => {
    // Мапа для заміни pick на адреси
    const pickMap = {
        '1': '-',
        '2': 'вул. Келецька, 18',
        '3': 'вул. Соборна, 82'
    };

    const order = {
        name: req.body.name,
        number: req.body.number,
        email: req.body.email,
        adress: req.body.adress,
        pick: pickMap[req.body.pick] || 'Невідомо',
        order_time: new Date(),
        cartData: req.body.cartData,
    };

    console.log('Отримано замовлення:', order);

    try {
        // Підключення до БД
        await sql.connect(config);

        // Припускаємо, що cartData — це JSON рядок
        const cartData = JSON.parse(order.cartData);
        const orderId = Date.now();
        const orderTime = new Date();

        // Обчислення загальної суми замовлення
        let totalOrderPrice = 0;

        // Вставка кожного товару окремо
        for (let item of cartData) {
            const totalPrice = item.quantity * item.price;
            totalOrderPrice += totalPrice;

            await sql.query`
                INSERT INTO Orders (
                    name, number, email, adress, pick, order_time,
                    productName, quantity, price, total_price, order_id
                )
                VALUES (
                    ${order.name}, ${order.number}, ${order.email}, ${order.adress}, ${order.pick}, ${orderTime},
                    ${item.productName}, ${item.quantity}, ${item.price}, ${totalPrice}, ${orderId}
                )
            `;
        }

        console.log('📝 Замовлення записано в БД');

        // -------------------------------------------------------
        //     ПІСЛЯ ЗАПИСУ В БД — ВИКЛИК ПЛАТІЖНОГО СЕРВІСУ (F3.4)
        // -------------------------------------------------------
        const paymentResult = await processPayment(orderId, totalOrderPrice);

        // Перевірка результату платежу та редирект (F4.1)
        if (paymentResult.success && paymentResult.status === 'OK') {
            // Платіж успішний - редирект на сторінку успіху
            console.log(`✅ Замовлення ${orderId} успішно оплачено. TransactionId: ${paymentResult.transactionId}`);
            return res.redirect('/finish.html');
        } else {
            // Платіж неуспішний - редирект на сторінку помилки
            console.error(`❌ Помилка платежу для замовлення ${orderId}:`, paymentResult.errorMessage);
            return res.redirect('/payment-error.html');
        }

    } catch (err) {
        console.error('❌ Помилка при записі до БД:', err);
        res.status(500).send('Помилка при збереженні до бази даних.');
    }
});

// ====== Запуск сервера ======
app.listen(PORT, () => {
    console.log(`🚀 Сервер запущено: http://localhost:${PORT}/`);
});
