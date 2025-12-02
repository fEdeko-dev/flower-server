// server.js
const express = require('express');
const bodyParser = require('body-parser');
const sql = require('mssql'); // драйвер для Mac/Windows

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

// Підтримка JSON та form-urlencoded
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static('public/code')); // HTML/JS/CSS у папці public/code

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

        // Вставка кожного товару окремо
        for (let item of cartData) {
            const totalPrice = item.quantity * item.price;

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

        console.log('Замовлення записано в БД');
        res.redirect('/finish.html');

    } catch (err) {
        console.error('Помилка при записі до БД:', err);
        res.status(500).send('Помилка при збереженні до бази даних.');
    }
});

// ====== Запуск сервера ======
app.listen(PORT, () => {
    console.log(`Сервер запущено: http://localhost:${PORT}/finish.html`);
});
